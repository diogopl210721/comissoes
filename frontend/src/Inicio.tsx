// Partida da plataforma: lê config.json, carrega os dados da API (ou o simulador) e abre o App.
import React, { useEffect, useState } from 'react';
import { carregarConfig, carregarFonte, hojeISO } from './config';

export default function Inicio() {
  const [tela, setTela] = useState<React.ReactNode>(null);
  useEffect(() => {
    let vivo = true;
    (async () => {
      const cfg = await carregarConfig();
      const seed = await import('./sim/seed');
      seed.configurar(cfg.fonte === 'api' || cfg.hoje ? hojeISO() : null, cfg.modulos);
      try {
        await carregarFonte();
      } catch (e: any) {
        if (vivo) setTela(
          <div style={{ fontFamily: 'Inter, Arial, sans-serif', padding: 32, maxWidth: 560, margin: '10vh auto', color: '#0f172a' }}>
            <div style={{ color: '#003E88', fontWeight: 700, fontSize: 20 }}>Consigaz Comissões</div>
            <p>Não foi possível carregar os dados da API ({cfg.apiUrl}).</p>
            <p style={{ color: '#64748b', fontSize: 13 }}>{String(e?.message ?? e)}</p>
            <button onClick={() => location.reload()} style={{ marginTop: 12, padding: '8px 14px', borderRadius: 8, background: '#003E88', color: '#fff', border: 0 }}>Tentar de novo</button>
          </div>);
        return;
      }
      const { default: App } = await import('./App');
      if (vivo) setTela(<App />);
    })();
    return () => { vivo = false; };
  }, []);
  return <>{tela}</>;
}
