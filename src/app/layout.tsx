import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import './tokens.css';
import './componentes.css';
import './sistema.css';

export const metadata: Metadata = {
  title: { default: 'Retífica Santa Rita', template: '%s | Retífica Santa Rita' },
  description: 'Sistema de Gestão Integrada para Retífica',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'Santa Rita', statusBarStyle: 'black' },
};
export const viewport: Viewport = { themeColor: '#16191D', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function Raiz({ children }: { children: ReactNode }) {
  const tema = (await cookies()).get('tema')?.value === 'oficina' ? 'oficina' : 'escritorio';
  return (
    <html lang="pt-BR" data-tema={tema}>
      <body>{children}</body>
    </html>
  );
}
