'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { camposComErro, falhou, type Resultado } from '@/lib/resultado';
import { exigirSessao } from '@/lib/sessao';
import { bancoDoUsuario } from '@/lib/supabase/servidor';
import { esquemaEmpresa, type DadosDaEmpresa } from './esquema';

const COLUNAS = 'nome_fantasia, razao_social, cnpj, inscricao_estadual, ramo, telefone, whatsapp, email, cep, endereco, cidade, estado';

export async function salvarEmpresa(versao: number, entrada: DadosDaEmpresa): Promise<Resultado<{ versao: number }, DadosDaEmpresa>> {
  await exigirSessao('configuracoes.editar');
  const dados = esquemaEmpresa.safeParse(entrada);
  if (!dados.success) return camposComErro(dados.error.issues);

  const banco = await bancoDoUsuario();
  const salvo = await banco.from('configuracoes').update(dados.data).eq('versao', z.int().parse(versao)).select('versao').maybeSingle();
  if (salvo.error) return falhou(salvo.error);
  if (salvo.data) {
    refresh();
    return { ok: true, dados: salvo.data };
  }

  const lido = await banco.from('configuracoes').select(`${COLUNAS}, versao, atualizado_por`).single();
  if (lido.error) return falhou(lido.error);
  const { versao: nova, atualizado_por, ...atual } = lido.data;
  // Só o administrador lê o nome dos colegas. Para os demais, a mensagem é genérica.
  const autor = atualizado_por ? await banco.from('usuarios').select('nome').eq('id', atualizado_por).maybeSingle() : null;
  return { ok: false, erro: 'Outra pessoa mudou estes dados.', conflito: { quem: autor?.data?.nome ?? 'Outra pessoa', versao: nova, atual } };
}
