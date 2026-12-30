import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL } from '@/lib/ambiente';

/**
 * Login com a chave secreta: só para criar login, trocar e-mail e gerar senha.
 * Quem chama confere antes se o pedido vem de um administrador e se a pessoa é da empresa dele.
 */
export function gestaoDeLogins() {
  const chave = process.env.SUPABASE_SECRET_KEY;
  if (!chave) throw new Error('SUPABASE_SECRET_KEY não configurada.');
  return createClient(SUPABASE_URL, chave, { auth: { persistSession: false, autoRefreshToken: false } }).auth.admin;
}
