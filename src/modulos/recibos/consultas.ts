import 'server-only';
import { cache } from 'react';
import { bancoDoUsuario } from '@/lib/supabase/servidor';
import type { Empresa, ReciboNoPapel } from './texto';

const COLUNAS =
  'id, numero, nome, documento, valor_centavos, data_recebimento, os, tipo_pagamento, descricao, observacoes, empresa, logo_id, emitido_em, emitido_por_nome, situacao, cancelado_em, cancelado_por_nome, justificativa, substitui, substituido_por, impressoes, pdfs';

export const lerRecibo = cache(async (texto: string) => {
  if (!/^\d{1,9}$/.test(texto)) return null;
  const banco = await bancoDoUsuario();
  const { data, error } = await banco.from('recibos').select(COLUNAS).eq('numero', Number(texto)).maybeSingle();
  if (error) throw new Error(error.message);
  return data && { ...data, empresa: data.empresa as Empresa };
});
export type Recibo = ReciboNoPapel & NonNullable<Awaited<ReturnType<typeof lerRecibo>>>;

export async function lerAjustes() {
  const banco = await bancoDoUsuario();
  const { data, error } = await banco
    .from('configuracoes_recibos')
    .select('margem_mm, mostrar_logo, texto_rodape, impressao_automatica, versao')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function lerLogoAtual() {
  const banco = await bancoDoUsuario();
  const { data, error } = await banco.from('logos').select('id').order('criado_em', { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.id ?? null;
}

export async function lerImagem(id: string) {
  const banco = await bancoDoUsuario();
  const { data, error } = await banco.from('logos').select('dados').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  // O banco devolve o arquivo em hexadecimal, com "\x" na frente.
  return data ? Buffer.from(String(data.dados).slice(2), 'hex') : null;
}

export async function lerModelos() {
  const banco = await bancoDoUsuario();
  const { data, error } = await banco
    .from('recibos_modelos')
    .select('id, versao, nome, tipo_pagamento, descricao, observacoes')
    .eq('ativo', true)
    .order('nome');
  if (error) throw new Error(error.message);
  return data;
}

/** Quem já pagou antes, para completar o nome e o CPF/CNPJ. */
export async function lerPagadores() {
  const banco = await bancoDoUsuario();
  const { data, error } = await banco.from('recibos').select('nome, documento').order('numero', { ascending: false }).limit(500);
  if (error) throw new Error(error.message);
  const vistos = new Map<string, { nome: string; documento: string }>();
  for (const r of data) {
    const chave = r.nome.toLowerCase();
    const anterior = vistos.get(chave);
    if (!anterior) vistos.set(chave, r);
    else if (!anterior.documento) anterior.documento = r.documento;
  }
  return [...vistos.values()];
}

/** Dados atuais da empresa, para a prévia. */
export async function lerEmpresa(): Promise<Empresa> {
  const banco = await bancoDoUsuario();
  const { data, error } = await banco
    .from('configuracoes')
    .select('nome_fantasia, razao_social, cnpj, inscricao_estadual, ramo, endereco, cidade, estado, cep, telefone, whatsapp, email')
    .single();
  if (error) throw new Error(error.message);
  return data;
}
