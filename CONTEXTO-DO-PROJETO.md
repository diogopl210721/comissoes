# Consigaz Comissões · briefing técnico

Documento de referência do projeto. Leia antes de qualquer alteração.

## 1. Objetivo

Hoje as comissões são apuradas em planilhas manuais. A plataforma substitui esse processo, e o cálculo sai direto dos sistemas de origem:

- **Salesforce:** vendas, captações, transferências e indicações.
- **TOTVS Datasul:** ordens de serviço (ESOS0301/0306), acordos, representantes (ESCD0114) e faturamento.

O sistema faz quatro coisas:

1. Calcula a comissão de cada profissional, com a memória de cálculo de cada valor.
2. Impede pagamento em duplicidade e bloqueia lançamentos inconsistentes.
3. Conduz a aprovação: supervisor → gerente regional → gerente geral → fechamento congelado.
4. Mostra a cada perfil apenas o que lhe cabe.

O sistema será apresentado à diretoria como protótipo funcional (v1), com integrações simuladas e dados fictícios. A TI conectará as fontes reais depois.

## 2. Escopo da fase 1

- **Comercial:** ativo.
- **Pós-Vendas:** ativo (regras do aditivo; itens divergentes do fechamento real marcados "a confirmar"). Módulos visíveis definidos em `config.json` (`modulos`).
- **Gratificação trimestral:** fora da fase 1.

## 2b. Novidades da versão 1.2

- **Pós-Vendas ligado de novo.** As regras do aditivo que diferem do fechamento real ficam marcadas "a confirmar".
- **Indicador "Dá pra ganhar mais este mês"** na tela do consultor. Mostra o quanto ele recebe se concluir a instalação pendente, informar a NF, pegar a assinatura do contrato ou chegar aos prêmios de meta e de granel. No Pós-Vendas, mostra a próxima faixa de lucro bruto e as ocorrências no prazo.
- **Regra da central e da nova instalação** (especificação §4.2).
- **Acordos ESOS0306** (§4.7).
- **Reativação de 20%** (aditivo 2.2.2).
- **Planilha curta para a TI:** "O que a TI precisa fornecer".
- **Checklist dos três arquivos contra a plataforma:** é o documento de controle do que ainda falta.

## 2c. Novidades da versão 1.3

- **Motor:**
  - posições por equipe e mês;
  - DSR por localidade;
  - segmento Condomínio pelo nome do cliente;
  - conflito ESCD × quadro;
  - transferência entre equipes;
  - busca do equipamento dos transferidos nas Matrizes anteriores;
  - captação única por endereço, somada quando a OS confirma;
  - carga do livro atual (o que já foi pago);
  - condições do aditivo do Pós-Vendas.
- **Fluxo:**
  - o supervisor informa o % de ocorrências no prazo;
  - contestação de lançamentos;
  - confirmação de pagamento pelo RH;
  - ajustes e estornos sem editar o histórico.
- **Relatórios:**
  - transferidos ao Pós-Vendas;
  - pagamentos a receber (2ª parcela);
  - conciliação mensal;
  - planilha da equipe no layout do modelo;
  - abas "Não considerados" e "Alertas" no fechamento.
- **Testes:** 36 testes do motor.

## 2e. Novidades da versão 1.9 (09/12/2026: pronto para ligar no real)

- **Liga sozinho:** `PREPARAR_BANCO` cria as tabelas que faltam na partida; `ETL_AUTOMATICO` lê o Datasul de hora em hora dentro do servidor; `GET /api/diagnostico` e a tela Integrações mostram a situação de cada tabela. Uma tabela com erro não derruba as outras.
- **Revenda real:** tabelas `revenda_equipe`, `revenda_metas`, `revenda_metas_consultor`, `revenda_lancamentos`; tela com seletor de mês e base; vasilhame do supervisor automático pelo preço unitário; faixa escolhida por indicador (R22); avisos do que falta em vez de palpite.
- **Licitações real:** equipe em `licitacao_equipe`, DSR por pessoa, planilha mensal carregada de uma pasta.
- **Quadro RH no layout da Folha** em todos os Excel (Valor, % DSR, Valor DSR, Total a receber).
- **Quadro RH da folha como lista do RH** na carga do Datasul (ligação pelo nome; matrícula se repete entre empresas).
- **Textos de simulação** só aparecem no simulador.
- **Minha comissão · Revenda e Licitações:** quem está na equipe (código do representante ou matrícula) vê o próprio extrato: total, componentes, DSR, memória, volume por produto e tipo de loja e de onde veio cada unidade, cliente a cliente; Licitações mostra os contratos do mês.
- **Dados a completar (ADM):** Representante 2 por cliente, equipe da Revenda, metas e margem, DSR por localidade e equipe de Licitações. Evento `completar` (só ADM, em `server/permissoes.js`), guardado em `ds.manual`; a fonte sempre vence (`rep2Efetivo`, `equipeRevendaBase`, `dsrComManual`).
- **Correção:** a lista de meses era calculada antes de ler a data de hoje; no modo real, a partir de dezembro, a tela quebrava antes do login. Agora é calculada na hora (`compsAtuais`).
- **Testes:** 94.

