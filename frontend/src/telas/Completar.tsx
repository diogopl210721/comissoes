import { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardEdit, Trash2, UserPlus, Users, Target, CalendarDays, Gavel } from 'lucide-react';
import { Btn, Card, PageHeader, Tabela, th, td, tdNum, Tag, Campo, inputCls, num, pct } from '../ui/ui';
import { useApp } from '../store';
import { clientesSemRep2, equipeRevendaBase, mesSeguinte, mesesRevenda, repsSemEquipe, dsrComManual, type FuncaoRev } from '../engine/revenda';

// O administrador completa aqui o que a fonte (TOTVS, tabelas) não trouxe.
// Regra: o dado da fonte sempre vale; o que é preenchido aqui só entra onde ele falta.
// Cada preenchimento é um evento (quem, quando) e aparece na Auditoria.

const FUNCOES: { v: FuncaoRev; t: string }[] = [{ v: 'consultor', t: 'Consultor de expansão' }, { v: 'interno', t: 'Vendedor interno' }, { v: 'supervisor', t: 'Supervisor' }];
const nomeComp = (c: string) => `${c.slice(5)}/${c.slice(0, 4)}`;
const numBR = (v: string) => { const t = v.trim(); if (!t) return NaN; return Number(t.replace(/\./g, '').replace(',', '.')); };

function Secao({ icone, titulo, sub, pendentes, children }: { icone: React.ReactNode; titulo: string; sub: string; pendentes?: number; children: React.ReactNode }) {
  return (
    <Card className="mb-4">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div className="flex items-start gap-2 min-w-0">
          <span className="text-crm-700 mt-0.5 shrink-0">{icone}</span>
          <div className="min-w-0"><div className="font-semibold text-slate-900">{titulo}</div><div className="text-xs text-slate-500">{sub}</div></div>
        </div>
        {pendentes != null && (pendentes ? <Tag cor="amber">{pendentes} a completar</Tag> : <Tag cor="green">Completo</Tag>)}
      </div>
      {children}
    </Card>
  );
}

function Autor({ autor, data }: { autor?: string | null; data?: string }) {
  const { st } = useApp();
  const nome = st.ds.profissionais.find(p => p.id === autor)?.nome ?? autor ?? '';
  return <span className="text-[11px] text-slate-500">{nome}{data ? ` · ${new Date(data).toLocaleString('pt-BR')}` : ''}</span>;
}

