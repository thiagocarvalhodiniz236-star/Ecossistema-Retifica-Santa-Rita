// Dados fictícios para desenvolver e testar. Só roda contra um banco deste computador.
import { createClient } from '@supabase/supabase-js';
import { clienteDoServidor, criarEmpresa } from './_conta.mjs';

const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
if (!['127.0.0.1', 'localhost'].includes(url.hostname)) throw new Error('Os dados de exemplo só entram no banco local.');

const senha = 'oficina-teste-2026';
const servidor = clienteDoServidor();
const novoCliente = () =>
  createClient(url.href, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
const exigir = ({ error, data }) => {
  if (error) throw error;
  return data;
};

const { data: jaExiste } = await servidor.from('usuarios').select('id').eq('email', 'ana@exemplo.test');
if (jaExiste?.length) {
  console.log('Os dados de exemplo já existem.');
  process.exit(0);
}

await criarEmpresa(servidor, { empresa: 'Retífica Modelo', nome: 'Ana Prado', email: 'ana@exemplo.test', senha });
await criarEmpresa(servidor, { empresa: 'Outra Retífica', nome: 'Olga Outra', email: 'olga@outra.test', senha });

const ana = novoCliente();
exigir(await ana.auth.signInWithPassword({ email: 'ana@exemplo.test', password: senha }));
exigir(await ana.rpc('confirmar_troca_de_senha'));
const catalogo = exigir(await ana.from('permissoes_catalogo').select('*'));

const pessoas = [
  ['Bruno Reis', 'gerente'],
  ['Carla Nunes', 'funcionario'],
  ...['Diego Lima', 'Elisa Moura', 'Fábio Teles', 'Gilda Ramos', 'Heitor Sá', 'Íris Campos', 'João Vidal', 'Kátia Luz',
    'Leandro Aparecido de Vasconcelos Albuquerque', 'Márcia Dutra'].map((n) => [n, 'funcionario']),
];
for (const [nome, papel] of pessoas) {
  const email = `${nome.split(' ')[0].normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()}@exemplo.test`;
  const { user } = exigir(await servidor.auth.admin.createUser({ email, password: senha, email_confirm: true }));
  const permissoes = catalogo.filter((c) => c[`${papel}_inicia`]).map((c) => `${c.modulo}.${c.acao}`);
  exigir(await ana.rpc('criar_usuario', { p_id: user.id, p_nome: nome, p_papel: papel, p_permissoes: permissoes }));
  if (['Bruno Reis', 'Carla Nunes'].includes(nome)) {
    const pessoa = novoCliente();
    exigir(await pessoa.auth.signInWithPassword({ email, password: senha }));
    exigir(await pessoa.rpc('confirmar_troca_de_senha'));
  }
}
exigir(await ana.from('usuarios').update({ ativo: false }).eq('email', 'marcia@exemplo.test').select('id'));
console.log(`Entre com ana@exemplo.test (Administrador), bruno@exemplo.test (Gerente) ou carla@exemplo.test (Funcionário).\nSenha: ${senha}`);
