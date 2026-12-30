import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  typedRoutes: false,
  // O PDF do recibo lê as letras do disco. Sem isto, elas não vão junto na publicação.
  serverExternalPackages: ['pdfkit'],
  outputFileTracingIncludes: { '/recibos/[numero]/pdf': ['./src/modulos/recibos/fontes/*'] },
  async headers() {
    return [
      {
        source: '/:caminho*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default config;
