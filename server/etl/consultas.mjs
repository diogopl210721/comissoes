// SELECTs de leitura no Datasul (OpenEdge). Somente SELECT. Cada consulta diz em qual banco lógico roda.
// Colunas conferidas em 09/12/2026 pelo catálogo do Gateway. Nada aqui grava no Datasul.

export const CADASTROS = {
  extRepres: { banco: 'ems2esp', sql: 'SELECT "cod-rep","cod-super","cod-estabel","meta-mensal","dt-admissao","cargo","nivel-consultor","departamento" FROM pub."ext-repres"' },
  repres: { banco: 'mgcad', sql: 'SELECT "cod-rep","nome","nome-abrev","dt-deslig","e-mail" FROM pub."repres"' },
  estabelec: { banco: 'mgcad', sql: 'SELECT "cod-estabel","nome","cidade","estado" FROM pub."estabelec"' },
};

/** Notas do mês (AAAA-MM) dos estabelecimentos da Revenda. Nota cancelada (dt-cancela preenchida) fica de fora.
 *  Filtra por cod-estabel + dt-emis-nota (a tabela é lenta só por data). Quantidade vem como texto ("480;480"). */
export function consultaVendasRevenda(estabelecimentos, mes) {
  const [a, m] = mes.split('-').map(Number);
  const ini = `${a}-${String(m).padStart(2, '0')}-01`;
  const prox = new Date(Date.UTC(a, m, 1)); const fim = prox.toISOString().slice(0, 10); // 1º dia do mês seguinte
  const lista = estabelecimentos.map(e => `'${String(e).replace(/[^0-9A-Za-z]/g, '')}'`).join(',');
  return {
    banco: 'ems2mov',
    sql: `SELECT i."cod-estabel", i."dt-emis-nota", n."cod-emitente", n."cod-rep", n."cod-canal-venda", i."it-codigo", i."qt-faturada", i."vl-tot-item"
FROM pub."it-nota-fisc" i
JOIN pub."nota-fiscal" n ON n."cod-estabel"=i."cod-estabel" AND n."serie"=i."serie" AND n."nr-nota-fis"=i."nr-nota-fis"
WHERE i."cod-estabel" IN (${lista}) AND i."dt-emis-nota" >= '${ini}' AND i."dt-emis-nota" < '${fim}' AND n."dt-cancela" IS NULL`,
  };
}
