// Next.js gera o site como arquivos estáticos (pasta "out"), que o backend .NET entrega junto com a API.
// Um único serviço no servidor: o .NET responde /api e o site. Em desenvolvimento (npm run dev),
// as chamadas /api vão para o backend em API_URL (padrão http://localhost:5080).
const dev = process.env.NODE_ENV !== 'production';
/** @type {import('next').NextConfig} */
const config = {
  output: dev ? undefined : 'export',
  // No site de demonstração (GitHub Pages em /comissoes) os arquivos ficam numa subpasta.
  basePath: process.env.NEXT_BASE_PATH || '',
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
  ...(dev ? { async rewrites() { return [{ source: '/api/:path*', destination: `${process.env.API_URL || 'http://localhost:5080'}/api/:path*` }]; } } : {}),
};
export default config;