## 2f. v1.11 (09/12, madrugada): segurança e Datasul real

- **Escopo por perfil no servidor** (`server/escopo.js`): cada sessão recebe só a sua parte do dataset e dos eventos. Antes, qualquer login recebia a empresa inteira.
- **Cabeçalhos:** CSP, HSTS; SSO por cabeçalho só via proxy (`SSO_PROXY_IPS`).
- **Datasul real (conector QualiOps, 09/12):** as 4 consultas da carga rodaram sem erro (ext-repres, repres, estabelec, it-nota-fisc+nota-fiscal). Canoas é cod-estabel 6. Itens podem vir em minúsculo (a carga já converte). Canal: 999 (ex.: CONSIGAZ RS, transferência) e 0 são a maioria; virou a pendência R24.
- **Representante 2 achado:** `ext-emitente."cod-repres-capta"` (ems2esp). A carga automática já preenche `cod_rep2` (pendência R25: Fábio confirma).
- **OS e acordos do Datasul (v1.13):** carga automática de `es-ord-servico`/`es-it-ordem-servico` (ESOS0301) e `es-acordo-comercial-servico` (ESOS0306), conferida no banco real e no fonte dos relatórios.
- **Testes:** 101.

## 2d. Login

O login é com a **conta Microsoft da empresa**, sem senha. A pessoa entra com o e-mail corporativo e a plataforma a encontra no cadastro do RH. Para ligar, a TI cadastra o aplicativo no Microsoft Entra (passo a passo em `docs/IMPLANTACAO-TI.md`, seção 5) e preenche 4 variáveis no servidor.

## 3. Perfis e permissões

| Perfil | Menu | Escopo |
|---|---|---|
| Consultor | Início, Minhas vendas, Meu extrato (Excel e PDF), Minha evolução | Só os próprios dados |
| Supervisor | Painel, Comercial, Profissionais, Comissões, Aprovações, Exceções, Relatórios | A própria equipe |
| Gerente regional | Igual ao supervisor | As bases da regional |
| Gerente geral | Igual ao supervisor, mais Enviar ao RH (demonstrativo) | Todas as bases |
| Presidente / Diretor | Painel, Comercial, Profissionais, Comissões, Relatórios | Todas as bases. Somente leitura, com visão por Brasil, estado, regional, base ou consultor |
| ADM | Tudo, mais o grupo "Simulação": Integrações, Salesforce e TOTVS simulados, Planilha × Plataforma, Administração e Modo TV | Operador da demonstração: é o único que lança dados nos simuladores |

O menu de cada perfil é definido em `useMenu` (`src/ui/Layout.tsx`). As rotas que não estão no menu são bloqueadas em `App.tsx`.

## 4. Regras do Comercial

Os parâmetros ficam em `PARAMS_PADRAO.com` (`src/engine/regras.ts`). As regras são versionadas por competência e alteradas em Administração › Regras, que tem simulação de impacto antes de salvar.

| Regra | Parâmetro |
|---|---|
| Captação | Fator base 0,35. Se o kg for maior que 1.000 e o giro menor que 0,7, o valor cai 50%. Adicional de condomínio e demais: completa R$ 400 e R$ 250; reduzida R$ 200 e R$ 125. Outra linha com giro baixo: R$ 0 |
| Transferidos | R$ 0,25 por kg |
| Prêmio meta | A partir de 3.000 kg: kg ÷ 3.000 × R$ 500 |
| Prêmio granel | R$ 100 por captação granel, a partir de 5 |
| Peças e serviços | 20% (cheio) ou 10% (reduzido), até 5 parcelas. Desconto acima de 20% não gera comissão (**aguardando confirmação**) |
| Supervisor | 40% sobre a comissão da equipe, mais 20% sobre peças, mais bônus de R$ 1.000 se as ocorrências no prazo forem 93% ou mais |
| DSR | Dias de descanso do mês seguinte ÷ dias úteis (automático, com opção manual) |

Anti-duplicidade: a chave é o endereço normalizado mais o cliente e a parcela, registrada no livro de lançamentos. Classificação de cada lançamento: liberado, atenção ou bloqueado. Bloqueado não entra no total e impede a aprovação.

## 5. Pós-Vendas (fase 2): regras do aditivo

