# Consigaz Comissões · guia de implantação para a TI

Este guia mostra como colocar a plataforma no banco e na hospedagem da Consigaz. Hoje ela roda como demonstração (GitHub Pages + Supabase, com simuladores). Nada do que segue depende desses serviços.

## 0. Ligar em 4 passos

Tecnologia no padrão da TI: **backend .NET 9 (C#)**, **frontend Next.js 16 (TypeScript)** e **PostgreSQL**. O frontend é gerado como site estático e entregue pelo próprio backend: um único serviço.

1. **Instalar:** `docker build` com o `Dockerfile` (roda os testes, gera o site e publica o .NET) ou `dotnet publish backend/src/ConsigazComissoes.Api -c Release` com o site de `frontend/out` na pasta `wwwroot`.
2. **Preencher as variáveis** do serviço (modelo em `backend/.env.exemplo`): `DB_URL`, `SEGREDO_SESSAO` e, para o login sem senha, `MS_TENANT_ID`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET` e `URL_PUBLICA`.
3. **Dizer onde está cada dado** em `ligacao.json` (seção 1b). Para o Datasul, ligar a carga automática (seção 1d): `ETL_AUTOMATICO=1` e a fonte (`DATASUL_FONTE=api` com a API de integração da TI, ou `odbc`).
4. **Ligar o serviço.** Na partida o backend:
   - cria o que faltar das tabelas da plataforma (`PREPARAR_BANCO=1`, padrão; `completo` cria também as de entrada);
   - começa a ler o Datasul de hora em hora e a carregar a planilha de Licitações que estiver na pasta combinada;
   - mostra, em **Integrações** (login do administrador) ou em `GET /api/diagnostico`, a situação de cada tabela: ok, erro (com a mensagem do banco) ou não ligada.

O que a fonte ainda não traz (Representante 2 de um cliente, equipe da Revenda, metas e margem, DSR de uma localidade, equipe de Licitações) o administrador completa na tela **Dados a completar**. Fica gravado como evento em `plataforma.eventos` (quem e quando, aparece na Auditoria); nenhuma tabela nova. O dado do TOTVS ou da tabela sempre tem prioridade.

Uma tabela com problema não derruba as outras: ela aparece como erro no diagnóstico e o resto da plataforma funciona.

## 1. Como a plataforma é montada

```
 Salesforce ─┐
 TOTVS ──────┼─(carga da TI)─► Banco da Consigaz ─► API ─► Site (navegador / celular)
 RH / folha ─┘                 schema entrada        │
                               schema plataforma ◄───┘ (aprovações, regras, auditoria)
```

| Peça | O que é | Onde está |
|---|---|---|
| Frontend | Next.js 16 + React 19 + TypeScript. Gerado como site estático (`npm run build` cria `frontend/out`) | `frontend/` |
| Motor de cálculo | Regras de comissão em TypeScript (Comercial, Pós-Vendas, Revenda e Licitações), com 67 testes e casos reais | `frontend/src/engine/` |
| Backend | .NET 9 (C#, ASP.NET Core): API, login, sessão, permissões, escopo por perfil, carga automática | `backend/src/ConsigazComissoes.Api/` |
| Testes do backend | 35 testes (escopo, permissões, senha, sessão, carga do Datasul e do RH) | `backend/tests/` |
| Configuração do site | `config.json` ao lado do `index.html` (o backend gera um padrão se não houver) | `frontend/public/config.json.exemplo` |
| API | Rotas em `/api` | `docs/api.yaml` |
| Contrato de dados | Tabelas de entrada | `sql/postgres`, `docs/Contrato de dados - Consigaz Comissões.xlsx` |
| Carga do Datasul | Somente leitura, por API da TI, ODBC ou arquivo; agendada dentro do backend | `backend/src/ConsigazComissoes.Api/Carga/`, `backend/CARGA-DATASUL.md` |

O motor de cálculo não sabe de onde vêm os dados. Para trocar o simulador pelos dados reais, basta alimentar as tabelas de entrada e mudar o `config.json`. As regras, as telas e os relatórios continuam os mesmos.

## 1b. Ligar no banco: só os endereços

O servidor lê cada informação do lugar indicado em **`ligacao.json`**. Para ligar na base da Consigaz, basta trocar o lado direito de cada linha pelo nome da tabela ou view de vocês:

```json
"tabelas": { "ordens_servico": "totvs.vw_esos0301", "captacoes": "sf.vw_clientes_captados" },
"colunas": { "ordens_servico": { "numero": "nr_ordem", "data_conclusao": "dt_conclusao_servico" } }
```

- Em `colunas`, informe só as colunas cujo nome for diferente: o nome esperado fica à esquerda e o nome na base de vocês, à direita.
- Deixe `""` no que ainda não existe; a plataforma segue sem essa informação.
- A conexão com o banco fica na variável do servidor `DB_URL` (PostgreSQL).
- Depois de trocar, reinicie o servidor. Não é preciso mudar nenhum código.

Os nomes esperados de cada coluna estão no contrato de dados. A opção de criar as tabelas do schema `entrada` (item 2) continua valendo para quem preferir copiar os dados.

## 1d. Carga automática do Datasul e das planilhas

O servidor tem a carga embutida (`Carga/`, detalhes em `backend/CARGA-DATASUL.md`). Com `ETL_AUTOMATICO=1`:

| O quê | De onde | Para onde | Quando |
|---|---|---|---|
| Pessoas, bases, equipes e representantes | Datasul `ext-repres`, `repres`, `estabelec` (API da TI ou ODBC, só leitura) | `entrada.profissionais`, `bases`, `equipes`, `representantes`, `regionais` | A cada `ETL_INTERVALO_MINUTOS` (padrão 60) |
| Vendas da Revenda (relatório ESFT0015) | Datasul `it-nota-fisc` + `nota-fiscal` | `entrada.vendas_revenda` | Mês corrente a cada rodada; nos dias 1 a 10 também o mês anterior |
| Ordens de serviço (ESOS0301) concluídas no mês | Datasul `es-ord-servico` + `es-it-ordem-servico` (ems2esp), descrição do item em `item` e representante do cliente em `emitente` (mgcad) | `entrada.ordens_servico` | Mesmo calendário das vendas |
| Acordos (ESOS0306) ligados a essas OS | Datasul `es-acordo-comercial-servico` (ems2esp) | `entrada.acordos` | Mesmo calendário |
| Quem está ativo, matrícula e e-mail | Quadro RH da folha (.xlsx) ou lista do RH (.csv) em `ETL_LISTA_RH` | entra na carga das pessoas | A cada rodada |
| Contratos de Licitações | Planilha mensal (.xlsx) na pasta `ETL_PASTA_LICITACAO` | `entrada.licitacao_mes` e `licitacao_contratos` | Quando um arquivo novo ou alterado aparece na pasta |

Fonte do Datasul (`DATASUL_FONTE`): **api** (recomendado pela TI) recebe `{nome, banco, sql}` em `DATASUL_API_URL` com `DATASUL_API_TOKEN` e devolve as linhas; **odbc** usa o driver do OpenEdge (Progress/DataDirect) no servidor e um DSN por banco lógico (`DATASUL_ODBC_MGCAD`, `DATASUL_ODBC_EMS2ESP`, `DATASUL_ODBC_EMS2MOV`) com usuário só de leitura. As consultas são somente SELECT (a carga recusa qualquer outro comando) e as colunas foram conferidas no catálogo do Datasul em 09/12/2026.

Situações conferidas no fonte do Datasul: OS 7 = Atendida, 16 = Executada, 10 = Cancelada; acordo 1 = Não efetivada, 2 = Normal, 3 = Cancelada. Acordo só conta como **Atendido** quando está Normal e a OS dele foi atendida (a data é a da conclusão da OS). Continuam com a TI (Salesforce ou tabela): captações, ocorrências, peças e o faturamento/lucro bruto do Pós-Vendas.

O que o Datasul não tem e entra por tabela ou pela tela de importação do administrador: regionais (em `carga.json`), matriz de metas e margem da Controladoria da Revenda (`revenda_metas`), equipe da Revenda (`revenda_equipe`), metas individuais (`revenda_metas_consultor`), lançamentos do supervisor (`revenda_lancamentos`), equipe de Licitações (`licitacao_equipe`) e o DSR por localidade (`dsr_localidade`).

## 1c. A "foto" de cada leitura (staging imutável, especificação §3.2)

Os dados de origem mudam depois do fechamento: uma OS é corrigida, a data de uma nota muda, um cadastro é alterado. Para que cada comissão paga continue explicável, o servidor guarda uma cópia de cada leitura.

**Como funciona**

1. O servidor lê as tabelas e views de entrada (Salesforce, TOTVS e RH) e monta o conjunto de dados.
2. Calcula o hash SHA-256 do conteúdo, que funciona como impressão digital.
3. Se o hash for diferente do da última leitura, grava um registro em `plataforma.cargas`. Leituras sem mudança não geram registro novo.
4. Ficam as últimas **400** cargas (variável `RETENCAO_CARGAS`). As mais antigas são apagadas automaticamente.

**Tabela** (criada por `02_plataforma.sql`)

| Coluna | Conteúdo |
|---|---|
| `id` | Sequencial |
| `hash` | SHA-256 do conteúdo (64 caracteres) |
| `linhas` | Total de linhas lidas |
| `dados` | Conteúdo completo da leitura (JSON) |
| `lida_em` | Data e hora da leitura |

**Consulta e conferência**

- `GET /api/cargas` lista as últimas 100 cargas: id, hash, linhas e data.
- `GET /api/cargas/{id}` devolve o conteúdo de uma carga.
- As duas rotas exigem sessão. Sem login, a resposta é 401.
- Na tela do ADM (Integrações → Fotos das cargas), o navegador recalcula o SHA-256 e mostra se a carga está íntegra ou foi alterada.
- Dá para recalcular as comissões com uma carga antiga, comparar com o resultado atual e exportar a comparação em Excel.

**Para a TI:** não exige nada além do banco da plataforma. O espaço ocupado depende do volume de cada carga multiplicado pela retenção; se for preciso, reduza `RETENCAO_CARGAS`. Os dados guardados são os mesmos que a plataforma já usa para calcular, com o mesmo controle de acesso.

## 2. O que a TI precisa fazer

1. **Banco:** executar `sql/postgres/01_entrada.sql` e `02_plataforma.sql` (ou deixar o backend criar na partida).
2. **Carga:** alimentar as tabelas do schema `entrada` a partir do Salesforce, do TOTVS e do RH, por view, ETL, API ou arquivo agendado. As regras de frequência, histórico e chaves de ligação estão na aba "Regras de carga" do contrato de dados. Para testar antes da carga real, use `sql/exemplo/03_carga_exemplo.sql` (só PostgreSQL) ou os CSV de `integracao/exemplo-csv/`, que têm dados fictícios.
3. **Usuário de banco da plataforma:** SELECT no schema `entrada`; SELECT e INSERT em `plataforma.eventos`; SELECT, INSERT e DELETE em `plataforma.cargas`; SELECT em `plataforma.usuarios`. Com a carga automática ligada, também INSERT, UPDATE e DELETE nas tabelas de `entrada` que ela grava. Com `PREPARAR_BANCO=1`, permissão de criar tabelas (ou a TI roda os scripts uma vez e usa `PREPARAR_BANCO=0`).
4. **API e site:** escolher uma das opções abaixo.
5. **Login:** escolher entre senha local, SSO por cabeçalho ou a integração da própria TI com AD / Microsoft Entra (seção 5).
6. **Revenda:** as vendas (ESFT0015) já vêm pela carga automática do Datasul (seção 1d; mapa em `docs/mapa-totvs-revenda.md`). O **Representante 2** (carteira do consultor) vem de `ext-emitente."cod-repres-capta"` (banco ems2esp), achado no Datasul em 09/12/2026. Falta a origem da **classe do cliente**. Metas, margem, equipe e lançamentos manuais entram pelas tabelas `revenda_*` ou pela tela de importação. Sem esses dados, a tela da Revenda mostra avisos dizendo exatamente o que falta e não soma nada por palpite.
7. **Licitações:** a área salva a planilha mensal de comissões em .xlsx na pasta `ETL_PASTA_LICITACAO`; o servidor carrega sozinho. Quem recebe (analista, assistente, supervisora) vem de `licitacao_equipe`.
8. **Quadro RH:** todos os módulos geram o Quadro RH no mesmo layout da Folha (Empresa, Estab., Localidade, Matrícula, Nome, Admissão, Cargo, Centro de custo, Valor, % DSR, Valor DSR, Total a receber).

## 3. Opções de hospedagem

**A. Contêiner (o mais rápido)**

```
docker build -t consigaz-performance .
docker run -d -p 8080:8080 \
  -e DB_URL="postgres://usuario:senha@servidor:5432/comissoes" \
  -e SEGREDO_SESSAO="texto-longo-aleatorio" consigaz-performance
```

Para subir uma homologação completa, com o banco e os dados de exemplo, use `docker compose up -d` e abra http://localhost:8080.

**B. Servidor Windows ou Linux com .NET 9**

```
cd frontend && npm ci && npm test && npm run build                  # gera frontend/out
cd ../backend && dotnet run --project tests/ConsigazComissoes.Testes  # testes
dotnet publish src/ConsigazComissoes.Api -c Release -o /srv/comissoes
copie frontend/out para /srv/comissoes/wwwroot
ajuste as variáveis de backend/.env.exemplo no serviço (DB_URL, SEGREDO_SESSAO...)
dotnet /srv/comissoes/ConsigazComissoes.Api.dll    # como serviço: IIS (ASP.NET Core Module), systemd ou ECS
```

Na AWS: imagem do `Dockerfile` no ECS/Fargate (ou EC2) e PostgreSQL no RDS, região sa-east-1.

**C. Outra tecnologia (.NET, Java etc.)**

Sirva a pasta `frontend/out` como site estático e implemente as quatro rotas de `docs/api.yaml` no padrão da TI. O arquivo `Dados/Dataset.cs` mostra o mapeamento campo a campo das tabelas para o JSON.

## 4. `config.json` em produção

```json
{
  "fonte": "api",
  "apiUrl": "./api",
  "aoVivo": "api",
  "intervaloSegundos": 5,
  "hoje": "",
  "modulos": ["COM"],
  "login": "api",
  "faixa": ""
}
```

| Campo | Valores |
|---|---|
| `fonte` | `simulador` (demonstração) ou `api` (dados reais) |
| `apiUrl` | Endereço da API. `./api` quando site e API estão no mesmo servidor |
| `aoVivo` | `api`: consulta a cada N segundos, sem serviço extra. `supabase`: Realtime. `local`: só o próprio navegador |
| `modulos` | `["COM"]` agora; `["COM","PV"]` quando o Pós-Vendas for liberado |
| `login` | `microsoft` (conta da empresa, sem senha), `api` (e-mail e senha no servidor) ou `demo` (senha única de teste). Com o servidor de referência, vira `microsoft` sozinho quando as variáveis `MS_*` estão preenchidas |
| `faixa` | Texto de aviso no topo, por exemplo "HOMOLOGAÇÃO". Vazio = sem faixa |

Com o servidor de referência, o `config.json` é opcional: se ele não existir, o servidor entrega a configuração de produção a partir das variáveis de ambiente.

## 5. Login e permissões

**Padrão: conta Microsoft da empresa, sem senha.** A pessoa clica em "Entrar com a conta Microsoft da empresa". Se já estiver logada no Windows ou no Office, entra direto; senão, faz o login na tela da própria Microsoft. A plataforma recebe o e-mail corporativo e acha a pessoa no cadastro do RH (`entrada.profissionais.email`). Quem não está no cadastro não entra. Quem sai da empresa perde o acesso junto com a conta Microsoft.

**Cadastro do aplicativo no Microsoft Entra (cerca de 5 minutos, feito pela TI):**

1. Entre em https://entra.microsoft.com → **Aplicativos → Registros de aplicativo → Novo registro**.
2. Nome: `Consigaz Comissões`. Tipos de conta: **somente contas deste diretório organizacional**.
3. URI de redirecionamento: plataforma **Web**, endereço `https://<endereço da plataforma>/api/entrar/microsoft/retorno`.
4. Em **Certificados e segredos → Novo segredo do cliente**, copie o **valor** do segredo.
5. Na tela **Visão geral**, copie o **ID do diretório (locatário)** e o **ID do aplicativo (cliente)**.
6. Preencha no servidor: `MS_TENANT_ID`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET` e `URL_PUBLICA`. Não é preciso mudar mais nada: a tela de entrada passa a mostrar o botão da Microsoft.

As permissões são as padrão do registro (`openid`, `profile`, `email`). A plataforma não lê caixa de e-mail nem arquivos.

**Outras formas (contingência ou homologação):**

- **Senha local:** `dotnet ConsigazComissoes.Api.dll usuario <matrícula> <login> <senha>` grava em `plataforma.usuarios` com hash scrypt. Serve para homologação.
- **SSO por cabeçalho:** com o site atrás do IIS (autenticação Windows), do Azure App Service ou de um proxy de SSO, defina `CABECALHO_SSO` com o nome do cabeçalho que traz o e-mail. A plataforma encontra a matrícula pelo e-mail no cadastro (`profissionais`, conforme o `ligacao.json`). **Atenção:** só use com o servidor acessível exclusivamente pelo proxy, que deve sobrescrever esse cabeçalho; se alguém chegar direto ao servidor, poderia enviá-lo por conta própria.
- **Perfis:** saem do campo `cargo` de `entrada.profissionais` (consultor, supervisor, regional, gg, presidente, admin). As telas e os menus de cada perfil já estão prontos.
- **Sessão:** cookie HttpOnly e SameSite assinado (HMAC-SHA256), com validade de 12 horas conferida no servidor. `SEGREDO_SESSAO` é obrigatório em produção (32+ caracteres aleatórios).
- **Acesso à API:** tudo em `/api` exige sessão, menos `/saude`, `/login` e o login Microsoft. Profissional desligado no cadastro perde o acesso na hora, mesmo com sessão aberta.
- **Quem pode o quê (conferido no servidor, em `Regras/Permissoes.cs`):**

| Ação | Quem pode |
|---|---|
| Contestar lançamento | O próprio consultor (só os seus) e gestores |
| Aprovar etapa supervisor | Só o supervisor da equipe |
| Aprovar etapa regional / devolver | Só o gerente regional da equipe |
| Aprovar etapa geral / devolver | Só o gerente geral do módulo |
| Informar % de ocorrências | Supervisor da equipe, regional, GG |
| Responder contestação, lançar ajuste | Supervisor, regional, GG, ADM |
| Enviar ao RH, confirmar pagamento | GG e ADM |
| Reabrir fechamento, mudar regras, importar arquivo | Só ADM |
| Ver e abrir as fotos das cargas | Só ADM |

  O autor de cada evento é gravado a partir da sessão, nunca do que o navegador envia. A tabela `plataforma.eventos` tem gatilho que impede alteração e exclusão (trilha de auditoria).
- **Outras proteções já prontas:** limite de tentativas de login (10 por usuário e 50 por IP a cada 15 minutos), POST só com JSON e da mesma origem (contra requisição forjada), cabeçalhos de segurança (`X-Frame-Options`, `CSP frame-ancestors`, `nosniff`, `Referrer-Policy`), mensagens de erro sem detalhes internos.

## 6. Segurança: o que ainda falta para produção

| Item | Situação |
|---|---|
| Rede | Manter a plataforma na rede interna ou atrás do SSO corporativo |
| Filtro no servidor | **Feito (v1.11).** `Regras/Escopo.cs` recorta `/api/dataset` e `/api/eventos` pela sessão: presidente, gerente geral e ADM recebem tudo; gerente regional, só a própria regional; supervisor e consultor, só a própria base; Licitações, só quem está na equipe. E-mail de colegas não vai. Ajustes e contestações de colegas não vão para o consultor |
| Cabeçalhos | **Feito.** CSP restrita (só o próprio servidor), HSTS com HTTPS, `X-Frame-Options: DENY`, `nosniff`. POST só com JSON e da mesma origem (CSRF) |
| SSO por cabeçalho | **Feito.** `CABECALHO_SSO` só é aceito vindo dos IPs de `SSO_PROXY_IPS` (padrão: a própria máquina); direto da internet o cabeçalho é ignorado |
| Login | Senha com scrypt, limite de tentativas por usuário e IP, mesma resposta para usuário inexistente; sessão em cookie HttpOnly assinado (HMAC) de 12 h, conferida a cada pedido, inclusive se a pessoa foi desligada |
| Residual | Uma importação manual feita pelo ADM (tela de importação) vai como evento para todos os logados; use a carga do banco como caminho principal |
| Encerrar sessão no servidor | Sair apaga o cookie; um cookie copiado continua valendo até as 12 horas. Se a TI exigir revogação imediata, guardar as sessões numa tabela |
| Proxy reverso | Se houver balanceador, configurar `x-forwarded-for` e `x-forwarded-proto` (limite por IP e cookie Secure dependem deles) |
| HTTPS | Obrigatório. O cookie recebe o atributo Secure quando o proxy informa `x-forwarded-proto: https` |
| LGPD | CPF de pessoa física e remuneração: definir mascaramento e retenção junto com a TI |

## 7. Validação antes de ligar

1. `GET /api/saude` deve responder `ok: true`.
2. Entre como presidente e confira o total do mês com o fechamento em planilha.
3. Rode um mês já fechado, compare com o que foi pago e trate as diferenças. A tela de Exceções mostra os motivos.
4. Um supervisor aprova num aparelho e o painel do presidente atualiza em até `intervaloSegundos` segundos.

Esse fluxo foi testado de ponta a ponta com PostgreSQL 16. Na migração para .NET, todas as respostas da API (login, dados por perfil, eventos, permissões) e a carga do Datasul e de Licitações foram comparadas com a versão anterior, linha a linha: idênticas.

## Segurança (v2.2)
- `SEGREDO_SESSAO` com menos de 32 caracteres (ou o texto de exemplo): o servidor não sobe.
- `SSO_PROXY_IPS`: só os IPs do proxy. O proxy deve apagar/sobrescrever o cabeçalho de SSO vindo do usuário. Recomendado `SSO_SEGREDO_PROXY`.
- Login Microsoft: `MICROSOFT_TENANT` = ID do tenant da Consigaz; o e-mail vem do `preferred_username`/`upn`.
- Limites: 60 ações por minuto por pessoa; evento até 20 KB; planilha até 50 MB descompactada.
- Supervisor e regional só lançam ajuste, contestam e respondem contestação da própria equipe/regional.
