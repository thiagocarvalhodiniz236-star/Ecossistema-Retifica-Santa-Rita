import { NextResponse, type NextRequest } from 'next/server';
import { bancoDoUsuario } from '@/lib/supabase/servidor';

async function sair(pedido: NextRequest) {
  const banco = await bancoDoUsuario();
  await banco.auth.signOut({ scope: 'local' });
  const entrada = new URL('/entrar', pedido.url);
  if (pedido.nextUrl.searchParams.get('motivo') === 'sem-acesso') entrada.searchParams.set('motivo', 'sem-acesso');
  return NextResponse.redirect(entrada, 303);
}

/** GET atende o redirecionamento de quem perdeu o acesso com a tela aberta. */
export { sair as GET, sair as POST };
