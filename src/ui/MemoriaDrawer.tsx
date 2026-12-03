import { Cloud, Database, Cpu, Calculator, History } from 'lucide-react';
import { useApp } from '../store';
import { Drawer, brl, ClassBadge, Tag, cx } from './ui';
import { nomeProf, nomeEquipe } from '../derivados';
import { nomeComp } from '../engine/calendario';

export default function MemoriaDrawer() {
  const { memoria: l, abrirMemoria, st, versaoDe } = useApp();
  if (!l) return null;
  const v = st.versoes.find(x => x.id === l.regraVersao) ?? versaoDe(l.comp);
  const icone = (s: string) => s === 'Salesforce' ? <Cloud size={15} /> : s === 'TOTVS' ? <Database size={15} /> : <Cpu size={15} />;
  return (
    <Drawer aberto onClose={() => abrirMemoria(null)} titulo={<span className="flex items-center gap-2"><Calculator size={18} className="text-cg" />Memória de cálculo</span>}
      sub={`${l.categoria} · ${nomeProf(st.ds, l.profId)} · ${nomeComp(l.comp, true)}`}>
      <div className="flex items-end justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <div className="text-xs text-slate-500">Valor do lançamento</div>
          <div className={cx('text-3xl font-semibold tabular-nums', l.classificacao === 'bloqueado' ? 'text-slate-400 line-through' : 'text-slate-900')}>{brl(l.valor)}</div>
        </div>
        <div className="flex flex-col items-end gap-1"><ClassBadge c={l.classificacao} />{l.situacao && <Tag cor="blue">{l.situacao}</Tag>}{l.parcela !== '1/1' && l.parcela !== '-' && <Tag>Parcela {l.parcela}</Tag>}</div>
      </div>

      {l.motivos.length > 0 && (
        <div className={cx('mt-4 rounded-lg p-3 text-sm', l.classificacao === 'bloqueado' ? 'bg-red-50 text-red-800' : l.classificacao === 'atencao' ? 'bg-amber-50 text-amber-800' : 'bg-slate-50 text-slate-700')}>
          {l.motivos.map((m, i) => <div key={i}>• {m}</div>)}
        </div>
      )}

      <div className="mt-5">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Regra aplicada</div>
        <div className="rounded-lg bg-cg-50 text-cg-800 px-3 py-2 text-sm font-medium">{l.memoria.formula}</div>
      </div>
      <div className="mt-5">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">A conta, passo a passo</div>
        <ol className="space-y-2">
          {l.memoria.passos.map((p, i) => (
            <li key={i} className="flex gap-3 text-sm"><span className="shrink-0 w-6 h-6 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold flex items-center justify-center">{i + 1}</span><span className="pt-0.5 text-slate-800">{p}</span></li>
          ))}
        </ol>
      </div>
      <div className="mt-6">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Origem do valor</div>
        <div className="space-y-2">
          {l.memoria.origem.map((o, i) => (
            <div key={i} className="flex gap-3 rounded-lg border border-slate-200 p-3">
              <span className={cx('shrink-0 w-8 h-8 rounded-lg flex items-center justify-center', o.sistema === 'Salesforce' ? 'bg-sky-50 text-sky-700' : o.sistema === 'TOTVS' ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-600')}>{icone(o.sistema)}</span>
              <div className="min-w-0 text-sm">
                <div className="font-medium text-slate-800">{o.sistema}{o.sistema !== 'Plataforma' && ' (simulado)'} · {o.tipo} <span className="text-slate-500 font-normal">nº {o.id}</span></div>
                <div className="text-slate-600 break-words">{o.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-6 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
        <div className="flex items-center gap-1.5 font-semibold text-slate-700"><History size={14} />Rastreabilidade</div>
        <div>Equipe: {nomeEquipe(st.ds, l.equipeId)}</div>
        <div>Chave anti-duplicidade: <span className="font-mono break-all">{l.chave}</span></div>
        <div>Regras versão {v.id}, vigente desde {v.vigenciaInicio.split('-').reverse().join('/')} ({v.motivo})</div>
        <div>Identificador do lançamento: <span className="font-mono break-all">{l.id}</span></div>
      </div>
    </Drawer>
  );
}
