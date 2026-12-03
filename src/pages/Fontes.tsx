import { useMemo, useState } from 'react';
import { Cloud, Database, RefreshCw, Plus, CheckCircle2, FileSignature, Search, Zap, AlertTriangle, ServerCog } from 'lucide-react';
import { useApp } from '../store';
import { Card, PageHeader, brl, num, Tabela, th, td, tdNum, Btn, Modal, Campo, inputCls, inputBase, Tag, dataBR, dataHoraBR, Segmentado, cx, Kpi } from '../ui/ui';
import { nomeComp } from '../engine/calendario';
import { nomeBase, nomeProf } from '../derivados';
import type { Segmento, TipoOcorrencia } from '../engine/types';

export function Integracoes() {
  const { st, sincronizar, sync, pendentesSync, setAutoSync, periodo, comp, escopo, user, reiniciar, ir } = useApp();
  const ds = st.ds;
  const ultSF = st.cargas.find(c => c.fonte === 'Salesforce');
  const ultTV = st.cargas.find(c => c.fonte === 'TOTVS');
  const soma = (f: 'Salesforce' | 'TOTVS', k: 'importados' | 'erros' | 'duplicados' | 'divergencias') => st.cargas.filter(c => c.fonte === f).reduce((s, c) => s + c[k], 0);
  const lancs = periodo[comp].lancamentos.filter(l => escopo.tudo || escopo.equipeIds.has(l.equipeId));
  const diverg = lancs.filter(l => l.motivos.some(m => m.includes('Divergência') || m.includes('representante da OS') || m.includes('inativo')));
  const dup = lancs.filter(l => l.motivos.some(m => m.includes('duplic') || m.includes('Já pago') || m.includes('já gerou')));
  const erros = lancs.filter(l => l.classificacao === 'bloqueado' && !dup.includes(l));
  const Fonte = ({ nome, icone, cor, ult, cont, fonte }: { nome: string; icone: React.ReactNode; cor: string; ult?: typeof ultSF; cont: [string, number][]; fonte: 'Salesforce' | 'TOTVS' }) => (
    <Card className={user?.cargo === 'admin' ? 'cursor-pointer hover:shadow-lg transition' : ''}><div onClick={() => user?.cargo === 'admin' && ir(fonte === 'Salesforce' ? 'sim-salesforce' : 'sim-totvs')}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3"><span className={cx('w-11 h-11 rounded-xl flex items-center justify-center', cor)}>{icone}</span><div><div className="font-semibold text-slate-900">{nome}</div><div className="text-xs text-slate-500">Somente leitura · sem alterar o sistema de origem</div></div></div>
        <div className="flex flex-col items-end gap-1"><Tag cor="amber">SIMULAÇÃO</Tag><span className="flex items-center gap-1.5 text-xs text-emerald-700"><span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />Conectado (simulado)</span></div>
      </div>
      <div className="text-xs text-slate-500 mt-3">Última sincronização: <b className="text-slate-700">{dataHoraBR(ult?.fim)}</b> · {ult?.detalhe}</div>
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mt-4">
        {cont.map(([k, v]) => <div key={k} className="rounded-lg bg-slate-50 px-2.5 py-2"><div className="text-[11px] text-slate-500 truncate">{k}</div><div className="font-semibold tabular-nums">{num(v)}</div></div>)}
      </div>
      <div className="grid grid-cols-3 gap-2 mt-2 text-xs">
        <div className="rounded-lg border border-slate-200 px-2.5 py-2"><div className="text-slate-500">Importados (cargas)</div><div className="font-semibold">{num(soma(fonte, 'importados'))}</div></div>
        <div className="rounded-lg border border-slate-200 px-2.5 py-2"><div className="text-slate-500">Com erro</div><div className="font-semibold">{num(soma(fonte, 'erros'))}</div></div>
        <div className="rounded-lg border border-slate-200 px-2.5 py-2"><div className="text-slate-500">Duplicados</div><div className="font-semibold">{num(soma(fonte, 'duplicados'))}</div></div>
      </div>
      {user?.cargo === 'admin' && <div className="text-xs text-cg font-medium mt-3">Abrir o {nome} simulado →</div>}
    </div></Card>
  );
  return (
    <div>
      <PageHeader titulo="Integrações" sub="Conexões com Salesforce e TOTVS Datasul · ambiente de SIMULAÇÃO, sem conexão com os servidores da Consigaz"
        acoes={user?.cargo === 'admin' ? <><Btn variante="secundario" onClick={() => { if (confirm('Reiniciar a demonstração? Todos os registros criados no simulador serão apagados e os dados fictícios voltam ao estado inicial.')) reiniciar(); }}>Reiniciar demonstração</Btn><Btn onClick={() => sincronizar('manual')} disabled={sync.rodando}><RefreshCw size={15} className={sync.rodando ? 'animate-spin' : ''} />{sync.rodando ? 'Sincronizando…' : 'Sincronizar agora'}</Btn></> : undefined} />
      {pendentesSync > 0 && user?.cargo === 'admin' && <div className="rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm px-4 py-3 mb-4 flex items-center justify-between gap-3"><span><b>{pendentesSync} registro(s) novo(s)</b> nos sistemas de origem aguardando sincronização.</span><Btn tam="sm" onClick={() => sincronizar('manual')}>Sincronizar</Btn></div>}
      <div className="grid xl:grid-cols-2 gap-4">
        <Fonte nome="Salesforce" fonte="Salesforce" icone={<Cloud size={22} />} cor="bg-sky-50 text-sky-600" ult={ultSF}
          cont={[['Clientes', ds.contas.length], ['Contratos', ds.captacoes.filter(c => c.assinado).length], ['Oportunidades', ds.oportunidades.length], ['Ocorrências', ds.ocorrencias.length], ['Captações', ds.captacoes.length]]} />
        <Fonte nome="TOTVS Datasul" fonte="TOTVS" icone={<Database size={22} />} cor="bg-teal-50 text-teal-600" ult={ultTV}
          cont={[['Ordens de serviço', ds.os.length], ['OS concluídas', ds.os.filter(o => o.dtConclusao).length], ['Representantes', ds.representantes.length], ['Clientes', ds.contas.filter(c => c.codTotvs).length], ['OS abertas', ds.os.filter(o => !o.dtConclusao).length]]} />
      </div>
      <div className="grid lg:grid-cols-3 gap-4 mt-4">
        <Kpi rotulo={`Divergências Salesforce × TOTVS (${nomeComp(comp)})`} valor={diverg.length} destaque="alerta" icone={<AlertTriangle size={15} />} sub="Quantidade, vendedor ou representante diferentes · ver" onClick={() => ir('excecoes?cls=atencao')} />
        <Kpi rotulo="Duplicidades barradas" valor={dup.length} destaque="erro" icone={<AlertTriangle size={15} />} sub="Pela chave de origem do livro de comissões · ver" onClick={() => ir('excecoes?cls=bloqueado')} />
        <Kpi rotulo="Registros com erro" valor={erros.length} destaque="erro" icone={<AlertTriangle size={15} />} sub="Sem matrícula, sem NF, OS sem conclusão · ver" onClick={() => ir('excecoes?cls=bloqueado')} />
      </div>
      <div className="grid lg:grid-cols-3 gap-4 mt-4">
        <Card className="lg:col-span-2" pad={false}>
          <div className="px-4 py-3 border-b border-slate-100 font-semibold">Histórico de sincronização</div>
          <Tabela><thead><tr><th className={th}>Fonte</th><th className={th}>Início</th><th className={th}>Situação</th><th className={th + ' text-right'}>Lidos</th><th className={th + ' text-right'}>Importados</th><th className={th + ' text-right'}>Erros</th><th className={th + ' text-right'}>Duplic.</th><th className={th}>Origem</th></tr></thead>
            <tbody>{st.cargas.slice(0, 16).map(c => <tr key={c.id}><td className={td}>{c.fonte}</td><td className={td + ' tabular-nums'}>{dataHoraBR(c.inicio)}</td><td className={td}><Tag cor={c.status === 'Concluída' ? 'green' : 'amber'}>{c.status}</Tag></td><td className={tdNum}>{c.lidos}</td><td className={tdNum}>{c.importados}</td><td className={tdNum}>{c.erros}</td><td className={tdNum}>{c.duplicados}</td><td className={td + ' text-xs text-slate-500'}>{c.detalhe}</td></tr>)}</tbody></Tabela>
        </Card>
        <div className="space-y-4">
          {user?.cargo === 'admin' && <Card>
            <div className="flex items-center justify-between gap-3"><div><div className="font-semibold flex items-center gap-2"><Zap size={16} className="text-amber-500" />Tempo real</div><div className="text-xs text-slate-500 mt-1">Sincroniza automaticamente a cada registro feito nos simuladores.</div></div>
              <button onClick={() => setAutoSync(!st.autoSync)} className={cx('w-11 h-6 shrink-0 rounded-full relative transition', st.autoSync ? 'bg-emerald-500' : 'bg-slate-300')}><span className={cx('absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition', st.autoSync ? 'left-[22px]' : 'left-0.5')} /></button></div>
          </Card>}
          <Card>
            <div className="font-semibold flex items-center gap-2"><ServerCog size={16} className="text-cg" />Integração real (próxima fase)</div>
            <ul className="text-xs text-slate-600 mt-2 space-y-1.5 list-disc pl-4">
              <li>Salesforce: API REST/Bulk com usuário de integração somente leitura.</li>
              <li>TOTVS Datasul: conector dentro da rede da Consigaz (API, views ou consultas autorizadas pela TI) para ESOS0301, ESOS0306 e ESCD0114.</li>
              <li>Cada carga gravada com data, hora e hash; recálculo reproduzível.</li>
              <li>Só os conectores mudam: motor, banco e telas são os mesmos desta demonstração.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

const TIPOS_OC: { v: TipoOcorrencia; t: string; mod: 'COM' | 'PV' }[] = [
  { v: 'transferencia', t: 'Transferência ao Pós-Vendas', mod: 'COM' }, { v: 'consumo_extra', t: 'Consumo extra', mod: 'PV' }, { v: 'reativacao', t: 'Reativação', mod: 'PV' },
  { v: 'indicacao', t: 'Indicação', mod: 'PV' }, { v: 'fid_contasim', t: 'Fidelização Conta Sim', mod: 'PV' }, { v: 'fid_pitstop', t: 'Fidelização Pit Stop', mod: 'PV' },
  { v: 'fid_granel', t: 'Fidelização Cilindro/Granel', mod: 'PV' }, { v: 'comodato', t: 'Retirada de comodato', mod: 'PV' },
];

function useResponsaveis() {
  const { st, user, escopo } = useApp();
  return st.ds.profissionais.filter(p => p.cargo === 'consultor' && !p.desligado && (user?.cargo === 'consultor' ? p.id === user.id : escopo.tudo || escopo.profIds.has(p.id)));
}

export function SimSalesforce() {
  const { st, user, escopo, criarConta, criarCaptacao, assinarContrato, criarOportunidade, criarOcorrencia, criarOS } = useApp();
  const ds = st.ds;
  const [aba, setAba] = useState<'captacoes' | 'oportunidades' | 'ocorrencias' | 'contas'>('captacoes');
  const [q, setQ] = useState('');
  const [form, setForm] = useState<null | 'captacao' | 'oportunidade' | 'ocorrencia'>(null);
  const resp = useResponsaveis();
  const visivel = (sf: string) => { const p = ds.profissionais.find(x => x.codSF === sf); return escopo.tudo || (p && escopo.profIds.has(p.id)); };
  const filtroQ = (sf: string, extra = '') => { if (!q) return true; const p = ds.profissionais.find(x => x.codSF === sf); const t = q.toLowerCase(); return (p?.nome.toLowerCase().includes(t) || p?.matricula?.includes(t) || extra.toLowerCase().includes(t)) ?? false; };
  const conta = (id: string) => ds.contas.find(c => c.id === id);

  // formulário
  const [f, setF] = useState<any>({});
  const abrir = (t: typeof form) => {
    const r0 = resp[0];
    setF({ resp: r0?.id, novaConta: true, nome: '', segmento: 'Empresa', endereco: 'Rua das Acácias, 120', cep: '', recipiente: 'B2000', qtd: 1, consumo: 1600, meses: 60, assinado: true, comNF: true, nova: true, contaId: '', valor: 4800, desconto: 0, parcelas: 1, descricao: 'Serviço – Central e rede', tipo: r0?.modulo === 'PV' ? 'consumo_extra' : 'transferencia', baseKg: 1500, precoKg: 8.5, valorComodato: 3000, concluir: true, criarOSServico: true, abrirOS: true });
    setForm(t);
  };
  const salvar = () => {
    const p = ds.profissionais.find(x => x.id === f.resp)!;
    const cep = f.cep || ({ bar: '06454-100', ara: '83702-300', pob: '88210-000', can: '92410-500' } as any)[p.baseId!];
    const c = f.novaConta || !f.contaId ? criarConta({ nome: f.nome || 'Cliente Demonstração Ltda', documento: '00.000.000/0001-00', segmento: f.segmento as Segmento, cidade: nomeBase(ds, p.baseId), baseId: p.baseId!, endereco: f.endereco, cep, tipoRegistro: f.segmento === 'Condomínio' ? 'Coletivo' : undefined }) : conta(f.contaId)!;
    if (form === 'captacao') {
      criarCaptacao({ contaId: c.id, vendedorSF: p.codSF!, recipiente: f.recipiente, qtd: Number(f.qtd), consumo: Number(f.consumo), contratoMeses: Number(f.meses), assinado: f.assinado, dataAssinatura: null, novaCaptacao: f.nova, comNF: f.comNF });
      if (f.abrirOS) criarOS({ codCliente: c.codTotvs!, motivo: 46, item: `Tanque ${f.recipiente} – Entrega de Ativos`, recipiente: f.recipiente, qt: Number(f.qtd), codRepres: p.codTotvs!, concluir: false });
    }
    if (form === 'oportunidade') {
      let osRef: string | null = null;
      if (f.criarOSServico) osRef = criarOS({ codCliente: c.codTotvs!, motivo: 12, item: f.descricao, recipiente: null, qt: 1, codRepres: p.codTotvs!, concluir: f.concluir }).nr;
      criarOportunidade({ contaId: c.id, ownerSF: p.codSF!, tipo: 'pecas', descricao: f.descricao, valor: Number(f.valor), desconto: Number(f.desconto) / 100, parcelas: Number(f.parcelas), osRef });
    }
    if (form === 'ocorrencia') criarOcorrencia({ contaId: c.id, ownerSF: p.codSF!, tipo: f.tipo, noPrazo: true, recipiente: f.tipo === 'transferencia' ? f.recipiente : undefined, qtd: Number(f.qtd), baseKg: Number(f.baseKg), precoKg: Number(f.precoKg), valor: Number(f.valorComodato), concluir: f.concluir });
    setForm(null);
  };
  const ehPV = ds.profissionais.find(x => x.id === f.resp)?.modulo === 'PV';
  const capts = useMemo(() => ds.captacoes.filter(c => visivel(c.vendedorSF) && filtroQ(c.vendedorSF, conta(c.contaId)?.nome)).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm) || b.id.localeCompare(a.id)), [ds, q, escopo]);

  return (
    <div>
      <div className="rounded-2xl bg-gradient-to-r from-sky-600 to-sky-500 text-white px-5 py-4 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Cloud size={28} /><div><div className="text-lg font-semibold">Salesforce · ambiente simulado</div><div className="text-xs text-sky-100">Representa o CRM: clientes, captações (Matriz), oportunidades, ocorrências e contratos. Não é o Salesforce real.</div></div></div>
        <div className="flex flex-wrap gap-2">
          {user?.cargo !== 'presidente' && <>
            <button onClick={() => abrir('captacao')} className="inline-flex items-center gap-1.5 rounded-lg bg-white text-sky-700 px-3 py-2 text-sm font-medium"><Plus size={15} />Nova captação</button>
            <button onClick={() => abrir('oportunidade')} className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-2 text-sm font-medium"><Plus size={15} />Oportunidade de peças</button>
            <button onClick={() => abrir('ocorrencia')} className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-2 text-sm font-medium"><Plus size={15} />Ocorrência</button>
          </>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 mb-3 items-center">
        <Segmentado opcoes={[{ v: 'captacoes', t: 'Captações (Matriz)' }, { v: 'oportunidades', t: 'Oportunidades' }, { v: 'ocorrencias', t: 'Ocorrências' }, { v: 'contas', t: 'Contas' }]} valor={aba} onChange={setAba} />
        <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input className={inputBase + ' pl-9 w-full sm:w-72'} placeholder="Responsável (nome ou matrícula) ou cliente" value={q} onChange={e => setQ(e.target.value)} /></div>
      </div>
      <Card pad={false}>
        {aba === 'captacoes' && <Tabela><thead><tr><th className={th}>Captação</th><th className={th}>Cliente</th><th className={th}>Vendedor</th><th className={th}>Equipamento</th><th className={th + ' text-right'}>Consumo</th><th className={th}>Contrato</th><th className={th}>NF</th><th className={th}>Criada</th><th className={th}>Sinc.</th><th className={th}></th></tr></thead>
          <tbody>{capts.slice(0, 150).map(c => { const ct = conta(c.contaId); return (
            <tr key={c.id} className={!c.sync ? 'bg-amber-50/60' : ''}>
              <td className={td + ' font-mono text-xs'}>{c.id}</td><td className={td + ' max-w-[220px] truncate'}><div className="font-medium truncate">{ct?.nome}</div><div className="text-[11px] text-slate-500">{ct?.segmento} · cód. TOTVS {ct?.codTotvs ?? '—'}</div></td>
              <td className={td}>{nomeProf(ds, ds.profissionais.find(p => p.codSF === c.vendedorSF)?.id ?? 'sem-id:' + c.vendedorSF)}</td>
              <td className={td}>{c.qtd}× {c.recipiente}{!c.novaCaptacao && <span className="ml-1"><Tag>outra linha</Tag></span>}</td><td className={tdNum}>{num(c.consumo)} kg</td>
              <td className={td}>{c.contratoMeses} m · {c.assinado ? <Tag cor="green">assinado</Tag> : <Tag cor="amber">pendente</Tag>}</td><td className={td}>{c.nf ?? <Tag cor="red">sem NF</Tag>}</td>
              <td className={td + ' tabular-nums'}>{dataBR(c.criadoEm)}</td><td className={td}>{c.sync ? <CheckCircle2 size={15} className="text-emerald-500" /> : <Tag cor="amber">novo</Tag>}</td>
              <td className={td}>{!c.assinado && user?.cargo !== 'presidente' && <Btn tam="sm" variante="secundario" onClick={() => assinarContrato(c.id)}><FileSignature size={13} />Assinar</Btn>}</td>
            </tr>); })}</tbody></Tabela>}
        {aba === 'oportunidades' && <Tabela><thead><tr><th className={th}>Proposta</th><th className={th}>Cliente</th><th className={th}>Responsável</th><th className={th}>Descrição</th><th className={th + ' text-right'}>Valor</th><th className={th + ' text-right'}>Desc.</th><th className={th + ' text-right'}>Parc.</th><th className={th}>OS</th><th className={th}>Ganha em</th></tr></thead>
          <tbody>{ds.oportunidades.filter(o => visivel(o.ownerSF) && filtroQ(o.ownerSF, conta(o.contaId)?.nome)).sort((a, b) => b.fechamento.localeCompare(a.fechamento)).slice(0, 150).map(o => (
            <tr key={o.id} className={!o.sync ? 'bg-amber-50/60' : ''}><td className={td + ' font-mono text-xs'}>{o.proposta}</td><td className={td + ' max-w-[200px] truncate'}>{conta(o.contaId)?.nome}</td><td className={td}>{nomeProf(ds, ds.profissionais.find(p => p.codSF === o.ownerSF)?.id ?? '')}</td><td className={td}>{o.descricao}</td><td className={tdNum}>{brl(o.valor)}</td><td className={tdNum}>{(o.desconto * 100).toFixed(0)}%</td><td className={tdNum}>{o.parcelas}x</td><td className={td + ' text-xs'}>{o.osRef ?? '—'}</td><td className={td}>{dataBR(o.fechamento)}</td></tr>))}</tbody></Tabela>}
        {aba === 'ocorrencias' && <Tabela><thead><tr><th className={th}>Nº</th><th className={th}>Tipo</th><th className={th}>Cliente</th><th className={th}>Proprietário</th><th className={th}>Detalhe</th><th className={th}>Conclusão</th><th className={th}>Prazo</th></tr></thead>
          <tbody>{ds.ocorrencias.filter(o => o.tipo !== 'atendimento' && visivel(o.ownerSF) && filtroQ(o.ownerSF, conta(o.contaId)?.nome)).sort((a, b) => (b.conclusao ?? 'z').localeCompare(a.conclusao ?? 'z')).slice(0, 150).map(o => (
            <tr key={o.id} className={!o.sync ? 'bg-amber-50/60' : ''}><td className={td + ' font-mono text-xs'}>{o.numero}</td><td className={td}>{TIPOS_OC.find(t => t.v === o.tipo)?.t}</td><td className={td + ' max-w-[200px] truncate'}>{conta(o.contaId)?.nome}</td><td className={td}>{nomeProf(ds, ds.profissionais.find(p => p.codSF === o.ownerSF)?.id ?? '')}</td>
              <td className={td + ' text-xs text-slate-600'}>{o.tipo === 'transferencia' ? `${o.qtd ?? 1}× ${o.recipiente ?? 'equipamento não identificado'}` : o.tipo === 'comodato' ? brl(o.valor ?? 0) : `${num(o.baseKg ?? 0)} kg × R$ ${(o.precoKg ?? 0).toFixed(4).replace('.', ',')}`}</td>
              <td className={td}>{dataBR(o.conclusao)}</td><td className={td}>{o.noPrazo ? <Tag cor="green">no prazo</Tag> : <Tag cor="red">fora</Tag>}</td></tr>))}</tbody></Tabela>}
        {aba === 'contas' && <Tabela><thead><tr><th className={th}>Conta</th><th className={th}>Nome</th><th className={th}>Documento</th><th className={th}>Segmento</th><th className={th}>Tipo de registro</th><th className={th}>Cidade</th><th className={th}>Cód. TOTVS</th></tr></thead>
          <tbody>{ds.contas.filter(c => (escopo.tudo || user?.cargo !== 'consultor' || ds.captacoes.some(k => k.contaId === c.id && k.vendedorSF === user?.codSF)) && (!q || c.nome.toLowerCase().includes(q.toLowerCase()))).slice(-150).reverse().map(c => (
            <tr key={c.id}><td className={td + ' font-mono text-xs'}>{c.id}</td><td className={td}>{c.nome}</td><td className={td + ' text-xs'}>{c.documento}</td><td className={td}>{c.segmento}</td><td className={td}>{c.tipoRegistro ?? '—'}</td><td className={td}>{c.cidade}</td><td className={td + ' tabular-nums'}>{c.codTotvs ?? <Tag cor="red">sem código</Tag>}</td></tr>))}</tbody></Tabela>}
      </Card>

      <Modal aberto={!!form} onClose={() => setForm(null)} titulo={form === 'captacao' ? 'Nova captação · Salesforce (simulado)' : form === 'oportunidade' ? 'Oportunidade de peças/serviço ganha' : 'Nova ocorrência'}
        rodape={<><Btn variante="secundario" onClick={() => setForm(null)}>Cancelar</Btn><Btn onClick={salvar}>Salvar no Salesforce simulado</Btn></>}>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><Campo rotulo="Responsável (vendedor / proprietário)"><select className={inputCls} value={f.resp} onChange={e => setF({ ...f, resp: e.target.value, tipo: ds.profissionais.find(x => x.id === e.target.value)?.modulo === 'PV' ? 'consumo_extra' : 'transferencia' })}>{resp.map(p => <option key={p.id} value={p.id}>{p.nome} · mat. {p.matricula} · {p.modulo === 'COM' ? 'Comercial' : 'Pós-Vendas'}</option>)}</select></Campo></div>
          <div className="col-span-2 flex gap-2 text-xs"><Segmentado opcoes={[{ v: 'nova', t: 'Novo cliente' }, { v: 'exist', t: 'Cliente existente' }]} valor={f.novaConta ? 'nova' : 'exist'} onChange={v => setF({ ...f, novaConta: v === 'nova' })} /></div>
          {f.novaConta ? <>
            <div className="col-span-2"><Campo rotulo="Nome do cliente (fictício)"><input className={inputCls} value={f.nome} onChange={e => setF({ ...f, nome: e.target.value })} placeholder="Ex.: Restaurante Demonstração Ltda" /></Campo></div>
            <Campo rotulo="Segmento"><select className={inputCls} value={f.segmento} onChange={e => setF({ ...f, segmento: e.target.value })}><option>Empresa</option><option>Condomínio</option><option>Pessoa Física</option></select></Campo>
            <Campo rotulo="Endereço de entrega"><input className={inputCls} value={f.endereco} onChange={e => setF({ ...f, endereco: e.target.value })} /></Campo>
          </> : <div className="col-span-2"><Campo rotulo="Cliente"><select className={inputCls} value={f.contaId} onChange={e => setF({ ...f, contaId: e.target.value })}><option value="">Selecione</option>{ds.contas.filter(c => c.baseId === ds.profissionais.find(x => x.id === f.resp)?.baseId).slice(-80).reverse().map(c => <option key={c.id} value={c.id}>{c.nome} · {c.segmento}</option>)}</select></Campo></div>}
          {form === 'captacao' && <>
            <Campo rotulo="Equipamento"><select className={inputCls} value={f.recipiente} onChange={e => setF({ ...f, recipiente: e.target.value })}>{Object.keys(st.versoes[st.versoes.length - 1].params.recipientes).map(r => <option key={r}>{r}</option>)}</select></Campo>
            <Campo rotulo="Quantidade"><input type="number" min={1} className={inputCls} value={f.qtd} onChange={e => setF({ ...f, qtd: e.target.value })} /></Campo>
            <Campo rotulo="Consumo mensal (kg)"><input type="number" className={inputCls} value={f.consumo} onChange={e => setF({ ...f, consumo: e.target.value })} /></Campo>
            <Campo rotulo="Contrato (meses)"><input type="number" min={1} max={360} className={inputCls} value={f.meses} onChange={e => setF({ ...f, meses: e.target.value })} /></Campo>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.assinado} onChange={e => setF({ ...f, assinado: e.target.checked })} />Contrato assinado</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.comNF} onChange={e => setF({ ...f, comNF: e.target.checked })} />Nota fiscal emitida</label>
            <label className="flex items-center gap-2 text-sm col-span-2"><input type="checkbox" checked={f.nova} onChange={e => setF({ ...f, nova: e.target.checked })} />Nova captação (desmarque para "outra linha" no mesmo endereço)</label>
            <label className="flex items-center gap-2 text-sm col-span-2"><input type="checkbox" checked={f.abrirOS} onChange={e => setF({ ...f, abrirOS: e.target.checked })} />Abrir a OS de instalação no TOTVS (fica aberta até a equipe concluir)</label>
            <div className="col-span-2 text-xs text-slate-500 bg-slate-50 rounded-lg p-2.5">A comissão só é calculada quando a OS de instalação for concluída no TOTVS (simulado), como na regra real.</div>
          </>}
          {form === 'oportunidade' && <>
            <div className="col-span-2"><Campo rotulo="Descrição"><input className={inputCls} value={f.descricao} onChange={e => setF({ ...f, descricao: e.target.value })} /></Campo></div>
            <Campo rotulo="Valor (R$)"><input type="number" className={inputCls} value={f.valor} onChange={e => setF({ ...f, valor: e.target.value })} /></Campo>
            <Campo rotulo="Desconto (%)"><input type="number" className={inputCls} value={f.desconto} onChange={e => setF({ ...f, desconto: e.target.value })} /></Campo>
            <Campo rotulo="Parcelas"><input type="number" min={1} className={inputCls} value={f.parcelas} onChange={e => setF({ ...f, parcelas: e.target.value })} /></Campo>
            <label className="flex items-center gap-2 text-sm self-end pb-2"><input type="checkbox" checked={f.criarOSServico} onChange={e => setF({ ...f, criarOSServico: e.target.checked })} />Gerar OS no TOTVS</label>
            <label className="flex items-center gap-2 text-sm col-span-2"><input type="checkbox" checked={f.concluir} onChange={e => setF({ ...f, concluir: e.target.checked })} />OS já concluída</label>
          </>}
          {form === 'ocorrencia' && <>
            <div className="col-span-2"><Campo rotulo="Tipo"><select className={inputCls} value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}>{TIPOS_OC.filter(t => t.mod === (ehPV ? 'PV' : 'COM')).map(t => <option key={t.v} value={t.v}>{t.t}</option>)}</select></Campo></div>
            {f.tipo === 'transferencia' ? <>
              <Campo rotulo="Equipamento"><select className={inputCls} value={f.recipiente} onChange={e => setF({ ...f, recipiente: e.target.value })}>{Object.keys(st.versoes[st.versoes.length - 1].params.recipientes).map(r => <option key={r}>{r}</option>)}</select></Campo>
              <Campo rotulo="Quantidade"><input type="number" className={inputCls} value={f.qtd} onChange={e => setF({ ...f, qtd: e.target.value })} /></Campo>
            </> : f.tipo === 'comodato' ? <Campo rotulo="Valor do comodato (R$)"><input type="number" className={inputCls} value={f.valorComodato} onChange={e => setF({ ...f, valorComodato: e.target.value })} /></Campo> : <>
              <Campo rotulo="Base (kg)"><input type="number" className={inputCls} value={f.baseKg} onChange={e => setF({ ...f, baseKg: e.target.value })} /></Campo>
              <Campo rotulo="Preço/kg (R$)"><input type="number" step="0.0001" className={inputCls} value={f.precoKg} onChange={e => setF({ ...f, precoKg: e.target.value })} /></Campo>
            </>}
            <label className="flex items-center gap-2 text-sm col-span-2"><input type="checkbox" checked={f.concluir} onChange={e => setF({ ...f, concluir: e.target.checked })} />Ocorrência concluída / aprovada hoje</label>
          </>}
        </div>
      </Modal>
    </div>
  );
}

