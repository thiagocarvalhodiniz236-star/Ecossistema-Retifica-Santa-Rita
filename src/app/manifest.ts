import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Retífica Santa Rita',
    short_name: 'Santa Rita',
    description: 'Sistema de Gestão Integrada para Retífica',
    lang: 'pt-BR',
    start_url: '/',
    display: 'standalone',
    background_color: '#16191D',
    theme_color: '#16191D',
    icons: [192, 512].flatMap((t) => [
      { src: `/marca/icone-${t}.png`, sizes: `${t}x${t}`, type: 'image/png', purpose: 'any' as const },
      { src: `/marca/icone-${t}.png`, sizes: `${t}x${t}`, type: 'image/png', purpose: 'maskable' as const },
    ]),
  };
}
