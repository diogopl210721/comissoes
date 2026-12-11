// SELECTs de leitura no Datasul (OpenEdge). Somente SELECT. Cada consulta diz em qual banco lógico roda.
// Colunas conferidas em 09/12/2026 pelo catálogo do Gateway. Nada aqui grava no Datasul.

export const CADASTROS = {
  extRepres: { banco: 'ems2esp', sql: 'SELECT "cod-rep","cod-super","cod-estabel","meta-mensal","dt-admissao","cargo","nivel-consultor","departamento" FROM pub."ext-repres"' },
  repres: { banco: 'mgcad', sql: 'SELECT "cod-rep",SUBSTR("nome",1,120) AS "nome","nome-abrev","dt-deslig",SUBSTR("e-mail",1,120) AS "e-mail" FROM pub."repres"' },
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

// Texto livre (endereço, descrição, nome) vai com SUBSTR: no Datasul real há registros maiores que a largura SQL da coluna,
// e o driver interrompe a leitura inteira (achado em 10/12/2026: es-ord-servico.endereco travava após 1.450 linhas).

// ---------- Pós-Vendas e Comercial: ordens de serviço (ESOS0301) e acordos (ESOS0306) ----------
// Conferido no Datasul e no fonte dos relatórios em 10/12/2026:
//   OS ............ pub."es-ord-servico" (ems2esp) + itens em pub."es-it-ordem-servico"; representante = emitente."cod-rep" do cliente (como no ESOS0301)
//   situação OS ... 7 Atendida, 16 Executada, 10 Cancelada (include esinc/i01es334.i)
//   acordo ........ pub."es-acordo-comercial-servico" (ems2esp); situação 1 Não efetivada, 2 Normal, 3 Cancelada (esinc/i01es344.i)
const soNumeros = l => [...new Set(l.map(x => String(x).replace(/[^0-9]/g, '')).filter(Boolean))];
const soCodigos = l => [...new Set(l.map(x => String(x).replace(/[^0-9A-Za-z.\-]/g, '')).filter(Boolean))];

/** OS concluídas no mês (pela data de conclusão do serviço), nos estabelecimentos das bases. */
export function consultaOS(estabelecimentos, mes) {
  const [a, m] = mes.split('-').map(Number);
  const ini = `${a}-${String(m).padStart(2, '0')}-01`;
  const fim = new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 10);
  const lista = soCodigos(estabelecimentos).map(e => `'${e}'`).join(',');
  return { banco: 'ems2esp', sql: `SELECT "nr-ordem-servico","cod-estabel","cod-motivo","situacao","vl-servico","cod-emitente","cod-entrega",SUBSTR("endereco",1,200) AS "endereco","cep","dt-conclusao-servico","nr-acordo-comercial" FROM pub."es-ord-servico" WHERE "cod-estabel" IN (${lista}) AND "dt-conclusao-servico" >= '${ini}' AND "dt-conclusao-servico" < '${fim}'` };
}
export const consultaItensOS = nrs => { const l = soNumeros(nrs); return l.length ? { banco: 'ems2esp', sql: `SELECT "nr-ordem-servico","nr-sequencia","it-codigo","qt-remessa","qt-retorno" FROM pub."es-it-ordem-servico" WHERE "nr-ordem-servico" IN (${l.join(',')})` } : null; };
export const consultaDescItens = cods => { const l = soCodigos(cods); return l.length ? { banco: 'mgcad', sql: `SELECT "it-codigo",SUBSTR("desc-item",1,120) AS "desc-item" FROM pub."item" WHERE "it-codigo" IN (${l.map(c => `'${c}'`).join(',')})` } : null; };
export const consultaRepCliente = clis => { const l = soNumeros(clis); return l.length ? { banco: 'mgcad', sql: `SELECT "cod-emitente","cod-rep" FROM pub."emitente" WHERE "cod-emitente" IN (${l.join(',')})` } : null; };
export const consultaAcordos = nrs => { const l = soNumeros(nrs); return l.length ? { banco: 'ems2esp', sql: `SELECT "nr-acordo-comercial","cod-emitente","cod-rep","vl-servico","situacao","dt-cancelamento" FROM pub."es-acordo-comercial-servico" WHERE "nr-acordo-comercial" IN (${l.join(',')})` } : null; };
