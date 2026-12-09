# Carga automática Datasul → schema `entrada`

Lê o Datasul **somente em leitura** e grava `regionais`, `bases`, `equipes`, `profissionais`, `representantes` e (com `--mes`) `vendas_revenda`. O servidor de referência continua lendo `entrada.*` como sempre, então telas, cálculo e relatórios passam a usar pessoas, bases e supervisores reais sem mudar nada no front-end.

## Rodar (na pasta `server`)

```powershell
node etl/index.mjs --fonte odbc --simular            # converte e mostra o resumo, sem gravar
node etl/index.mjs --fonte odbc --mes 2026-10        # grava cadastros e as vendas da Revenda do mês
```

Variáveis (no servidor, nunca no projeto): `DB_TIPO`, `DB_URL` (mesmas do servidor) e uma por banco do Datasul com usuário **somente leitura**: `DATASUL_ODBC_MGCAD`, `DATASUL_ODBC_EMS2ESP`, `DATASUL_ODBC_EMS2MOV`. Requer o driver ODBC do OpenEdge e `npm i odbc`. A conexão ODBC **não foi testada** contra o Datasul real; as consultas e as colunas foram conferidas no catálogo do Gateway.

Agende com o Agendador de Tarefas: cadastros a cada hora; vendas da Revenda a cada 15 minutos nos dias de fechamento.

## Lista do RH (quem está ativo, matrícula e e-mail)

O Datasul não diz quem saiu (nenhum `dt-deslig` preenchido) e quase ninguém tem e-mail lá. Por isso a lista do RH é a fonte de verdade:

```powershell
node etl/index.mjs --fonte odbc --rh lista-rh.csv --simular
```

CSV com ponto e vírgula ou vírgula (Excel: Salvar como CSV). Modelo em [modelo-lista-rh.csv](modelo-lista-rh.csv). Colunas: `codigo` (cod-rep do Datasul) e `situacao` são obrigatórias; `matricula`, `email`, `data_desligamento` e `supervisor` (cod-rep do supervisor, para corrigir quem o Datasul deixa sem equipe) são opcionais. Ativo, afastado e férias contam como ativo. Quem está no Datasul e não na lista entra **inativo**; quem está ativo na lista e não foi achado no Datasul aparece nos avisos. A lista contém dados pessoais: não a coloque no projeto nem no git.

## O que ele decide sozinho e o que vira aviso

- **Base** = estabelecimento cujo nome começa com "Consigaz Distribuidora" (ajuste em `config.json`).
- **Perfil** pelo cargo do `ext-repres`: Vendedor e Consultor PV → consultor; Supervisor → supervisor; Gerente → gerente regional (**a confirmar**); Executivo GC e cargo vazio são ignorados e contados nos avisos.
- **Módulo**: Consultor PV ou departamento 13104 → Pós-Vendas; o resto → Comercial. Revenda é por base (`revenda.estabelecimentos`), não por departamento.
- **Equipe** = uma por supervisor, com as posições = consultores ativos que apontam para ele em `cod-super`. Consultor sem supervisor válido fica sem equipe (aviso).
- **E-mail**: vazio ou compartilhado entre pessoas vira `<código>@sem-email.consigaz.invalid`, e a pessoa só entra no sistema depois que o RH informar o e-mail real.
- **Regional** não existe no Datasul: preencher em `config.json`; o que não estiver lá cai em "R0 · a definir".
- **Presidente, gerente geral e administrador** não existem no Datasul: preencher `acessosFixos`.
- `usuario_salesforce` nunca é sobrescrito pela carga.
- `cod_rep2` (Representante 2) sai vazio: a origem no TOTVS ainda não foi confirmada.

## Fora desta carga (ainda sem fonte confirmada)

Captações e ocorrências (Salesforce), ordens de serviço e acordos (ESOS0301/0306), faturamento e metas do Pós-Vendas, DSR por localidade e histórico de pagamentos. As tabelas existem no contrato de dados; falta mapear a origem de cada uma.

## Licitações

A planilha mensal de comissões de Licitações (salva como .xlsx) alimenta licitacao_mes e licitacao_contratos. Lê só a primeira aba; mês, Tabela e objetivo vêm de C4, C6 e C9; os contratos vêm dos blocos Novos, Renovação, Dispensas, Reajuste e Peças. Nenhum nome de pessoa é gravado.

```powershell
node etl/licitacao.mjs --arquivo "Comissoes Licitacao Novembro 2026.xlsx" --simular
```n
Sem `--simular` grava no banco (`DB_TIPO` e `DB_URL`), substituindo os contratos do mês. Avisos (cilindros sem vigência, linha sem preço) aparecem no final.
