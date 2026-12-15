import React, { useEffect, useRef, useState } from 'react';
import { ResponsiveContainer, AreaChart, Area } from 'recharts';
import { cx } from './ui';

/** Número que conta até o valor e pisca quando muda ao vivo. */
export function Contador({ valor, formato, className, duracao = 900 }: { valor: number; formato: (v: number) => string; className?: string; duracao?: number }) {
  const [v, setV] = useState(0);
  const [pisca, setPisca] = useState(false);
  const de = useRef(0);
  const primeira = useRef(true);
  useEffect(() => {
    const ini = de.current, fim = valor, t0 = performance.now();
    if (!primeira.current && Math.abs(fim - ini) > 0.005) { setPisca(true); setTimeout(() => setPisca(false), 1400); }
    primeira.current = false;
    let raf = 0;
    const passo = (t: number) => {
      const p = Math.min(1, (t - t0) / duracao);
      const e = 1 - Math.pow(1 - p, 3);
      setV(ini + (fim - ini) * e);
      if (p < 1) raf = requestAnimationFrame(passo); else de.current = fim;
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [valor, duracao]);
  return <span className={cx('tabular-nums transition-colors duration-700 rounded', pisca && 'bg-emerald-300/30 text-emerald-600', className)}>{formato(v)}</span>;
}

export function Sparkline({ dados, cor = '#003E88', altura = 36 }: { dados: number[]; cor?: string; altura?: number }) {
  const id = useRef('sp' + Math.random().toString(36).slice(2, 8)).current;
  return (
    <div style={{ height: altura }} className="w-full">
      <ResponsiveContainer>
        <AreaChart data={dados.map((v, i) => ({ i, v }))} margin={{ top: 2, bottom: 0, left: 0, right: 0 }}>
          <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={cor} stopOpacity={0.35} /><stop offset="100%" stopColor={cor} stopOpacity={0} /></linearGradient></defs>
          <Area type="monotone" dataKey="v" stroke={cor} strokeWidth={2} fill={`url(#${id})`} isAnimationActive animationDuration={900} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Anel de progresso animado (meta). */
export function Anel({ pct, tam = 140, espessura = 12, cor, children }: { pct: number; tam?: number; espessura?: number; cor?: string; children?: React.ReactNode }) {
  const r = (tam - espessura) / 2, c = 2 * Math.PI * r;
  const [p, setP] = useState(0);
  useEffect(() => { const t = setTimeout(() => setP(pct), 60); return () => clearTimeout(t); }, [pct]);
  const ok = pct >= 1;
  const cheio = Math.min(1, p);
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: tam, height: tam }}>
      <svg width={tam} height={tam} className="-rotate-90">
        <defs><linearGradient id="anel-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor={ok ? '#10b981' : '#3b82f6'} /><stop offset="100%" stopColor={ok ? '#059669' : '#003E88'} /></linearGradient></defs>
        <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke="currentColor" strokeOpacity={0.12} strokeWidth={espessura} />
        <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke={cor ?? 'url(#anel-g)'} strokeWidth={espessura} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - cheio)} style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1)' }} />
        {p > 1 && <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke="#34d399" strokeOpacity={0.55} strokeWidth={espessura / 2.5} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, p - 1))} style={{ transition: 'stroke-dashoffset 1.2s ease' }} />}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