As regras já foram recebidas da diretoria e serão cadastradas quando o módulo for ligado:

- **Faixas de lucro bruto:** 90%, 95%, 100%, 105% e 110%, que pagam R$ 2.000, R$ 2.500, R$ 3.000, R$ 3.500 e R$ 4.000.
- **Ocorrências no prazo:** mínimo de 96%.
- **Reativação:** 12%, ou 20% para clientes com 5.000 kg/mês ou mais e para condomínios.
- **Percentuais:**
  - consumo extra 12%;
  - fidelizações 10%;
  - retirada de inativos 2%;
  - indicação 8%;
  - peças 20% e 10%.
- **Pendência:** o fechamento real de out/2026 (R$ 4.500 com 127,61% e 95,29%) não bate com o aditivo, que daria R$ 3.970,42. É preciso validar com a diretoria antes de ligar o módulo.

## 6. Arquitetura

| Camada | Arquivos | Notas |
|---|---|---|
| Motor | `src/engine/*` | TypeScript puro, sem React. Uma função por regra (`calculos.ts`) e a orquestração por competência (`motor.ts`). Pode ser exposto como API para o CRM |
| Testes | `src/engine/calculos.test.ts` | 36 casos (Comercial, Pós-Vendas, motor e regras da especificação) |
| Dados | `src/sim/seed.ts` | Gerador determinístico (semente fixa) com 12 meses, 4 bases (Barueri-SP, Araucária-PR, Porto Belo-SC, Canoas-RS) e 2 regionais. Inclui situações de teste: duplicidade, divergência, venda sem NF, vendedor sem matrícula, OS aberta |
| Estado | `src/eventos.ts`, `src/store.tsx` | Event sourcing: o estado é a semente mais os eventos aplicados em ordem. Transporte local (BroadcastChannel) ou Supabase (tabela `cgp_eventos` e Realtime) |
| Telas | `src/pages/*`, `src/ui/*` | Roteamento por hash com parâmetros (`comercial?base=ara`, `comissoes?cls=bloqueado`) e filtro global de período |
| Relatórios | `src/relatorios/excel.ts`, `montar.ts` | ExcelJS com logo, cabeçalho, formatos R$ e kg, totais por `SUBTOTAL`, filtro e impressão. PDF por layout de impressão |

**Período:** Mês, Trimestre, Ano e Tudo são oficiais (soma dos fechamentos mensais). Hoje, 7 dias e Personalizado mostram a produção pela data do lançamento.

**Relatórios disponíveis:**

- Fechamento completo (Resumo por base, Consultores, Supervisores e Lançamentos).
- Extrato por profissional.
- Quadro para a folha (uma aba por filial).
- Relatório executivo em PDF.
- Extrato individual do consultor (Excel e PDF).
- Livro de comissões.

## 7. Implantação na Consigaz

A plataforma não depende do GitHub nem do Supabase. O `config.json`, lido em tempo de execução, troca o simulador pelos dados reais (`fonte: "api"`). Para ligar, a TI:

1. cria as tabelas do contrato de dados (`sql/postgres` ou `sql/sqlserver`);
2. alimenta o schema `entrada` a partir do Salesforce, do TOTVS e do RH;
3. sobe o servidor de referência (`server/`, Docker ou Node) ou implementa as quatro rotas de `docs/api.yaml`.

O guia completo está em `docs/IMPLANTACAO-TI.md`. O fluxo foi testado de ponta a ponta com PostgreSQL: dados, login, aprovação e atualização entre aparelhos.

## 7b. Publicação da demonstração

1. **Supabase**, num projeto da região São Paulo:
   - Executar `sql/cgp_eventos.sql`.
   - Preencher `SUPABASE.url` e `SUPABASE.chave` (chave publicável) em `src/eventos.ts`.
   - Definir `ativo: true`.
2. **GitHub:**
   - Criar o repositório `consigaz-performance` e enviar o código para a branch `main`.
   - Ativar Pages com a origem "GitHub Actions". O workflow roda os testes, faz o build e publica.
3. **Validação:**
   - Abrir o link em dois aparelhos.
   - No ADM, lançar uma captação no Salesforce simulado e concluir a OS no TOTVS simulado.
   - Conferir o aviso no consultor e o feed no painel da diretoria.

## 8. Roadmap pós-aprovação

1. Autenticação corporativa (Supabase Auth com SSO) e RLS por perfil e escopo.
2. Conectores reais: API do Salesforce e conector do TOTVS na rede interna, no lugar dos simuladores.
3. Persistência dos fechamentos aprovados e integração com a folha (RH).
4. Confirmar as regras do Pós-Vendas (faixas e mínimo de ocorrências) com o fechamento real.
5. Expor o motor como serviço para o CRM da TI.

