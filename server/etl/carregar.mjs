// Grava as tabelas convertidas no schema entrada (PostgreSQL ou SQL Server). Upsert pela chave primária,
// preservando colunas que outra fonte mantém (ex.: usuario_salesforce em profissionais).

export const CHAVES = {
  regionais: ['id'], bases: ['id'], equipes: ['id'], profissionais: ['matricula'], representantes: ['codigo'],
  vendas_revenda: ['competencia', 'cod_estabel', 'cod_cliente', 'cod_rep', 'cod_canal', 'item'],
  licitacao_mes: ['competencia'], licitacao_contratos: ['competencia', 'bloco', 'seq'],
  ordens_servico: ['numero'], acordos: ['numero'],
};
export const PRESERVAR = { profissionais: ['usuario_salesforce'] };

const nomeSeguro = s => /^[a-z_][a-z0-9_]*$/.test(s);

/** Monta o upsert de PostgreSQL para uma linha. */
export function upsertPg(tabela, linha) {
  const cols = Object.keys(linha); const pk = CHAVES[tabela]; const keep = new Set(PRESERVAR[tabela] ?? []);
  if (![tabela, ...cols].every(nomeSeguro)) throw new Error(`Nome inválido em ${tabela}`);
  const upd = cols.filter(c => !pk.includes(c) && !keep.has(c)).map(c => `${c}=excluded.${c}`).concat('carregado_em=now()');
  return { texto: `insert into entrada.${tabela} (${cols.join(',')}) values (${cols.map((_, i) => '$' + (i + 1)).join(',')}) on conflict (${pk.join(',')}) do update set ${upd.join(', ')}`, params: cols.map(c => linha[c]) };
}

/** Mesma coisa em SQL Server: UPDATE e, se nada mudou, INSERT. */
export function upsertMs(tabela, linha) {
  const cols = Object.keys(linha); const pk = CHAVES[tabela]; const keep = new Set(PRESERVAR[tabela] ?? []);
  if (![tabela, ...cols].every(nomeSeguro)) throw new Error(`Nome inválido em ${tabela}`);
  const p = c => '@p' + (cols.indexOf(c) + 1);
  const set = cols.filter(c => !pk.includes(c) && !keep.has(c)).map(c => `${c}=${p(c)}`).concat('carregado_em=sysdatetime()').join(', ');
  const where = pk.map(c => `${c}=${p(c)}`).join(' AND ');
  return { texto: `UPDATE entrada.${tabela} SET ${set} WHERE ${where}; IF @@ROWCOUNT=0 INSERT INTO entrada.${tabela} (${cols.join(',')}) VALUES (${cols.map(c => p(c)).join(',')})`, params: cols.map(c => linha[c]) };
}

/** Grava tudo numa transação. `tabelas` = { nome: linhas[] }. `limpezas` = apagamentos antes (ex.: meses recarregados). */
export async function gravar(tabelas, { tipo = 'postgres', url, limpezas = [] } = {}) {
  const resumo = {};
  if (tipo === 'sqlserver') {
    const sql = (await import('mssql')).default; const pool = await sql.connect(url);
    const tx = new sql.Transaction(pool); await tx.begin();
    try {
      const rodar = async (texto, params) => { const r = new sql.Request(tx); params.forEach((v, i) => r.input(`p${i + 1}`, v)); return r.query(texto); };
      for (const l of limpezas) await rodar(l.ms, []);
      for (const [t, linhas] of Object.entries(tabelas)) { for (const l of linhas) { const q = upsertMs(t, l); await rodar(q.texto, q.params); } resumo[t] = linhas.length; }
      await tx.commit();
    } catch (e) { await tx.rollback(); throw e; } finally { await pool.close(); }
    return resumo;
  }
  const { default: pg } = await import('pg'); const c = new pg.Client({ connectionString: url }); await c.connect();
  try {
    await c.query('begin');
    for (const l of limpezas) await c.query(l.pg, l.params);
    for (const [t, linhas] of Object.entries(tabelas)) { for (const l of linhas) { const q = upsertPg(t, l); await c.query(q.texto, q.params); } resumo[t] = linhas.length; }
    await c.query('commit');
  } catch (e) { await c.query('rollback'); throw e; } finally { await c.end(); }
  return resumo;
}

/** Antes de recarregar um mês da Revenda, apaga o que já havia dele nas bases carregadas (nota cancelada some). */
export function limpezaVendasRevenda(meses, estabelecimentos) {
  const e = estabelecimentos.map(String);
  return {
    pg: 'delete from entrada.vendas_revenda where competencia = any($1) and cod_estabel = any($2)', params: [meses, e],
    // SQL Server: lista fixa, já validada como alfanumérica
    ms: `DELETE FROM entrada.vendas_revenda WHERE competencia IN (${meses.map(m => `'${m.replace(/[^0-9-]/g, '')}'`).join(',')}) AND cod_estabel IN (${e.map(x => `'${x.replace(/[^0-9A-Za-z]/g, '')}'`).join(',')})`,
  };
}
