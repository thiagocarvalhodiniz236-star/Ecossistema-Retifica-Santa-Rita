import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL } from '@/lib/ambiente';

const PUBLICAS = ['/entrar', '/sair'];

function politicaDeConteudo(nonce: string) {
  const desenvolvimento = process.env.NODE_ENV === 'development';
  return [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${desenvolvimento ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' blob: data:`,
    `font-src 'self'`,
    `connect-src 'self' ${SUPABASE_URL} ${SUPABASE_URL.replace(/^http/, 'ws')}`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
  ].join('; ');
}

/** Renova a sessão, manda para a entrada quem não tem login e aplica a política de conteúdo. */
export async function proxy(pedido: NextRequest) {
  const csp = politicaDeConteudo(btoa(crypto.randomUUID()));
  const seguir = () => {
    const cabecalhos = new Headers(pedido.headers);
    cabecalhos.set('Content-Security-Policy', csp);
    return NextResponse.next({ request: { headers: cabecalhos } });
  };
  let resposta = seguir();
  const tinhaLogin = pedido.cookies.getAll().some((c) => c.name.startsWith('sb-'));

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, {
    cookies: {
      getAll: () => pedido.cookies.getAll(),
      setAll: (novos, cabecalhos) => {
        for (const { name, value } of novos) pedido.cookies.set(name, value);
        resposta = seguir();
        for (const { name, value, options } of novos) resposta.cookies.set(name, value, options);
        for (const [nome, valor] of Object.entries(cabecalhos)) resposta.headers.set(nome, valor);
      },
    },
  });
  const { data } = await supabase.auth.getClaims();

  const { pathname, search } = pedido.nextUrl;
  if (!data && !PUBLICAS.includes(pathname)) {
    const entrada = new URL('/entrar', pedido.url);
    if (pathname !== '/') entrada.searchParams.set('destino', pathname + search);
    if (tinhaLogin) entrada.searchParams.set('motivo', 'sem-acesso');
    const ida = NextResponse.redirect(entrada);
    for (const c of resposta.cookies.getAll()) ida.cookies.set(c);
    return ida;
  }
  resposta.headers.set('Content-Security-Policy', csp);
  return resposta;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|fontes/|marca/|icon|apple-icon|favicon.ico|manifest.webmanifest).*)'],
};
