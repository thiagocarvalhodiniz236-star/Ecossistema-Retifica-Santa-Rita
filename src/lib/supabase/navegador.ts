import { createBrowserClient } from '@supabase/ssr';
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL } from '@/lib/ambiente';
import type { Database } from './banco.types';

export const bancoNoNavegador = () => createBrowserClient<Database>(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA);
