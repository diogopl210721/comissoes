import { buscarRh } from './rh.mjs';
// Conversão pura (sem rede, sem banco) das linhas do Datasul nas tabelas entrada.* do contrato de dados.
// Entrada: linhas com os nomes de coluna originais do Datasul ("cod-rep", "cod-estabel"...).
// Saída: { tabelas, avisos }. Tudo o que não puder ser decidido vira aviso, nunca palpite.

const txt = v => (v === null || v === undefined ? '' : String(v).trim());
const dia = v => { const s = txt(v); return s ? s.slice(0, 10) : null; };
const minus = v => txt(v).toLowerCase();
const titulo = s => txt(s).toLowerCase().replace(/(^|\s|-)(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

/** Quantidade do Datasul vem como texto de várias posições ("480;480"): vale a primeira. */
export function primeiraQuantidade(v) {
  const n = Number(txt(v).split(';')[0].replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
}

export function escolherBases(estabelec, cfg) {
  const inc = new Set((cfg.bases.incluir ?? []).map(String)), exc = new Set((cfg.bases.excluir ?? []).map(String));
  const prefixo = minus(cfg.bases.nomeComeca ?? '');
  return estabelec.filter(e => {
    const cod = txt(e['cod-estabel']);
    if (exc.has(cod)) return false;
    return inc.has(cod) || (prefixo && minus(e.nome).startsWith(prefixo));
  });
}

export function transformarCadastros({ extRepres, repres, estabelec }, cfg, hoje = new Date(), rh = null) {
  const avisos = [];
  const bases = escolherBases(estabelec, cfg);
  const baseCod = new Set(bases.map(b => txt(b['cod-estabel'])));
  const baseInfo = Object.fromEntries(bases.map(b => [txt(b['cod-estabel']), b]));

  // regionais
  const regionalDaBase = {};
  for (const r of cfg.regionais.lista) for (const b of r.bases ?? []) regionalDaBase[String(b)] = r.id;
  const regionais = cfg.regionais.lista.map(r => ({ id: r.id, nome: r.nome }));
  const semRegional = bases.filter(b => !regionalDaBase[txt(b['cod-estabel'])]);
  if (semRegional.length) avisos.push(`${semRegional.length} base(s) sem regional definida em config.json (ficam em R0): ${semRegional.map(b => txt(b['cod-estabel'])).join(', ')}`);
  if (!regionais.some(r => r.id === 'R0')) regionais.push({ id: 'R0', nome: 'Regional a definir' });

  const tabBases = bases.map(b => ({
    id: txt(b['cod-estabel']), nome: titulo(b.cidade), uf: txt(b.estado).toUpperCase().slice(0, 2),
    regional_id: regionalDaBase[txt(b['cod-estabel'])] ?? 'R0',
  }));

  // pessoas
  const nomes = new Map(repres.map(r => [txt(r['cod-rep']), r]));
  const pv = new Set((cfg.departamentosPosVendas ?? []).map(String));
  const limite = new Date(hoje); limite.setMonth(limite.getMonth() - (cfg.mesesDesligados ?? 13));
  const emailsPorUso = new Map();
  for (const r of repres) { const e = minus(r['e-mail']); if (e) emailsPorUso.set(e, (emailsPorUso.get(e) ?? 0) + 1); }

  const ignorados = { semBase: 0, cargoIgnorado: {}, desligadoAntigo: 0, semNome: 0 };
  const pessoas = [];
  const vistos = new Set(); const repetidos = []; let semRh = 0;
  for (const x of extRepres) {
    const cod = txt(x['cod-rep']), estab = txt(x['cod-estabel']);
    // O ext-repres pode repetir o mesmo cod-rep (já visto em dado real): vale a primeira linha, o resto vira aviso.
    if (vistos.has(cod)) { repetidos.push(cod); continue; }
    vistos.add(cod);
    if (!baseCod.has(estab)) { ignorados.semBase++; continue; }
    const cargoOrig = minus(x.cargo);
    const perfil = cfg.cargos[cargoOrig];
    if (!perfil) { const k = cargoOrig || '(vazio)'; ignorados.cargoIgnorado[k] = (ignorados.cargoIgnorado[k] ?? 0) + 1; continue; }
    const rep = nomes.get(cod);
    if (!rep || !txt(rep.nome)) { ignorados.semNome++; continue; }
    const linhaRh = buscarRh(rh, cod, rep.nome);
    if (linhaRh) linhaRh._achado = true;
    const deslig = (rh ? linhaRh?.desligamento : null) ?? dia(rep['dt-deslig']);
    if (deslig && new Date(deslig) < limite) { ignorados.desligadoAntigo++; continue; }
    // Com lista do RH, ela decide quem está ativo; quem não consta nela entra como inativo.
    const ativo = rh ? !!linhaRh?.ativo && !deslig : !deslig;
    if (rh && !linhaRh) semRh++;
    const modulo = cargoOrig === 'consultor pv' || pv.has(txt(x.departamento)) ? 'PV' : 'COM';
    pessoas.push({ cod, estab, perfil, modulo, deslig, ativo, linhaRh, nome: txt(rep.nome), abrev: txt(rep['nome-abrev']), email: linhaRh?.email ?? minus(rep['e-mail']), sup: linhaRh?.supervisor ?? txt(x['cod-super']), x });
  }
  if (repetidos.length) avisos.push(`${repetidos.length} cod-rep repetido(s) no ext-repres (usada a primeira linha): ${[...new Set(repetidos)].join(', ')}`);
  if (ignorados.semBase) avisos.push(`${ignorados.semBase} representante(s) fora das bases escolhidas (ou sem estabelecimento) não entraram`);
  for (const [c, q] of Object.entries(ignorados.cargoIgnorado)) avisos.push(`${q} representante(s) com cargo "${c}" ignorados pela regra de cargos`);
  if (ignorados.semNome) avisos.push(`${ignorados.semNome} representante(s) sem cadastro em repres não entraram`);

  // equipes: uma por supervisor
  const supervisores = pessoas.filter(p => p.perfil === 'supervisor');
  const supSet = new Set(supervisores.map(s => s.cod));
  const consultores = pessoas.filter(p => p.perfil === 'consultor');
  // Identificador na plataforma: matrícula do RH, se houver (e única); senão o código do Datasul.
  const idDe = {}; const usados = new Set();
  for (const p of pessoas) { let id = p.linhaRh?.matricula ?? p.cod; if (usados.has(id)) { avisos.push(`Matrícula ${id} repetida (cod-rep ${p.cod}): usado o código do Datasul`); id = p.cod; } usados.add(id); idDe[p.cod] = id; }
  const posicoes = {}; for (const c of consultores) if (supSet.has(c.sup) && c.ativo) posicoes[c.sup] = (posicoes[c.sup] ?? 0) + 1;
  const tabEquipes = supervisores.map(s => ({
    id: `EQ-${s.cod}`, nome: `Equipe ${titulo(s.abrev || s.nome)}`, modulo: s.modulo, base_id: s.estab,
    regional_id: regionalDaBase[s.estab] ?? 'R0', supervisor_matricula: idDe[s.cod], posicoes: Math.max(1, posicoes[s.cod] ?? 0),
  }));
  const semSup = consultores.filter(c => !supSet.has(c.sup));
  if (semSup.length) avisos.push(`${semSup.length} consultor(es) sem supervisor válido (cod-super vazio ou fora das bases): ficam sem equipe`);

  const tabProf = pessoas.map(p => {
    const b = baseInfo[p.estab];
    const generico = p.email && (emailsPorUso.get(p.email) ?? 0) > 1;
    return {
      matricula: idDe[p.cod], nome: titulo(p.nome), cargo: p.perfil, modulo: p.modulo,
      titulo: `${{ consultor: 'Consultor(a)', supervisor: 'Supervisor(a)', regional: 'Gerente' }[p.perfil] ?? p.perfil} · ${titulo(b.cidade)}`,
      base_id: p.estab, regional_id: regionalDaBase[p.estab] ?? 'R0',
      equipe_id: p.perfil === 'supervisor' ? `EQ-${p.cod}` : (p.perfil === 'consultor' && supSet.has(p.sup) ? `EQ-${p.sup}` : null),
      localidade: `${titulo(b.cidade)}-${txt(b.estado).toUpperCase()}`,
      usuario_salesforce: null, codigo_representante: p.cod,
      email: p.email && !generico ? p.email : `${p.cod}@sem-email.consigaz.invalid`,
      ativo: p.ativo ? 1 : 0, data_desligamento: p.deslig,
    };
  });
  if (rh) {
    if (semRh) avisos.push(`${semRh} pessoa(s) do Datasul não constam na lista do RH: entraram como INATIVAS`);
    const todos = rh.quadro ? [...rh.porMatricula.entries()] : [...rh.porCodigo.entries()];
    const soRh = todos.filter(([, v]) => v.ativo && !v._achado && (!rh.quadro || /consultor|vendedor|supervisor/i.test(v.cargo ?? ''))).map(([c, v]) => (rh.quadro ? `${c} ${v.cargo ? `(${v.cargo})` : ''}`.trim() : c));
    if (soRh.length) avisos.push(`${soRh.length} pessoa(s) ativas na lista do RH não foram achadas no Datasul (base, cargo ou código): ${soRh.slice(0, 15).join(', ')}${soRh.length > 15 ? '…' : ''}`);
  }
  const semEmail = tabProf.filter(p => p.email.endsWith('@sem-email.consigaz.invalid')).length;
  if (semEmail) avisos.push(`${semEmail} pessoa(s) sem e-mail pessoal no Datasul (vazio ou compartilhado): entram com e-mail provisório e não conseguem entrar no sistema até o RH informar`);

  for (const a of cfg.acessosFixos ?? []) {
    tabProf.push({ matricula: a.matricula, nome: a.nome, cargo: a.cargo, modulo: a.modulo ?? null, titulo: a.titulo ?? a.cargo, base_id: null, regional_id: null, equipe_id: null, localidade: null, usuario_salesforce: null, codigo_representante: null, email: minus(a.email), ativo: 1, data_desligamento: null });
  }

  const tabReps = pessoas.map(p => ({
    codigo: p.cod, nome: titulo(p.nome), ativo: p.ativo ? 1 : 0, departamento: p.modulo === 'PV' ? 'Pós-Vendas' : 'Comercial',
    codigo_supervisor: supSet.has(p.sup) ? p.sup : null, // código do Datasul (não a matrícula)
  }));

  return { tabelas: { regionais, bases: tabBases, equipes: tabEquipes, profissionais: tabProf, representantes: tabReps }, avisos };
}

/** Linhas de nota (it-nota-fisc + nota-fiscal) -> entrada.vendas_revenda, agregadas. Item em maiúsculas. */
export function transformarVendasRevenda(linhas, rep2 = new Map()) {
  const avisos = []; const acc = new Map(); let invalidas = 0;
  for (const l of linhas) {
    const qt = primeiraQuantidade(l['qt-faturada']);
    if (!Number.isFinite(qt)) { invalidas++; continue; }
    const comp = dia(l['dt-emis-nota'])?.slice(0, 7);
    if (!comp) { invalidas++; continue; }
    const item = txt(l['it-codigo']).toUpperCase();
    const chave = [comp, txt(l['cod-estabel']), txt(l['cod-emitente']), txt(l['cod-rep']), txt(l['cod-canal-venda']), item].join('|');
    const o = acc.get(chave) ?? { competencia: comp, cod_estabel: txt(l['cod-estabel']), cod_cliente: txt(l['cod-emitente']), cod_rep: txt(l['cod-rep']), cod_rep2: rep2.get(txt(l['cod-emitente'])) ?? null, cod_canal: txt(l['cod-canal-venda']), item, quantidade: 0, valor: 0 };
    o.quantidade += qt; o.valor += Number(l['vl-tot-item']) || 0; acc.set(chave, o);
  }
  if (invalidas) avisos.push(`${invalidas} linha(s) de nota com quantidade ou data inválida não entraram`);
  const lista = [...acc.values()].map(o => ({ ...o, valor: Math.round(o.valor * 100) / 100 }));
  return { tabelas: { vendas_revenda: lista }, avisos };
}
