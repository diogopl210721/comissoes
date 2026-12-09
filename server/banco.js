// Acesso ao banco: PostgreSQL (padrão) ou SQL Server, escolhido por DB_TIPO.
const TIPO = (process.env.DB_TIPO || 'postgres').toLowerCase();

let pgPool = null, msPool = null;

export async function conectar() {
  if (TIPO === 'sqlserver') {
    const sql = (await import('mssql')).default;
    msPool = await sql.connect(process.env.DB_URL); // ex.: Server=srv;Database=comissoes;User Id=...;Password=...;Encrypt=true;TrustServerCertificate=true
    return 'SQL Server';
  }
  const { default: pg } = await import('pg');
  pgPool = new pg.Pool({ connectionString: process.env.DB_URL, max: 10 });
  await pgPool.query('select 1');
  return 'PostgreSQL';
}

/** Consulta com parâmetros posicionais ($1, $2...). No SQL Server são convertidos para @p1, @p2... */
export async function consultar(texto, params = []) {
  if (TIPO === 'sqlserver') {
    const req = msPool.request();
    params.forEach((v, i) => req.input(`p${i + 1}`, v));
    const r = await req.query(texto.replace(/\$(\d+)/g, '@p$1'));
    return r.recordset;
  }
  const r = await pgPool.query(texto, params);
  return r.rows;
}

export async function inserirEvento(e) {
  if (TIPO === 'sqlserver') {
    const r = await consultar(
      `IF NOT EXISTS (SELECT 1 FROM plataforma.eventos WHERE uid = $1)
       INSERT INTO plataforma.eventos (sala, uid, tipo, dados, autor) OUTPUT inserted.id VALUES ($2, $1, $3, $4, $5)`,
      [e.uid, e.sala, e.tipo, JSON.stringify(e.dados ?? {}), e.autor ?? null]);
    return r?.[0]?.id ?? null;
  }
  const r = await consultar(
    `insert into plataforma.eventos (sala, uid, tipo, dados, autor) values ($1, $2, $3, $4, $5)
     on conflict (uid) do nothing returning id`,
    [e.sala, e.uid, e.tipo, JSON.stringify(e.dados ?? {}), e.autor ?? null]);
  return r?.[0]?.id ?? null;
}

export const tipoBanco = TIPO;

/** Executa um script SQL do projeto (PostgreSQL: o arquivo inteiro; SQL Server: blocos separados por GO).
 *  Os scripts são idempotentes ("if not exists"), então rodar a cada partida não muda o que já existe. */
export async function executarScript(texto) {
  if (TIPO === 'sqlserver') {
    for (const bloco of texto.split(/^\s*GO\s*$/im).map(b => b.trim()).filter(Boolean)) await msPool.request().batch(bloco);
    return;
  }
  await pgPool.query(texto);
}
