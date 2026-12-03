import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { carregarConfig, carregarFonte, hojeISO } from './config';

const raiz = ReactDOM.createRoot(document.getElementById('root')!);

(async () => {
  const cfg = await carregarConfig();
  const seed = await import('./sim/seed');
  seed.configurar(cfg.fonte === 'api' || cfg.hoje ? hojeISO() : null, cfg.modulos);
  try {
    await carregarFonte();
  } catch (e: any) {
    raiz.render(
      <div style={{ fontFamily: 'Inter, Arial, sans-serif', padding: 32, maxWidth: 560, margin: '10vh auto', color: '#0f172a' }}>
        <div style={{ color: '#003E88', fontWeight: 700, fontSize: 20 }}>Consigaz Performance</div>
        <p>Não foi possível carregar os dados da API ({cfg.apiUrl}).</p>
        <p style={{ color: '#64748b', fontSize: 13 }}>{String(e?.message ?? e)}</p>
        <button onClick={() => location.reload()} style={{ marginTop: 12, padding: '8px 14px', borderRadius: 8, background: '#003E88', color: '#fff', border: 0 }}>Tentar de novo</button>
      </div>,
    );
    return;
  }
  const { default: App } = await import('./App');
  raiz.render(<React.StrictMode><App /></React.StrictMode>);
})();
