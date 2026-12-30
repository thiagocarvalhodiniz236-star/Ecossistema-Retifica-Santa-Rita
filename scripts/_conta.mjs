import { createClient } from '@supabase/supabase-js';

export function clienteDoServidor() {
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: chave } = process.env;
  if (!url || !chave) throw new Error('Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY.');
  return createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Cria a empresa e o primeiro administrador. Se o segundo passo falhar, a empresa fica suspensa. */
export async function criarEmpresa(servidor, { empresa, nome, email, senha }) {
  const criada = await servidor.from('empresas').insert({ nome: empresa }).select('id').single();
  if (criada.error) throw criada.error;
  const desfazer = () => servidor.from('empresas').update({ ativa: false }).eq('id', criada.data.id);

  const login = await servidor.auth.admin.createUser({ email, password: senha, email_confirm: true });
  if (login.error) {
    await desfazer();
    throw login.error;
  }
  const id = login.data.user.id;
  const pessoa = await servidor
    .from('usuarios')
    .insert({ id, empresa_id: criada.data.id, nome, email, papel: 'administrador' });
  if (pessoa.error) {
    await servidor.auth.admin.deleteUser(id);
    await desfazer();
    throw pessoa.error;
  }
  return { empresaId: criada.data.id, usuarioId: id };
}
