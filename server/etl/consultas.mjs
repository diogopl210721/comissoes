// SELECTs de leitura no Datasul (OpenEdge). Somente SELECT. Cada consulta diz em qual banco lógico roda.
// Colunas conferidas em 09/12/2026 pelo catálogo do Gateway. Nada aqui grava no Datasul.

export const CADASTROS = {
  extRepres: { banco: 'ems2esp', sql: 'SELECT "cod-rep","cod-super","cod-estabel","meta-mensal","dt-admissao","cargo","nivel-consultor","departamento" FROM pub."ext-repres"' },
  repres: { banco: 'mgcad', sql: 'SELECT "cod-rep","nome","nome-abrev","dt-deslig","e-mail" FROM pub."repres"' },
  estabelec: { banco: 'mgcad', sql: 'SELECT "cod-estabel","nome","cidade","estado" FROM pub."estabelec"' },
};

/** Representante 2 (carteira do consultor): ext-emitente."cod-repres-capta" (ems2esp), o representante a quem o cliente
 *  está vinculado. Conferido no Datasul em 09/12/2026: em Canoas os clientes dos canais 902/903 se dividem entre os
 *  vendedores da Revenda (ex.: 70056, 91110) e o supervisor, enquanto o Rep. 1 da nota é sempre 90091 ("REVENDA"). */
export function consultaRep2(clientes) {
  const lista = [...new Set(clientes.map(c => String(c).replace(/[^0-9]/g, '')).filter(Boolean))];
  return lista.length ? { banco: 'ems2esp', sql: `SELECT "cod-emitente","cod-repres-capta" FROM pub."ext-emitente" WHERE "cod-emitente" IN (${lista.join(',')})` } : null;
}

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
