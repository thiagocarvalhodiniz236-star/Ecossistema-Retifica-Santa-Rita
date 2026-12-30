'use server';

import { refresh, revalidatePath } from 'next/cache';
import { z } from 'zod';
import { camposComErro, falhou, type Resultado } from '@/lib/resultado';
import { exigirLogin, exigirSessao } from '@/lib/sessao';
import { gestaoDeLogins } from '@/lib/supabase/admin';
import { bancoDoUsuario } from '@/lib/supabase/servidor';
import { esquemaSenha, esquemaUsuario, type DadosDoUsuario } from './esquema';
import { senhaTemporaria } from './senha';

export type Credencial = { id: string; nome: string; email: string; senha: string };
const EMAIL_EM_USO = { ok: false as const, erro: 'Confira os campos marcados.', campos: { email: 'Este e-mail já tem um acesso no sistema. Use outro.' } };
const esquemaId = z.uuid();
const esquemaVersao = z.int().positive();

export async function criarUsuario(entrada: DadosDoUsuario): Promise<Resultado<Credencial>> {
  await exigirSessao('administrador');
  const dados = esquemaUsuario.safeParse(entrada);
  if (!dados.success) return camposComErro(dados.error.issues);
  const { nome, email, papel, permissoes } = dados.data;

  const senha = senhaTemporaria();
  const logins = gestaoDeLogins();
  const { data, error } = await logins.createUser({ email, password: senha, email_confirm: true });
  if (error) return error.code === 'email_exists' ? EMAIL_EM_USO : falhou(error);

  const id = data.user.id;
  const banco = await bancoDoUsuario();
  const ligado = await banco.rpc('criar_usuario', { p_id: id, p_nome: nome, p_papel: papel, p_permissoes: permissoes });
  if (ligado.error) {
    // Sem empresa, o login não abre nada. Apagar libera o e-mail para uma nova tentativa.
    const { error: sobra } = await logins.deleteUser(id);
    if (sobra) console.error('Login sem empresa não pôde ser apagado:', id, sobra.message);
    return falhou(ligado.error);
  }
  revalidatePath('/usuarios');
  return { ok: true, dados: { id, nome, email, senha } };
}

export async function atualizarUsuario(
  idRecebido: string,
  versaoRecebida: number,
  entrada: DadosDoUsuario,
): Promise<Resultado<{ versao: number }, DadosDoUsuario>> {
  await exigirSessao('administrador');
  const dados = esquemaUsuario.safeParse(entrada);
  if (!dados.success) return camposComErro(dados.error.issues);
  const id = esquemaId.parse(idRecebido);
  const { nome, email, papel, permissoes } = dados.data;

  const banco = await bancoDoUsuario();
  const { error } = await banco.rpc('atualizar_usuario', {
    p_id: id, p_versao: esquemaVersao.parse(versaoRecebida), p_nome: nome, p_papel: papel, p_permissoes: permissoes,
  });
  const lido = await banco
    .from('usuarios')
    .select('nome, email, papel, versao, atualizado_por, permissoes(modulo, acao)')
    .eq('id', id)
    .maybeSingle();
  if (lido.error || !lido.data) return falhou(error ?? lido.error ?? { message: 'usuário não encontrado' });
  const atual = lido.data;

  if (error?.message === 'conflito_de_edicao') {
    const autor = atual.atualizado_por
      ? await banco.from('usuarios').select('nome').eq('id', atual.atualizado_por).maybeSingle()
      : null;
    return {
      ok: false,
      erro: 'Outra pessoa mudou este cadastro.',
      conflito: {
        quem: autor?.data?.nome ?? 'Outra pessoa',
        versao: atual.versao,
        atual: { nome: atual.nome, email: atual.email, papel: atual.papel, permissoes: atual.permissoes.map((p) => `${p.modulo}.${p.acao}`) },
      },
    };
  }
  if (error) return falhou(error);

  let versao = atual.versao;
  if (email !== atual.email) {
    // A leitura acima passou pelas regras do banco: a pessoa é da empresa deste administrador.
    const troca = await gestaoDeLogins().updateUserById(id, { email, email_confirm: true });
    if (troca.error) {
      refresh();
      const motivo = troca.error.code === 'email_exists' ? 'Este e-mail já tem um acesso no sistema.' : 'Não foi possível trocar o e-mail.';
      return { ok: false, erro: 'As outras mudanças foram salvas, mas o e-mail continua o anterior.', campos: { email: motivo }, conflito: undefined };
    }
    // Uma gravação qualquer faz o banco copiar o e-mail novo do login e registrar na auditoria.
    const copia = await banco.from('usuarios').update({ nome }).eq('id', id).select('versao').single();
    if (copia.error) return falhou(copia.error);
    versao = copia.data.versao;
  }
  refresh();
  return { ok: true, dados: { versao } };
}

export async function definirAcesso(id: string, ativo: boolean): Promise<Resultado> {
  await exigirSessao('administrador');
  const banco = await bancoDoUsuario();
  const { data, error } = await banco.from('usuarios').update({ ativo: ativo === true }).eq('id', esquemaId.parse(id)).select('id');
  if (error || !data.length) return falhou(error ?? { message: 'usuário não encontrado' });
  refresh();
  return { ok: true, dados: undefined };
}

export async function gerarNovaSenha(id: string): Promise<Resultado<Credencial>> {
  const eu = await exigirSessao('administrador');
  if (id === eu.id) return { ok: false, erro: 'Para trocar a sua senha, use a página Minha conta.' };
  const banco = await bancoDoUsuario();
  // Marca primeiro, com as regras do banco. Isso também encerra os acessos abertos.
  const marca = await banco.from('usuarios').update({ trocar_senha: true }).eq('id', esquemaId.parse(id)).select('nome, email').maybeSingle();
  if (marca.error || !marca.data) return falhou(marca.error ?? { message: 'usuário não encontrado' });
  const senha = senhaTemporaria();
  const { error } = await gestaoDeLogins().updateUserById(id, { password: senha });
  if (error) return falhou(error);
  refresh();
  return { ok: true, dados: { id, ...marca.data, senha } };
}

export async function trocarMinhaSenha(atual: string, nova: string): Promise<Resultado> {
  const eu = await exigirLogin();
  const valida = esquemaSenha.safeParse(nova);
  if (!valida.success) return { ok: false, erro: 'Confira os campos marcados.', campos: { nova: valida.error.issues[0]!.message } };
  if (atual === nova) return { ok: false, erro: 'Confira os campos marcados.', campos: { nova: 'Escolha uma senha diferente da atual.' } };

  const banco = await bancoDoUsuario();
  // Entrar de novo confirma a senha atual e renova esta sessão.
  const conferida = await banco.auth.signInWithPassword({ email: eu.email, password: String(atual) });
  if (conferida.error) {
    return conferida.error.code === 'invalid_credentials'
      ? { ok: false, erro: 'Confira os campos marcados.', campos: { atual: 'A senha atual não confere.' } }
      : falhou(conferida.error);
  }
  const troca = await banco.auth.updateUser({ password: valida.data });
  if (troca.error) return falhou(troca.error);
  await banco.auth.signOut({ scope: 'others' });
  const { error } = await banco.rpc('confirmar_troca_de_senha');
  if (error) return falhou(error);
  return { ok: true, dados: undefined };
}
