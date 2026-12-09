# Mapa TOTVS Datasul → Revenda (ESFT0015)

Somente leitura, pelo conector do Gateway QualiOps. Confirmado em 09/12/2026 com `SELECT TOP 5` (nenhum dado real é guardado no projeto).

## Confirmado nas consultas

| Dado do ESFT0015 | Tabela (conexão) | Colunas confirmadas |
|---|---|---|
| Nota e itens faturados | `it-nota-fisc` (JDBC_EMS2MOV) | cod-estabel, serie, nr-nota-fis, it-codigo, qt-faturada, vl-tot-item, vl-preuni, nr-pedido, dt-emis-nota, peso-liq-fat |
| Cabeçalho da nota | `nota-fiscal` (JDBC_EMS2MOV) | cod-emitente, cod-rep (Representante 1), cod-canal-venda, dt-cancela, nr-pedcli, cod-entrega, cidade, estado, cep |
| Item → produto | `item` (JDBC_EMS2CAD, banco mgcad) | GC0013 = P13, GC0020 = P20, GC0045 = P45, PI0008 = cilindro P13, P0045.000 = cilindro P45 (conferido no cadastro) |
| Canal de venda | `canal-venda` (JDBC_EMS2CAD) | cod-canal-venda, descricao (tipo de loja sai daqui) |
| Representante | `repres` (JDBC_EMS2CAD) | cod-rep, nome, nome-abrev, dt-deslig |
| Cargo, supervisor, meta | `ext-repres` (JDBC_EMS2ESP) | cod-rep, cod-super, cod-estabel, meta-mensal, dt-admissao, cargo, departamento, nivel-consultor |
| Representantes do pedido | `ped-repre` (JDBC_EMS2MOV) | nr-pedido, nome-ab-rep, ind-repbase (principal), cod-classificador |
| Venda diária por cliente | `es-bi-venda-dia` (JDBC_EMS2ESP) | p13-kg, p20-kg, p45-kg, granel-kg, cod-estabel, cod-emitente, data |

## Cuidados descobertos

- `qt-faturada` vem como texto com ponto e vírgula (exemplo "480;480"): é campo de várias posições; usar a primeira posição como quantidade.
- O código do item vem com maiúsculas e minúsculas misturadas ("gc0013"): comparar sempre com UPPER.
- Consultar por faixa de data sozinha é lenta na `nota-fiscal`; usar cod-estabel + serie + dt-emis-nota + nr-nota-fis.
- Nota cancelada tem dt-cancela preenchida: excluir.

## Ainda sem confirmação

- De onde o ESFT0015 tira o Representante 2 (candidatos: `ped-repre` não-base, ou `emitente`). O supervisor de Canoas disse que reflete a carteira definida no TOTVS.
- Classe do cliente (I, II, III) e Grp Empresarial: coluna ainda não localizada (perguntas R7 e R9).
- Códigos dos demais cilindros vazios (P20, P90) e de P2, P5 e P90.
- Tipo de loja por `cod-canal-venda`: ver "Canais de venda" abaixo. Falta só confirmar se há outros códigos além de 902, 903 e 908.
- Quem fez o pedido de vasilhame: possível por `nr-pedido` (pedido-venda), a validar.

## Canais de venda (informado pelo supervisor e visto na planilha ESFT0015, 09/12/2026)

| cod-canal-venda | Canal na planilha | Tipo |
|---|---|---|
| 902 | VINCULADO PAD | Vinculado |
| 903 | INDEPENDENTE | Independente |
| 908 | VENDA DE VASILHAMES | Vasilhame |

- A correspondência entre 902/903 e "padronizada/não padronizada" não foi dita de forma explícita: o supervisor falou "vinculado" e "independente". Confirmar com o Fábio antes de usar na regra.
- Conferir os códigos contra a tabela `canal-venda` (leitura) para ver se existem outros canais.

## Rascunho da consulta (volume por cliente, item e representante)

```sql
SELECT i."cod-estabel", n."cod-emitente", n."cod-rep", n."cod-canal-venda",
       UPPER(i."it-codigo") AS item, SUM(i."vl-tot-item") AS valor
FROM pub."it-nota-fisc" i
JOIN pub."nota-fiscal" n ON n."cod-estabel"=i."cod-estabel" AND n."serie"=i."serie" AND n."nr-nota-fis"=i."nr-nota-fis"
WHERE i."cod-estabel"=:estab AND i."dt-emis-nota" BETWEEN :ini AND :fim AND n."dt-cancela" IS NULL
GROUP BY i."cod-estabel", n."cod-emitente", n."cod-rep", n."cod-canal-venda", UPPER(i."it-codigo")
```
A quantidade (`qt-faturada`) precisa do tratamento da primeira posição e será somada no código, não no SQL.