## 9. Divergências detectadas no modelo atual em planilha

A plataforma previne estes problemas, que foram encontrados nas planilhas de referência:

1. `#REF!` em M32:M51 zera a comissão de peças e serviços.
2. As abas CONSULTOR 2 a 4 usam a coluna P em vez da U em Q14:Q28, então a diferença de assinatura paga R$ 0.
3. O adicional de outra linha com giro baixo é pago.
4. A conferência em T14:T28 divide pela coluna errada e mostra um falso "ERRO".
5. Os transferidos excluem o B60000 do intervalo pesquisado.
6. Faltam P13 e P20 recarregáveis na tabela.
7. Há `#DIV/0!` em O29.
8. O bônus devolve o texto "0".
9. Novos Contratos soma uma única célula.
10. Fechamento_02_26 recalcula o lucro bruto e dá uma diferença de R$ 99.298,27.
11. DSR e lucro bruto são digitados à mão.

A tela "Planilha × Plataforma" (só ADM) reproduz essa comparação.


### v1.16 (10/12/2026, noite) · teste com dados reais de nov/2026
Rodado o motor da Revenda com as vendas reais de Canoas (Datasul, só leitura, 98 linhas, R$ 9,3 mi), sem gravar dado real no projeto. Dois ajustes: supervisor sem matriz de metas não recebe mais o piso da tabela (fica "aguardando a matriz de metas"); taxas por unidade aparecem com todas as casas (R$ 0,055) para a conta do extrato fechar. Achado para confirmar com o Fábio (R26): os itens PA9002, PA9004 e PA9005 (botijão P13, P20 e P45, conforme o cadastro de itens) somaram 78 mil unidades em nov/2026 nos canais 902/903 e hoje ficam fora do cálculo; entram como vasilhame?

### v1.17 (10/12/2026)
Todas as consultas da carga automática foram rodadas no Datasul real. A das ordens de serviço travava após 1.450 linhas (endereço maior que a largura da coluna); texto livre agora vai com SUBSTR. Conferido: OS de nov/2026 em Araucária e Canoas leem inteiras (4.684 linhas).

### v2.0 (15/12/2026) · migração para o padrão da TI
Pedido do Ali (diretor da TI, reunião de 14/12): backend em .NET 9, frontend em Next.js, banco PostgreSQL, leitura por API.
- **Frontend:** `frontend/` em Next.js 16 + React 19, gerado como site estático (`frontend/out`). Telas e motor de cálculo em TypeScript foram mantidos (67 testes). Pasta `src/pages` virou `src/telas` (o Next.js reserva "pages").
- **Backend:** `backend/` em .NET 9 (C#). API, login local (senhas antigas continuam valendo: mesmo scrypt), login Microsoft, sessão (cookies antigos continuam válidos), permissões, escopo por perfil, foto de cada carga, carga automática do Datasul (fontes `api`, `odbc` e `arquivo`), RH por arquivo ou API, planilha de Licitações. 35 testes.
- **Comparação com a versão anterior (Node):** mesmas respostas em todas as rotas para admin, presidente, consultor e analista (login, dataset por perfil, eventos, permissões, CSRF, sessão) e mesmas tabelas gravadas pela carga do Datasul e de Licitações. As telas foram abertas em computador e celular com todos esses perfis, sem erro.
- Removidos: servidor Node (`server/`) e o suporte a SQL Server (a TI escolheu PostgreSQL).
- Pendente: contrato final da API de integração da TI (`FonteApi` usa um contrato provisório) e da API do RH.

### v2.1 (15/12/2026) · RH lido do TOTVS e mapa do Salesforce
- **RH:** o conector QualiOps lê o RH do TOTVS (HCM, `pub.funcionario`): 2.441 ativos. O sistema lê só matrícula, nome, estabelecimento e datas (`RH_FONTE=datasul`). E-mail não é liberado para leitura (restrição do RH).
- **Salesforce:** não há conexão no QualiOps. No TOTVS: ocorrências espelhadas em `es-ocorrencia` (classificação 12 = Pós-Vendas), mas sem a data de fechamento (o atendimento é fechado no Salesforce); `es-contrato-comodato` parado desde 2013; `es-proposta` com 14 registros de teste; `es-contrato-cliente` sem vendedor. Captações, peças, prospects e o fechamento das ocorrências ficam só no Salesforce: dependem da API da TI.
- **Aditivo do Pós-Vendas (consultor, 17/11/2025):** confere com o sistema em todos os percentuais, exceto o mínimo de ocorrências no prazo: contrato 96%, sistema 92% (comentário do supervisor na planilha de out/2026). A confirmar com o Jeferson e o Wantuil. Falta o Anexo I (Tabelas 1 e 2).
