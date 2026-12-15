import type React from 'react';
import { Bot } from 'lucide-react';
import { Contador, Anel } from './efeitos';
import { brl, pct } from './ui';

/** Cabeçalho azul da comissão do mês, o mesmo do Comercial e do Pós-Vendas, para Revenda e Licitações. */
export function HeroComissao({ nome, periodo, total, chips, nota, anel }: {
  nome: string; periodo: string; total: number; chips: [string, number][]; nota: string;
  anel?: { pct: number; rotulo: string; linhas: React.ReactNode[] };
}) {
  return (
    <div className="entrar relative overflow-hidden rounded-3xl bg-gradient-to-br from-cg-900 via-cg-700 to-cg-500 text-white p-5 sm:p-7 shadow-xl">
      <div className="absolute -right-16 -top-20 w-72 h-72 rounded-full bg-white/5" />
      <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <div className="min-w-0">
          <div className="text-sm text-cg-100">Olá, <b className="text-white">{nome.split(' ')[0]}</b> · {periodo}</div>
          <div className="mt-3 text-xs uppercase tracking-wider text-cg-100">Sua comissão (com DSR)</div>
          <div className="text-4xl sm:text-5xl font-bold mt-1"><Contador valor={total} formato={v => brl(v)} /></div>
          <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
            {chips.filter(([, v]) => v > 0).map(([k, v]) => <span key={k} className="rounded-full bg-white/10 px-2.5 py-1">{k} <b className="tabular-nums">{brl(v, 0)}</b></span>)}
          </div>
          <div className="mt-3 text-[11px] text-cg-100 flex items-center gap-1.5"><Bot size={13} className="shrink-0" />{nota}</div>
        </div>
        {anel && (
          <div className="flex items-center gap-3 bg-white/10 rounded-2xl p-3 text-white">
            <Anel pct={Math.min(anel.pct, 1)} tam={112} espessura={10}>
              <div className="text-xl font-bold tabular-nums">{pct(anel.pct, 0)}</div>
              <div className="text-[10px] text-cg-100">{anel.rotulo}</div>
            </Anel>
            <div className="text-xs space-y-1 pr-1">{anel.linhas.map((l, i) => <div key={i}>{l}</div>)}</div>
          </div>
        )}
      </div>
    </div>
  );
}
