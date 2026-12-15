import React, { useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { Classificacao } from '../engine/types';
import type { StatusAprov } from '../store';

export const brl = (v: number, d = 2) => 'R$ ' + (v ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const brlK = (v: number) => Math.abs(v) >= 1e6 ? 'R$ ' + (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' mi' : Math.abs(v) >= 1000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : brl(v, 0);
export const num = (v: number, d = 0) => (v ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const pct = (v: number, d = 1) => ((v ?? 0) * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';
export const dataBR = (iso?: string | null) => iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—';
export const dataHoraBR = (iso?: string | null) => iso ? `${dataBR(iso)} ${iso.slice(11, 16)}` : '—';
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function Card({ children, className, pad = true }: { children: React.ReactNode; className?: string; pad?: boolean }) {
  return <div className={cx('bg-white rounded-[14px] border border-borda shadow-card', pad && 'p-4 sm:p-5', className)}>{children}</div>;
}

export function PageHeader({ titulo, sub, acoes }: { titulo: string; sub?: React.ReactNode; acoes?: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">{titulo}</h1>
        {sub && <div className="text-sm text-slate-500 mt-1">{sub}</div>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </div>
  );
}

export function Kpi({ rotulo, valor, sub, icone, destaque, onClick }: { rotulo: string; valor: React.ReactNode; sub?: React.ReactNode; icone?: React.ReactNode; destaque?: 'ok' | 'alerta' | 'erro'; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={cx('bg-white rounded-[14px] border border-borda shadow-card p-4 flex flex-col gap-1 min-w-0', onClick && 'cursor-pointer hover:border-crm-200 transition')}>
      <div className="flex items-center justify-between gap-2 text-[13px] text-slate-500">
        <span className="truncate">{rotulo}</span>
        {icone && <span className={cx('shrink-0 rounded-lg p-1.5', destaque === 'erro' ? 'bg-red-50 text-flame' : destaque === 'alerta' ? 'bg-amber-50 text-amber-600' : 'bg-crm-50 text-crm-700')}>{icone}</span>}
      </div>
      <div className="text-xl sm:text-2xl font-semibold text-slate-900 tabular-nums truncate">{valor}</div>
      {sub && <div className="text-xs text-slate-500 truncate">{sub}</div>}
    </div>
  );
}

export function Btn({ children, onClick, variante = 'primario', tam = 'md', disabled, type = 'button', title, className }: {
  children: React.ReactNode; onClick?: () => void; variante?: 'primario' | 'secundario' | 'perigo' | 'fantasma' | 'ok'; tam?: 'sm' | 'md';
  disabled?: boolean; type?: 'button' | 'submit'; title?: string; className?: string;
}) {
  const v = {
    primario: 'bg-crm text-white hover:bg-crm-700 border-crm',
    secundario: 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50',
    perigo: 'bg-white text-red-700 border-red-200 hover:bg-red-50',
    fantasma: 'bg-transparent text-crm-700 border-transparent hover:bg-crm-50',
    ok: 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700',
  }[variante];
  return (
    <button type={type} title={title} disabled={disabled} onClick={onClick}
      className={cx('inline-flex items-center justify-center gap-1.5 rounded-lg border font-medium transition whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed', tam === 'sm' ? 'text-xs px-2.5 py-1.5' : 'text-sm px-3.5 py-2', v, className)}>
      {children}
    </button>
  );
}

const CLASSE: Record<Classificacao, [string, string]> = {
  liberado: ['Liberado', 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'],
  atencao: ['Atenção', 'bg-amber-50 text-amber-700 ring-amber-600/20'],
  bloqueado: ['Bloqueado', 'bg-red-50 text-red-700 ring-red-600/20'],
};
export function ClassBadge({ c }: { c: Classificacao }) {
  const [t, k] = CLASSE[c];
  return <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset whitespace-nowrap', k)}>{t}</span>;
}

export const STATUS_LABEL: Record<StatusAprov, string> = {
  em_processamento: 'Em processamento', aguardando_supervisor: 'Aguardando supervisor', aguardando_regional: 'Aguardando gerente regional',
  aguardando_geral: 'Aguardando gerente geral', aprovado: 'Aprovado', devolvido: 'Devolvido', bloqueado: 'Bloqueado',
};
const STATUS_COR: Record<StatusAprov, string> = {
  em_processamento: 'bg-sky-50 text-sky-700 ring-sky-600/20', aguardando_supervisor: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  aguardando_regional: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20', aguardando_geral: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  aprovado: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', devolvido: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  bloqueado: 'bg-red-50 text-red-700 ring-red-600/20',
};
export function StatusPill({ s }: { s: StatusAprov }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset max-w-full', STATUS_COR[s])}>
    <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />{STATUS_LABEL[s]}
  </span>;
}

export function Tag({ children, cor = 'slate' }: { children: React.ReactNode; cor?: 'slate' | 'blue' | 'amber' | 'red' | 'green' | 'violet' }) {
  const k = { slate: 'bg-slate-100 text-slate-600', blue: 'bg-crm-50 text-crm-700', amber: 'bg-amber-50 text-amber-700', red: 'bg-red-50 text-red-700', green: 'bg-emerald-50 text-emerald-700', violet: 'bg-violet-50 text-violet-700' }[cor];
  return <span className={cx('inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium max-w-full', k)}>{children}</span>;
}

export function Drawer({ aberto, onClose, titulo, sub, children, largura = 'max-w-xl' }: { aberto: boolean; onClose: () => void; titulo: React.ReactNode; sub?: React.ReactNode; children: React.ReactNode; largura?: string }) {
  if (!aberto) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]" onClick={onClose} />
      <div className={cx('relative h-full w-full bg-white shadow-2xl flex flex-col animate-[slide_.2s_ease-out]', largura)}>
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200">
          <div className="min-w-0"><div className="font-semibold text-slate-900">{titulo}</div>{sub && <div className="text-sm text-slate-500 mt-0.5">{sub}</div>}</div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500" aria-label="Fechar"><X size={18} /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function Modal({ aberto, onClose, titulo, children, rodape }: { aberto: boolean; onClose: () => void; titulo: string; children: React.ReactNode; rodape?: React.ReactNode }) {
  if (!aberto) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="relative bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="font-semibold text-slate-900">{titulo}</div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500" aria-label="Fechar"><X size={18} /></button>
        </div>
        <div className="px-5 py-4 overflow-y-auto">{children}</div>
        {rodape && <div className="px-5 py-3 border-t border-slate-200 flex justify-end gap-2">{rodape}</div>}
      </div>
    </div>
  );
}

export function Campo({ rotulo, children, dica }: { rotulo: string; children: React.ReactNode; dica?: string }) {
  return <label className="block"><span className="block text-xs font-medium text-slate-600 mb-1">{rotulo}</span>{children}{dica && <span className="block text-[11px] text-slate-400 mt-1">{dica}</span>}</label>;
}
export const inputBase = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-crm-100 focus:border-crm';
export const inputCls = 'w-full ' + inputBase;

/** Copia o título de cada coluna para as células (data-label): no celular a tabela vira cartões e nada sai da tela. */
function rotularCelulas(t: HTMLTableElement) {
  const cab: string[] = []; const ocupado: number[] = [];
  t.querySelectorAll('thead tr').forEach((tr, linha) => {
    let col = 0;
    tr.querySelectorAll('th,td').forEach(c => {
      while ((ocupado[col] ?? -1) >= linha) col++;
      const cel = c as HTMLTableCellElement; const span = cel.colSpan || 1; const txt = (cel.textContent ?? '').trim();
      for (let k = 0; k < span; k++) { if (span === 1 || !cab[col + k]) cab[col + k] = span === 1 ? txt : (cab[col + k] || ''); if ((cel.rowSpan || 1) > 1) ocupado[col + k] = linha + cel.rowSpan - 1; }
      if (span === 1 && txt) cab[col] = txt;
      col += span;
    });
  });
  t.querySelectorAll('tbody tr, tfoot tr').forEach(tr => {
    let i = 0;
    Array.from(tr.children).forEach(c => {
      const span = (c as HTMLTableCellElement).colSpan || 1;
      const rot = span > 1 ? '' : (cab[i] ?? '');
      if (c.getAttribute('data-label') !== rot) c.setAttribute('data-label', rot);
      c.classList.toggle('cel-larga', span > 1);
      i += span;
    });
  });
}

export function Tabela({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const t = ref.current?.querySelector('table'); if (t) rotularCelulas(t); });
  useLayoutEffect(() => {
    const t = ref.current?.querySelector('table'); if (!t) return;
    const ob = new MutationObserver(() => rotularCelulas(t));
    ob.observe(t, { childList: true, subtree: true });
    return () => ob.disconnect();
  }, []);
  return <div ref={ref} className={cx('tab-resp overflow-x-auto sm:mx-0', className)}><table className="min-w-full text-sm">{children}</table></div>;
}
export const th = 'text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500 px-3 py-2 border-b border-borda whitespace-nowrap bg-fundo';
export const td = 'px-3 py-2.5 border-b border-slate-100 whitespace-nowrap';
export const tdNum = td + ' text-right tabular-nums';

export function Vazio({ texto }: { texto: string }) {
  return <div className="text-center text-sm text-slate-500 py-10">{texto}</div>;
}

export function Barra({ valor, max = 1, cor = 'bg-crm' }: { valor: number; max?: number; cor?: string }) {
  const w = Math.max(0, Math.min(100, (valor / max) * 100));
  return <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className={cx('h-full rounded-full transition-all', cor)} style={{ width: `${w}%` }} /></div>;
}

export function Segmentado<T extends string>({ opcoes, valor, onChange }: { opcoes: { v: T; t: string }[]; valor: T; onChange: (v: T) => void }) {
  return <div className="inline-flex flex-wrap max-w-full rounded-lg bg-slate-100 p-0.5">
    {opcoes.map(o => <button key={o.v} onClick={() => onChange(o.v)} className={cx('px-3 py-1.5 text-xs font-medium rounded-md transition', valor === o.v ? 'bg-white text-crm-700 shadow-sm' : 'text-slate-600 hover:text-slate-900')}>{o.t}</button>)}
  </div>;
}

export function Avatar({ nome, tam = 32, cor }: { nome: string; tam?: number; cor?: string }) {
  const ini = nome.split(' ').filter(Boolean).map(s => s[0]).slice(0, 2).join('').toUpperCase();
  return <span className={cx('inline-flex items-center justify-center rounded-full font-semibold shrink-0', cor ?? 'bg-crm-100 text-crm-700')} style={{ width: tam, height: tam, fontSize: tam * 0.38 }}>{ini}</span>;
}

/** Texto que o Excel leria como fórmula (=, +, -, @, tab, enter) ganha um apóstrofo na frente: um nome vindo
 *  do TOTVS ou de planilha importada não executa nada no computador de quem abre o arquivo. */
export const semFormula = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);

export function baixarCSV(nome: string, linhas: (string | number)[][]) {
  const csv = '﻿' + linhas.map(l => l.map(c => {
    const s = typeof c === 'number' ? c.toLocaleString('pt-BR', { maximumFractionDigits: 2, useGrouping: false }) : semFormula(String(c ?? ''));
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(';')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = nome; a.click();
}