/** Calendário de calor: um quadrado por dia, mais escuro quanto mais comissão. */
export function CalendarioCalor({ dias, valorDe, formato, inicio, fim, onDia }: { dias: Record<string, number>; valorDe?: (d: string) => number; formato: (v: number) => string; inicio: string; fim: string; onDia?: (d: string) => void }) {
  const lista: string[] = [];
  const d0 = new Date(inicio + 'T12:00:00Z'), d1 = new Date(fim + 'T12:00:00Z');
  for (let d = new Date(d0); d <= d1; d.setUTCDate(d.getUTCDate() + 1)) lista.push(d.toISOString().slice(0, 10));
  const max = Math.max(1, ...lista.map(d => valorDe ? valorDe(d) : dias[d] ?? 0));
  const offset = new Date(inicio + 'T12:00:00Z').getUTCDay(); // 0 = domingo
  const cel = [...Array(offset).fill(null), ...lista];
  const semanas: (string | null)[][] = [];
  for (let i = 0; i < cel.length; i += 7) semanas.push(cel.slice(i, i + 7));
  const cor = (v: number) => {
    if (v <= 0) return 'bg-slate-100';
    const f = v / max;
    return f > 0.75 ? 'bg-cg' : f > 0.5 ? 'bg-cg-500' : f > 0.25 ? 'bg-[#5B8DD6]' : 'bg-cg-200';
  };
  const grande = lista.length <= 62;
  return (
    <div>
      <div className="flex gap-1 overflow-x-auto pb-1">
        <div className={cx('flex flex-col gap-1 text-[10px] text-slate-400 pr-1', grande ? 'pt-0' : '')}>{['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((x, i) => <div key={i} className={cx('flex items-center', grande ? 'h-7' : 'h-3')}>{x}</div>)}</div>
        {semanas.map((s, i) => (
          <div key={i} className="flex flex-col gap-1">
            {Array.from({ length: 7 }).map((_, j) => {
              const d = s[j];
              if (!d) return <div key={j} className={grande ? 'w-7 h-7' : 'w-3 h-3'} />;
              const v = valorDe ? valorDe(d) : dias[d] ?? 0;
              return <div key={j} title={`${d.split('-').reverse().join('/')}: ${formato(v)}${onDia ? ' · clique para ver os lançamentos do dia' : ''}`} onClick={() => onDia?.(d)}
                className={cx('rounded-[5px] transition-all duration-500 hover:ring-2 hover:ring-cg-200 hover:scale-110 flex items-center justify-center', onDia && 'cursor-pointer', grande ? 'w-7 h-7 text-[9px]' : 'w-3 h-3', cor(v), v > max * 0.5 ? 'text-white' : 'text-slate-500')}>{grande ? Number(d.slice(8)) : ''}</div>;
            })}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-2">menos {['bg-slate-100', 'bg-cg-200', 'bg-[#5B8DD6]', 'bg-cg-500', 'bg-cg'].map(c => <span key={c} className={cx('w-3 h-3 rounded-[3px]', c)} />)} mais</div>
    </div>
  );
}

/** Mapa esquemático das 4 bases (posições aproximadas por latitude e longitude). */
const POS: Record<string, { lat: number; lon: number; uf: string }> = {
  bar: { lat: -23.51, lon: -46.88, uf: 'SP' }, ara: { lat: -25.59, lon: -49.41, uf: 'PR' },
  pob: { lat: -27.16, lon: -48.55, uf: 'SC' }, can: { lat: -29.92, lon: -51.18, uf: 'RS' },
};
export function MapaBases({ bases, escuro, pulsando, onBase }: { bases: { id: string; nome: string; valor: string; sub: string; intensidade: number }[]; escuro?: boolean; pulsando?: Set<string>; onBase?: (id: string) => void }) {
  const W = 360, H = 300;
  const x = (lon: number) => ((lon + 54) / 9) * W;
  const y = (lat: number) => ((-lat - 22) / 9) * H;
  const tx = escuro ? '#cbd5e1' : '#475569';
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
      <defs>
        <radialGradient id="mb-g"><stop offset="0%" stopColor="#EE1B24" stopOpacity="0.55" /><stop offset="100%" stopColor="#EE1B24" stopOpacity="0" /></radialGradient>
        <pattern id="mb-grid" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" fill="none" stroke={escuro ? '#ffffff' : '#003E88'} strokeOpacity={escuro ? 0.06 : 0.06} /></pattern>
      </defs>
      <rect width={W} height={H} rx="14" fill="url(#mb-grid)" />
      {/* litoral estilizado */}
      <path d="M352 36 C 334 58, 314 64, 300 72 C 272 90, 238 104, 224 120 C 214 140, 220 160, 216 180 C 212 205, 198 226, 172 250 C 146 274, 112 292, 92 300" fill="none" stroke={escuro ? '#38bdf8' : '#93c5fd'} strokeOpacity="0.45" strokeWidth="2" strokeDasharray="2 5" />
      <text x={W - 70} y={H - 70} fontSize="10" fill={escuro ? '#64748b' : '#94a3b8'} fontStyle="italic">Oceano</text>
      <text x={W - 70} y={H - 57} fontSize="10" fill={escuro ? '#64748b' : '#94a3b8'} fontStyle="italic">Atlântico</text>
      {bases.map(b => {
        const p = POS[b.id]; if (!p) return null;
        const cx_ = x(p.lon), cy_ = y(p.lat), r = 7 + 9 * b.intensidade;
        const pulsa = pulsando?.has(b.id);
        return (
          <g key={b.id} onClick={() => onBase?.(b.id)} style={{ cursor: onBase ? 'pointer' : undefined }}>
            <circle cx={cx_} cy={cy_} r={r * 2.4} fill="url(#mb-g)" className={pulsa ? 'mapa-pulso-forte' : 'mapa-pulso'} style={{ transformOrigin: `${cx_}px ${cy_}px` }} />
            <circle cx={cx_} cy={cy_} r={r} fill="#003E88" stroke="#fff" strokeWidth="2.5" />
            <text x={cx_} y={cy_ + 3.5} textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">{p.uf}</text>
            {(() => { const dir = cx_ < 160; const lx = dir ? cx_ + r + 8 : cx_ - r - 8; const an = dir ? 'start' : 'end'; return <>
              <text x={lx} y={cy_ - 4} textAnchor={an} fontSize="12" fontWeight="600" fill={escuro ? '#fff' : '#0f172a'}>{b.nome}</text>
              <text x={lx} y={cy_ + 11} textAnchor={an} fontSize="11" fill={tx}>{b.valor}</text>
              <text x={lx} y={cy_ + 24} textAnchor={an} fontSize="9.5" fill="#94a3b8">{b.sub}</text></>; })()}
          </g>
        );
      })}
    </svg>
  );
}

/** Confete discreto quando a meta é batida. */
export function Confete({ ativo }: { ativo: boolean }) {
  if (!ativo) return null;
  const cores = ['#003E88', '#EE1B24', '#10b981', '#f59e0b', '#5B8DD6'];
  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden">
      {Array.from({ length: 70 }).map((_, i) => (
        <span key={i} className="confete" style={{ left: `${(i * 37) % 100}%`, background: cores[i % cores.length], animationDelay: `${(i % 14) * 0.06}s`, transform: `rotate(${i * 29}deg)` }} />
      ))}
    </div>
  );
}

export function AoVivo({ texto = 'Ao vivo', escuro }: { texto?: string; escuro?: boolean }) {
  return <span className={cx('inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider', escuro ? 'text-emerald-300' : 'text-emerald-600')}>
    <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" /><span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" /></span>{texto}
  </span>;
}