export function SimTotvs() {
  const { st, user, escopo, concluirOS, toggleRepresentante } = useApp();
  const ds = st.ds;
  const [aba, setAba] = useState<'os' | 'rep' | 'acordos' | 'fat'>('os');
  const [q, setQ] = useState('');
  const [so, setSo] = useState<'todas' | 'abertas'>('abertas');
  const visRep = (cod: string) => { const p = ds.profissionais.find(x => x.codTotvs === cod); return escopo.tudo || (p && escopo.profIds.has(p.id)); };
  const nomeCli = (cod: string) => ds.contas.find(c => c.codTotvs === cod)?.nome ?? '—';
  const oss = ds.os.filter(o => visRep(o.codRepres) && (so === 'todas' || !o.dtConclusao) && (!q || o.nr.includes(q) || nomeCli(o.codCliente).toLowerCase().includes(q.toLowerCase()) || ds.profissionais.find(p => p.codTotvs === o.codRepres)?.nome.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (b.dtConclusao ?? '9999').localeCompare(a.dtConclusao ?? '9999') || b.nr.localeCompare(a.nr));
  const cab = 'text-left text-[10px] font-bold uppercase tracking-wider text-teal-900 px-2.5 py-2 bg-teal-50 border-b border-teal-100 whitespace-nowrap';
  const cel = 'px-2.5 py-2 border-b border-slate-100 whitespace-nowrap text-[13px]';
  return (
    <div>
      <div className="rounded-2xl bg-gradient-to-r from-teal-700 to-teal-600 text-white px-5 py-4 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Database size={28} /><div><div className="text-lg font-semibold">TOTVS Datasul · ambiente simulado</div><div className="text-xs text-teal-100">Representa o ERP: ordens de serviço (ESOS0301), acordos (ESOS0306), representantes (ESCD0114) e faturamento. Não é o TOTVS real.</div></div></div>
        <Tag cor="amber">SIMULAÇÃO</Tag>
      </div>
      <div className="flex flex-wrap gap-2 mb-3 items-center">
        <Segmentado opcoes={[{ v: 'os', t: 'ESOS0301 · Ordens de serviço' }, { v: 'acordos', t: 'ESOS0306 · Acordos' }, { v: 'rep', t: 'ESCD0114 · Representantes' }, { v: 'fat', t: 'Faturamento GLP' }]} valor={aba} onChange={setAba} />
        {aba === 'os' && <><Segmentado opcoes={[{ v: 'abertas', t: 'Abertas' }, { v: 'todas', t: 'Todas' }]} valor={so} onChange={setSo} /><input className={inputBase + ' w-full sm:w-64'} placeholder="Nº OS, cliente ou representante" value={q} onChange={e => setQ(e.target.value)} /></>}
      </div>
      <Card pad={false} className="border-teal-100">
        {aba === 'os' && <div className="overflow-x-auto"><table className="min-w-full"><thead><tr>{['Nr Ordem', 'Cód. cliente', 'Cliente', 'Motivo', 'Descrição do item', 'Qt remessa', 'Representante', 'Situação', 'Dt conclusão serviço', ''].map(h => <th key={h} className={cab}>{h}</th>)}</tr></thead>
          <tbody>{oss.slice(0, 200).map(o => (
            <tr key={o.nr} className={cx(!o.sync && 'bg-amber-50/60', 'hover:bg-teal-50/30')}>
              <td className={cel + ' font-mono'}>{o.nr}</td><td className={cel + ' font-mono'}>{o.codCliente}</td><td className={cel + ' max-w-[200px] truncate'}>{nomeCli(o.codCliente)}</td><td className={cel}>{o.motivo}{o.motivo === 46 ? ' · nova instalação' : [1, 2, 3, 29, 45].includes(o.motivo) ? ' · central' : ' · serviço'}</td>
              <td className={cel}>{o.item}</td><td className={cel + ' text-right'}>{o.qt}</td><td className={cel}>{o.codRepres} · {ds.profissionais.find(p => p.codTotvs === o.codRepres)?.nome ?? <span className="text-red-600">não cadastrado</span>}</td>
              <td className={cel}>{o.dtConclusao ? <Tag cor="green">{o.situacao}</Tag> : <Tag cor="amber">Aberta</Tag>}</td><td className={cel + ' tabular-nums'}>{dataBR(o.dtConclusao)}</td>
              <td className={cel}>{!o.dtConclusao && user?.cargo !== 'presidente' && <Btn tam="sm" onClick={() => concluirOS(o.nr)}><CheckCircle2 size={13} />Concluir hoje</Btn>}</td>
            </tr>))}</tbody></table>{oss.length === 0 && <div className="p-6 text-sm text-slate-500 text-center">Nenhuma OS {so === 'abertas' ? 'aberta' : ''} no seu escopo.</div>}</div>}
        {aba === 'acordos' && <div className="overflow-x-auto"><table className="min-w-full"><thead><tr>{['Acordo', 'Cliente', 'Situação', 'Data conclusão', 'Valor serviço', 'Representante'].map(h => <th key={h} className={cab}>{h}</th>)}</tr></thead>
          <tbody>{ds.oportunidades.filter(o => ds.contas.find(c => c.id === o.contaId)?.segmento === 'Condomínio' && visRep(ds.profissionais.find(p => p.codSF === o.ownerSF)?.codTotvs ?? '')).slice(-120).reverse().map(o => { const os = ds.os.find(x => x.nr === o.osRef); return (
            <tr key={o.id}><td className={cel + ' font-mono'}>{o.proposta.replace('PROP', 'AC')}</td><td className={cel}>{ds.contas.find(c => c.id === o.contaId)?.nome}</td><td className={cel}>{os?.dtConclusao ? 'Atendida' : 'Pendente'}</td><td className={cel}>{dataBR(os?.dtConclusao)}</td><td className={cel + ' text-right tabular-nums'}>{brl(o.valor)}</td><td className={cel}>{ds.profissionais.find(p => p.codSF === o.ownerSF)?.codTotvs}</td></tr>); })}</tbody></table></div>}
        {aba === 'rep' && <div className="overflow-x-auto"><table className="min-w-full"><thead><tr>{['Cod Repres', 'Nome', 'Departamento', 'Supervisor', 'Ativo', ''].map(h => <th key={h} className={cab}>{h}</th>)}</tr></thead>
          <tbody>{ds.representantes.filter(r => visRep(r.cod)).map(r => (
            <tr key={r.cod}><td className={cel + ' font-mono'}>{r.cod}</td><td className={cel}>{r.nome}</td><td className={cel}>{r.departamento}</td><td className={cel}>{r.supervisorCod ?? '—'}</td><td className={cel}>{r.ativo ? <Tag cor="green">Sim</Tag> : <Tag cor="red">Não</Tag>}</td>
              <td className={cel}>{user?.cargo === 'admin' && <Btn tam="sm" variante="secundario" onClick={() => toggleRepresentante(r.cod)}>{r.ativo ? 'Inativar' : 'Ativar'}</Btn>}</td></tr>))}</tbody></table></div>}
        {aba === 'fat' && <div className="overflow-x-auto"><table className="min-w-full"><thead><tr>{['Representante', 'Competência', 'Kg faturado', 'Valor', 'Custo', 'Lucro bruto'].map(h => <th key={h} className={cab}>{h}</th>)}</tr></thead>
          <tbody>{ds.faturamento.filter(f => visRep(f.codRepres)).slice(-64).reverse().map(f => (
            <tr key={f.codRepres + f.mes}><td className={cel}>{f.codRepres} · {ds.profissionais.find(p => p.codTotvs === f.codRepres)?.nome}</td><td className={cel}>{nomeComp(f.mes)}</td><td className={cel + ' text-right tabular-nums'}>{num(f.kg)}</td><td className={cel + ' text-right tabular-nums'}>{brl(f.valor)}</td><td className={cel + ' text-right tabular-nums'}>{brl(f.custo)}</td><td className={cel + ' text-right tabular-nums font-medium'}>{brl(f.valor - f.custo)}</td></tr>))}</tbody></table></div>}
      </Card>
    </div>
  );
}
