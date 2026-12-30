import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { bancoDoUsuario } from './supabase/servidor';

export type Papel = 'administrador' | 'gerente' | 'funcionario';
export type Sessao = {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  trocarSenha: boolean;
  empresa: string;
  permissoes: string[];
};

/** Quem está usando o sistema. Lido uma vez por pedido, sempre do banco, nunca do token. */
const lerSessao = cache(async (): Promise<Sessao | null> => {
  const banco = await bancoDoUsuario();
  const { data: login } = await banco.auth.getClaims();
  const id = login?.claims.sub;
  if (!id) return null;
  const [usuario, permissoes, empresa] = await Promise.all([
    banco.from('usuarios').select('id, nome, email, papel, trocar_senha').eq('id', id).maybeSingle(),
    banco.from('permissoes').select('modulo, acao').eq('usuario_id', id),
    banco.from('configuracoes').select('nome_fantasia').maybeSingle(),
  ]);
  const falha = usuario.error ?? permissoes.error ?? empresa.error;
  if (falha) throw new Error(`Não foi possível ler a sessão: ${falha.message}`);
  if (!usuario.data) return null;
  return {
    id,
    nome: usuario.data.nome,
    email: usuario.data.email,
    papel: usuario.data.papel,
    trocarSenha: usuario.data.trocar_senha,
    empresa: empresa.data?.nome_fantasia ?? '',
    permissoes: (permissoes.data ?? []).map((p) => `${p.modulo}.${p.acao}`),
  };
});

export function pode(sessao: Pick<Sessao, 'papel' | 'permissoes'>, permissao?: string) {
  if (!permissao || sessao.papel === 'administrador') return true;
  return permissao !== 'administrador' && sessao.permissoes.includes(permissao);
}

/** Exige login válido. `permissao` aceita "modulo.acao" ou "administrador". */
export async function exigirSessao(permissao?: string): Promise<Sessao> {
  const sessao = await exigirLogin();
  if (sessao.trocarSenha) redirect('/trocar-senha');
  if (!pode(sessao, permissao)) redirect('/sem-permissao');
  return sessao;
}

/** Como exigirSessao, mas aceita quem ainda precisa trocar a senha temporária. */
export async function exigirLogin(): Promise<Sessao> {
  return (await lerSessao()) ?? redirect('/sair?motivo=sem-acesso');
}
