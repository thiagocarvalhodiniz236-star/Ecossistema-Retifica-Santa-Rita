import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL } from '@/lib/ambiente';
import type { Database } from './banco.types';

/** Banco com o login de quem fez o pedido. As regras de acesso do banco valem aqui. */
export async function bancoDoUsuario() {
  const pote = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, {
    cookies: {
      getAll: () => pote.getAll(),
      setAll: (novos) => {
        try {
          for (const { name, value, options } of novos) pote.set(name, value, options);
        } catch {
          // Páginas não gravam cookies. O proxy já renovou a sessão antes.
        }
      },
    },
  });
}
