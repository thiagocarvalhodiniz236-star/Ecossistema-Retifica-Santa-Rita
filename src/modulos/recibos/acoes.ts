'use server';

import { refresh, revalidatePath } from 'next/cache';
import { z } from 'zod';
import { camposComErro, falhou, type Resultado } from '@/lib/resultado';
import { exigirSessao } from '@/lib/sessao';
import { bancoDoUsuario } from '@/lib/supabase/servidor';
import { esquemaAjustes, esquemaJustificativa, esquemaModelo, esquemaRecibo, type Ajustes, type CamposDoModelo } from './esquema';
import type { DadosDoRecibo } from './texto';

const esquemaNumero = z.int().positive();
type Pedido = { chave: string; dados: DadosDoRecibo; confirmar: boolean; corrigir?: { numero: number; justificativa: string } };

export async function emitirRecibo({ chave, dados, confirmar, corrigir }: Pedido): Promise<Resultado<{ numero: number }> & { duplicado?: number }> {
  await exigirSessao('recibos.emitir');
  if (corrigir) await exigirSessao('recibos.cancelar');
  const recibo = esquemaRecibo.safeParse(dados);
  const motivo = z.object({ justificativa: corrigir ? esquemaJustificativa : z.undefined() }).safeParse({ justificativa: corrigir?.justificativa });
  if (!recibo.success || !motivo.success) return camposComErro([...(recibo.error?.issues ?? []), ...(motivo.error?.issues ?? [])]);

  const banco = await bancoDoUsuario();
  const { data, error } = await banco.rpc('emitir_recibo', {
    p_chave: z.uuid().parse(chave),
    p_dados: recibo.data,
    p_confirmar: confirmar === true,
    ...(corrigir && { p_corrigir: esquemaNumero.parse(corrigir.numero), p_justificativa: motivo.data.justificativa }),
  });
  if (error?.message === 'recibo_duplicado') return { ok: false, erro: 'Recibo igual emitido há pouco.', duplicado: Number(error.details) };
  if (error) return falhou(error);
  revalidatePath('/recibos');
  return { ok: true, dados: { numero: data } };
}

export async function cancelarRecibo(numero: number, texto: string): Promise<Resultado> {
  await exigirSessao('recibos.cancelar');
  const justificativa = z.object({ justificativa: esquemaJustificativa }).safeParse({ justificativa: texto });
  if (!justificativa.success) return camposComErro(justificativa.error.issues);
  const banco = await bancoDoUsuario();
  const { error } = await banco.rpc('cancelar_recibo', { p_numero: esquemaNumero.parse(numero), p_justificativa: justificativa.data.justificativa });
  if (error) return falhou(error);
  refresh();
  return { ok: true, dados: undefined };
}

export async function registrarImpressao(numero: number): Promise<Resultado> {
  await exigirSessao('recibos.ver');
  const banco = await bancoDoUsuario();
  const { error } = await banco.rpc('registrar_saida_do_recibo', { p_numero: esquemaNumero.parse(numero), p_pdf: false });
  if (error) return falhou(error);
  refresh();
  return { ok: true, dados: undefined };
}

export async function salvarModelo(entrada: CamposDoModelo, existente?: { id: string; versao: number }): Promise<Resultado> {
  await exigirSessao('configuracoes.editar');
  const dados = esquemaModelo.safeParse(entrada);
  if (!dados.success) return camposComErro(dados.error.issues);
  const banco = await bancoDoUsuario();
  const { data, error } = existente
    ? await banco.from('recibos_modelos').update(dados.data).eq('id', z.uuid().parse(existente.id)).eq('versao', z.int().parse(existente.versao)).select('id')
    : await banco.from('recibos_modelos').insert(dados.data).select('id');
  if (error?.code === '23505') return { ok: false, erro: 'Confira os campos marcados. Nada foi salvo.', campos: { nome: 'Já existe um modelo com este nome.' } };
  if (error) return falhou(error);
  if (!data.length) return MODELO_MUDOU;
  refresh();
  return { ok: true, dados: undefined };
}

export async function arquivarModelo(id: string, versao: number): Promise<Resultado> {
  await exigirSessao('configuracoes.editar');
  const banco = await bancoDoUsuario();
  const { data, error } = await banco.from('recibos_modelos').update({ ativo: false }).eq('id', z.uuid().parse(id)).eq('versao', z.int().parse(versao)).select('id');
  if (error) return falhou(error);
  if (!data.length) return MODELO_MUDOU;
  refresh();
  return { ok: true, dados: undefined };
}
const MODELO_MUDOU = { ok: false as const, erro: 'Outra pessoa mudou este modelo enquanto você editava. Nada foi salvo. Feche e abra de novo para ver a versão atual.' };

export async function salvarAjustes(versao: number, entrada: Ajustes): Promise<Resultado<{ versao: number }>> {
  await exigirSessao('configuracoes.editar');
  const dados = esquemaAjustes.safeParse(entrada);
  if (!dados.success) return camposComErro(dados.error.issues);
  const banco = await bancoDoUsuario();
  const { data, error } = await banco.from('configuracoes_recibos').update(dados.data).eq('versao', z.int().parse(versao)).select('versao').maybeSingle();
  if (error) return falhou(error);
  if (!data) return { ok: false, erro: 'Outra pessoa mudou estes ajustes enquanto você editava. Nada foi salvo. Abra a página de novo para ver os atuais.' };
  refresh();
  return { ok: true, dados: data };
}

export async function trocarLogo(formulario: FormData): Promise<Resultado> {
  await exigirSessao('configuracoes.editar');
  const arquivo = formulario.get('logo');
  if (!(arquivo instanceof File) || arquivo.size > 900_000) return { ok: false, erro: 'A imagem ficou grande demais. Escolha outra.' };
  const dados = Buffer.from(await arquivo.arrayBuffer());
  if (dados.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return { ok: false, erro: 'Escolha uma imagem PNG ou JPEG.' };
  const banco = await bancoDoUsuario();
  const { error } = await banco.from('logos').insert({ dados: `\\x${dados.toString('hex')}` });
  if (error) return falhou(error);
  refresh();
  return { ok: true, dados: undefined };
}

export async function avancarNumeracao(proximo: number): Promise<Resultado> {
  await exigirSessao('administrador');
  const numero = esquemaNumero.safeParse(proximo);
  if (!numero.success) return { ok: false, erro: 'Informe um número.' };
  const banco = await bancoDoUsuario();
  const { error } = await banco.rpc('avancar_numeracao_dos_recibos', { p_proximo: numero.data });
  if (error) return falhou(error);
  refresh();
  return { ok: true, dados: undefined };
}