export default function Completar() {
  const { st, completar, comps, toast } = useApp();
  const ds = st.ds;
  const man = ds.manual ?? {};
  const avisar = (t: string) => { try { toast?.(t); } catch { /* */ } };

  const mesesRev = useMemo(() => mesesRevenda(ds).map(m => m.competencia), [ds]);
  const meses = useMemo(() => [...new Set([...mesesRev, ...comps])].sort().reverse(), [mesesRev, comps]);
  const [mesSel, setMes] = useState(meses[0] ?? '');
  const mes = meses.includes(mesSel) ? mesSel : meses[0] ?? '';
  const basesComVenda = mesesRevenda(ds).find(m => m.competencia === mes)?.bases ?? [];
  const bases = useMemo(() => [...ds.bases].sort((a, b) => Number(basesComVenda.includes(b.id)) - Number(basesComVenda.includes(a.id)) || a.nome.localeCompare(b.nome)), [ds.bases, basesComVenda]);
  const [baseSel, setBase] = useState(basesComVenda[0] ?? bases[0]?.id ?? '');
  const base = bases.some(b => b.id === baseSel) ? baseSel : bases[0]?.id ?? '';
  const b = ds.bases.find(x => x.id === base);

  const equipe = useMemo(() => equipeRevendaBase(ds, base), [ds, base]);
  const consultores = equipe.filter(e => e.funcao === 'consultor' && e.ativo !== false);
  const semRep2 = useMemo(() => clientesSemRep2(ds, mes, base), [ds, mes, base]);
  const semEquipe = useMemo(() => repsSemEquipe(ds, mes, base), [ds, mes, base]);
  const carteiraManual = Object.entries(man.carteira ?? {}).filter(([k]) => k.startsWith(`${base}|`));
  const equipeManual = Object.entries(man.equipeRev ?? {}).filter(([, v]) => v.codEstabel === base);
  const nomeCliente = (cod: string) => ds.contas?.find(c => c.codTotvs === cod)?.nome ?? `Cliente ${cod}`;
  const nomeRep = (cod: string) => equipe.find(e => e.codRep === cod)?.nome ?? ds.representantes?.find(r => r.cod === cod)?.nome ?? cod;

  // ---- 1. carteira
  const [escolha, setEscolha] = useState<Record<string, string>>({});
  const salvarCarteira = (codCliente: string) => {
    const c = escolha[codCliente]; if (!c) return;
    completar('carteira', `${base}|${codCliente}`, { codRep2: c });
    avisar(`Cliente ${codCliente} → ${nomeRep(c)}`);
  };

  // ---- 2. equipe da Revenda
  const [np, setNp] = useState({ codRep: '', nome: '', funcao: 'consultor' as FuncaoRev, matricula: '' });
  const salvarPessoa = () => {
    if (!np.codRep.trim() || !np.nome.trim()) return;
    completar('equipeRev', `${base}|${np.codRep.trim()}`, { codEstabel: base, codRep: np.codRep.trim(), nome: np.nome.trim(), funcao: np.funcao, matricula: np.matricula.trim() || null });
    setNp({ codRep: '', nome: '', funcao: 'consultor', matricula: '' });
  };

  // ---- 3. metas e margem
  const metaReal = (ds.revendaMetas ?? []).find(x => x.competencia === mes && x.codEstabel === base);
  const metaMan = man.metasRev?.[`${mes}|${base}`];
  const [mt, setMt] = useState<Record<string, string>>({});
  const campoMeta = (k: string, rot: string, dica?: string) => (
    <Campo rotulo={rot} dica={dica}><input className={inputCls} inputMode="decimal" value={mt[k] ?? (metaMan ? String((metaMan as any)[k] ?? '') : '')} onChange={e => setMt(m => ({ ...m, [k]: e.target.value }))} /></Campo>
  );
  const salvarMetas = () => {
    const v = (k: string) => { const raw = mt[k] ?? (metaMan ? String((metaMan as any)[k] ?? '') : ''); const x = numBR(raw); return Number.isFinite(x) ? x : null; };
    if (v('metaP13') == null || v('lbOrcadoP13') == null || v('lbOrcadoInd') == null) { avisar('Preencha pelo menos meta P13 e os lucros brutos orçados'); return; }
    completar('metasRev', `${mes}|${base}`, { competencia: mes, codEstabel: base, metaP13: v('metaP13'), metaP20: v('metaP20') ?? 0, metaP45: v('metaP45') ?? 0, metaIndKg: v('metaIndKg'), lbOrcadoP13: v('lbOrcadoP13'), lbOrcadoInd: v('lbOrcadoInd'), margemRealP13: v('margemRealP13'), margemRealInd: v('margemRealInd') });
    setMt({});
  };

  // ---- 4. DSR
  const pag = mes ? mesSeguinte(mes) : '';
  const locPadrao = b ? `${b.nome}-${b.uf}` : '';
  const [loc, setLoc] = useState('');
  const localidade = loc || locPadrao;
  const dsrTabela = Object.entries(ds.dsrLocalidade ?? {}).find(([k]) => k.toLowerCase() === localidade.toLowerCase())?.[1]?.[pag];
  const dsrEfetivo = Object.entries(dsrComManual(ds)).find(([k]) => k.toLowerCase() === localidade.toLowerCase())?.[1]?.[pag];
  const [dsrTxt, setDsrTxt] = useState('');
  const dsrManuais = Object.entries(man.dsr ?? {}).flatMap(([l, m]) => Object.entries(m).map(([c, v]) => ({ l, c, v })));

  // ---- 5. Licitações
  const [nl, setNl] = useState({ matricula: '', nome: '', papel: 'analista' as 'analista' | 'assistente' | 'supervisora', localidade: '' });
  const licReal = new Set((ds.licitacaoEquipe ?? []).map(p => p.matricula));
  const licManual = Object.entries(man.equipeLic ?? {});

  return (
    <div>
      <PageHeader titulo="Dados a completar" sub="O que a fonte ainda não traz, o administrador completa aqui. O dado do TOTVS ou da tabela sempre vale; o que for preenchido aqui só entra onde ele falta, e fica registrado quem preencheu e quando." />

      <div className="flex flex-wrap items-end gap-3 mb-4">
        <Campo rotulo="Mês"><select className={inputCls + ' min-w-[9rem]'} value={mes} onChange={e => setMes(e.target.value)}>{meses.map(m => <option key={m} value={m}>{nomeComp(m)}{mesesRev.includes(m) ? ' · com vendas' : ''}</option>)}</select></Campo>
        <Campo rotulo="Base"><select className={inputCls + ' min-w-[12rem]'} value={base} onChange={e => setBase(e.target.value)}>{bases.map(x => <option key={x.id} value={x.id}>{x.nome}{basesComVenda.includes(x.id) ? ' · com vendas' : ''}</option>)}</select></Campo>
      </div>

      <Secao icone={<Users size={18} />} titulo="Revenda · clientes sem Representante 2" sub="O Representante 2 diz de qual consultor é o cliente. Sem ele, o volume conta para a base mas não vai para nenhum consultor." pendentes={semRep2.length}>
        {semRep2.length ? (
          consultores.length ? (
            <Tabela>
              <thead><tr><th className={th}>Cliente</th><th className={th + ' text-right'}>Volume no mês</th><th className={th}>Consultor</th><th className={th}></th></tr></thead>
              <tbody>{semRep2.map(c => (
                <tr key={c.codCliente}>
                  <td className={td}>{nomeCliente(c.codCliente)}<div className="text-[11px] text-slate-500">código {c.codCliente} · Rep. 1 {nomeRep(c.codRep1)}</div></td>
                  <td className={tdNum}>{num(c.quantidade)} un</td>
                  <td className={td}><select className={inputCls + ' min-w-[11rem]'} value={escolha[c.codCliente] ?? ''} onChange={e => setEscolha(s => ({ ...s, [c.codCliente]: e.target.value }))}><option value="">Escolher…</option>{consultores.map(k => <option key={k.codRep} value={k.codRep}>{k.nome}</option>)}</select></td>
                  <td className={td}><Btn tam="sm" disabled={!escolha[c.codCliente]} onClick={() => salvarCarteira(c.codCliente)}>Salvar</Btn></td>
                </tr>))}</tbody>
            </Tabela>
          ) : <div className="text-sm text-amber-800">Há {semRep2.length} cliente(s) sem consultor, mas esta base ainda não tem consultor de expansão na equipe. Cadastre a equipe abaixo primeiro.</div>
        ) : <div className="text-sm text-slate-500 flex items-center gap-2"><CheckCircle2 size={16} className="text-emerald-600" />{basesComVenda.includes(base) ? 'Todos os clientes deste mês têm consultor.' : 'Sem vendas da Revenda carregadas para esta base neste mês.'}</div>}
        {carteiraManual.length > 0 && (
          <div className="mt-4">
            <div className="text-xs font-semibold text-slate-600 mb-1">Já completados nesta base ({carteiraManual.length})</div>
            <ul className="space-y-1">{carteiraManual.map(([k, v]) => (
              <li key={k} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="min-w-0">{nomeCliente(k.split('|')[1])} → <b>{nomeRep(v.codRep2)}</b></span><Autor autor={v.autor} data={v.data} />
                <button className="text-xs text-red-600 inline-flex items-center gap-1" onClick={() => completar('carteira', k, null)}><Trash2 size={12} />remover</button>
              </li>))}</ul>
          </div>
        )}
      </Secao>

      <Secao icone={<UserPlus size={18} />} titulo="Revenda · equipe da base" sub="Quem é supervisor, vendedor interno e consultor. O cargo do Datasul não separa interno de consultor." pendentes={semEquipe.length}>
        {semEquipe.length > 0 && (
          <div className="mb-3 text-sm text-amber-900">Representantes nas vendas deste mês que não estão na equipe: {semEquipe.map(r => (
            <button key={r.codRep} className="ml-1 underline decoration-dotted" onClick={() => setNp(n => ({ ...n, codRep: r.codRep, nome: ds.representantes?.find(x => x.cod === r.codRep)?.nome ?? '' }))}>{nomeRep(r.codRep)} ({num(r.quantidade)} un)</button>
          ))}. Toque no nome para preencher.</div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <Campo rotulo="Código do representante"><input className={inputCls} value={np.codRep} onChange={e => setNp({ ...np, codRep: e.target.value })} /></Campo>
          <Campo rotulo="Nome"><input className={inputCls} value={np.nome} onChange={e => setNp({ ...np, nome: e.target.value })} /></Campo>
          <Campo rotulo="Função"><select className={inputCls} value={np.funcao} onChange={e => setNp({ ...np, funcao: e.target.value as FuncaoRev })}>{FUNCOES.map(f => <option key={f.v} value={f.v}>{f.t}</option>)}</select></Campo>
          <Campo rotulo="Matrícula (opcional)"><input className={inputCls} value={np.matricula} onChange={e => setNp({ ...np, matricula: e.target.value })} /></Campo>
          <Btn onClick={salvarPessoa} disabled={!np.codRep.trim() || !np.nome.trim()}>Adicionar</Btn>
        </div>
        {equipe.length > 0 && (
          <div className="mt-4">
            <Tabela>
              <thead><tr><th className={th}>Pessoa</th><th className={th}>Função</th><th className={th}>Origem</th><th className={th}></th></tr></thead>
              <tbody>{equipe.map(e => (
                <tr key={e.codRep}>
                  <td className={td}>{e.nome}<div className="text-[11px] text-slate-500">rep. {e.codRep}{e.matricula ? ` · matrícula ${e.matricula}` : ''}</div></td>
                  <td className={td}>{FUNCOES.find(f => f.v === e.funcao)?.t ?? e.funcao}</td>
                  <td className={td}>{e.manual ? <Tag cor="amber">preenchido pelo ADM</Tag> : <Tag cor="green">tabela</Tag>}</td>
                  <td className={td}>{e.manual && <button className="text-xs text-red-600 inline-flex items-center gap-1" onClick={() => completar('equipeRev', `${base}|${e.codRep}`, null)}><Trash2 size={12} />remover</button>}</td>
                </tr>))}</tbody>
            </Tabela>
            {equipeManual.length > 0 && <div className="mt-2 text-[11px] text-slate-500">Quando a pessoa entrar na tabela revenda_equipe, vale o que vier da tabela.</div>}
          </div>
        )}
      </Secao>

      <Secao icone={<Target size={18} />} titulo={`Revenda · metas da matriz e margem da Controladoria · ${nomeComp(mes)}`} sub="Metas chegam no início do mês; a margem realizada, até o dia 10." pendentes={metaReal ? 0 : metaMan ? (metaMan.margemRealP13 == null ? 1 : 0) : 1}>
        {metaReal ? (
          <div className="text-sm text-slate-600 flex items-center gap-2"><CheckCircle2 size={16} className="text-emerald-600" />Veio da tabela revenda_metas: meta P13 {num(metaReal.metaP13)} un{metaReal.margemRealP13 != null ? `, margem P13 ${metaReal.margemRealP13}` : ', margem ainda não informada'}.</div>
        ) : (
          <>
            {metaMan && <div className="mb-2"><Tag cor="amber">preenchido pelo ADM</Tag> <Autor autor={metaMan.autor} data={metaMan.data} /></div>}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {campoMeta('metaP13', 'Meta P13 (un)')}{campoMeta('metaP20', 'Meta P20 (un)')}{campoMeta('metaP45', 'Meta P45 (un)')}{campoMeta('metaIndKg', 'Meta Industrial (kg)', 'vazio = P20×20 + P45×45')}
              {campoMeta('lbOrcadoP13', 'Lucro bruto orçado P13 (R$)')}{campoMeta('lbOrcadoInd', 'Lucro bruto orçado Industrial (R$)')}{campoMeta('margemRealP13', 'Margem realizada P13 (R$/kg)', 'Controladoria, até o dia 10')}{campoMeta('margemRealInd', 'Margem realizada Industrial (R$/kg)')}
            </div>
            <div className="mt-3 flex gap-2"><Btn onClick={salvarMetas}>Salvar metas</Btn>{metaMan && <Btn variante="fantasma" onClick={() => completar('metasRev', `${mes}|${base}`, null)}>Remover</Btn>}</div>
          </>
        )}
      </Secao>

      <Secao icone={<CalendarDays size={18} />} titulo={`DSR da localidade · pagamento em ${pag ? nomeComp(pag) : '—'}`} sub="O DSR é o da localidade no mês do pagamento (competência + 1). Vale para Revenda e Licitações." pendentes={dsrEfetivo != null ? 0 : 1}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <Campo rotulo="Localidade" dica="Como está no Quadro RH (ex.: Canoas-RS)"><input className={inputCls} value={localidade} onChange={e => setLoc(e.target.value)} /></Campo>
          <Campo rotulo="DSR (%)" dica={dsrTabela != null ? `Tabela da Folha: ${pct(dsrTabela, 2)} (vale a tabela)` : dsrEfetivo != null ? `Atual: ${pct(dsrEfetivo, 2)} (preenchido)` : 'Ainda sem DSR para este mês'}>
            <input className={inputCls} inputMode="decimal" placeholder="ex.: 30,43" value={dsrTxt} onChange={e => setDsrTxt(e.target.value)} disabled={dsrTabela != null} />
          </Campo>
          <Btn disabled={dsrTabela != null || !Number.isFinite(numBR(dsrTxt)) || !localidade} onClick={() => { completar('dsr', `${localidade}|${pag}`, numBR(dsrTxt) / 100); setDsrTxt(''); }}>Salvar DSR</Btn>
        </div>
        {dsrManuais.length > 0 && (
          <ul className="mt-3 space-y-1">{dsrManuais.map(x => (
            <li key={x.l + x.c} className="flex flex-wrap items-center gap-x-3 text-sm"><span>{x.l} · {nomeComp(x.c)}: <b>{pct(x.v, 2)}</b></span>
              <button className="text-xs text-red-600 inline-flex items-center gap-1" onClick={() => completar('dsr', `${x.l}|${x.c}`, null)}><Trash2 size={12} />remover</button></li>))}</ul>
        )}
      </Secao>

      <Secao icone={<Gavel size={18} />} titulo="Licitações · quem recebe" sub="Analista, assistente e supervisora. A pessoa passa a ver a própria comissão de Licitações quando a matrícula bate com o cadastro dela." pendentes={(ds.licitacaoEquipe?.length ?? 0) + licManual.length ? 0 : 1}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <Campo rotulo="Matrícula"><input className={inputCls} value={nl.matricula} onChange={e => setNl({ ...nl, matricula: e.target.value })} /></Campo>
          <Campo rotulo="Nome"><input className={inputCls} value={nl.nome} onChange={e => setNl({ ...nl, nome: e.target.value })} /></Campo>
          <Campo rotulo="Papel"><select className={inputCls} value={nl.papel} onChange={e => setNl({ ...nl, papel: e.target.value as typeof nl.papel })}><option value="analista">Analista</option><option value="assistente">Assistente</option><option value="supervisora">Supervisora</option></select></Campo>
          <Campo rotulo="Localidade (DSR)"><input className={inputCls} value={nl.localidade} placeholder="ex.: Barueri-SP" onChange={e => setNl({ ...nl, localidade: e.target.value })} /></Campo>
          <Btn disabled={!nl.matricula.trim() || !nl.nome.trim() || licReal.has(nl.matricula.trim())} onClick={() => { completar('equipeLic', nl.matricula.trim(), { matricula: nl.matricula.trim(), nome: nl.nome.trim(), papel: nl.papel, localidade: nl.localidade.trim() || null }); setNl({ matricula: '', nome: '', papel: 'analista', localidade: '' }); }}>Adicionar</Btn>
        </div>
        {(ds.licitacaoEquipe?.length || licManual.length) ? (
          <ul className="mt-3 space-y-1 text-sm">
            {(ds.licitacaoEquipe ?? []).map(p => <li key={p.matricula} className="flex flex-wrap items-center gap-x-3">{p.nome} · {p.papel} · matrícula {p.matricula} <Tag cor="green">tabela</Tag></li>)}
            {licManual.filter(([m]) => !licReal.has(m)).map(([m, p]) => (
              <li key={m} className="flex flex-wrap items-center gap-x-3">{p.nome} · {p.papel} · matrícula {m} <Tag cor="amber">preenchido pelo ADM</Tag><Autor autor={p.autor} data={p.data} />
                <button className="text-xs text-red-600 inline-flex items-center gap-1" onClick={() => completar('equipeLic', m, null)}><Trash2 size={12} />remover</button></li>))}
          </ul>
        ) : null}
      </Secao>

      <div className="text-xs text-slate-500 flex items-center gap-2"><ClipboardEdit size={14} />Tudo o que é preenchido aqui aparece em Administração → Auditoria.</div>
    </div>
  );
}
