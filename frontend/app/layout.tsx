import type { Metadata, Viewport } from 'next';
import '../src/index.css';

export const metadata: Metadata = { title: 'Consigaz Comissões' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#003E88' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="bg-slate-50">{children}</body>
    </html>
  );
}
