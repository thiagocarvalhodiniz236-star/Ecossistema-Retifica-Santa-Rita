import { randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { clienteDoServidor, criarEmpresa } from '../../scripts/_conta.mjs';

process.loadEnvFile('.env.local');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) {
  throw new Error('Os testes criam e alteram dados. Só rodam no banco local.');
}

export const SENHA = 'senha-de-teste-1';
export const servidor: SupabaseClient = clienteDoServidor();
export type Papel = 'administrador' | 'gerente' | 'funcionario';
export type Pessoa = { id: string; email: string; cliente: SupabaseClient };

export const semLogin = () =>
  createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });

export async function entrar(email: string, senha = SENHA) {
  const cliente = semLogin();
  const { error } = await cliente.auth.signInWithPassword({ email, password: senha });
  if (error) throw error;
  return cliente;
}

export async function novaEmpresa(nome = `Empresa ${randomUUID().slice(0, 8)}`) {
  const email = `${randomUUID()}@teste.test`;
  const { empresaId, usuarioId } = await criarEmpresa(servidor, { empresa: nome, nome: 'Dona Teste', email, senha: SENHA });
  return { empresaId, admin: { id: usuarioId, email, cliente: await entrar(email) } as Pessoa };
}

export async function novoLogin() {
  const email = `${randomUUID()}@teste.test`;
  const { data, error } = await servidor.auth.admin.createUser({ email, password: SENHA, email_confirm: true });
  if (error) throw error;
  return { id: data.user.id, email };
}

export async function novaPessoa(admin: Pessoa, papel: Papel, permissoes: string[] = [], nome = 'Pessoa Teste'): Promise<Pessoa> {
  const { id, email } = await novoLogin();
  const { error } = await admin.cliente.rpc('criar_usuario', { p_id: id, p_nome: nome, p_papel: papel, p_permissoes: permissoes });
  if (error) throw error;
  return { id, email, cliente: await entrar(email) };
}
