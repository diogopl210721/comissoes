# Consigaz Performance · guia de implantação para a TI

Este guia mostra como colocar a plataforma no banco e na hospedagem da Consigaz. Hoje ela roda como demonstração (GitHub Pages + Supabase, com simuladores). Nada do que segue depende desses serviços.

## 1. Como a plataforma é montada

```
 Salesforce ─┐
 TOTVS ──────┼─(carga da TI)─► Banco da Consigaz ─► API ─► Site (navegador / celular)
 RH / folha ─┘                 schema entrada        │
                               schema plataforma ◄───┘ (aprovações, regras, auditoria)
```

| Peça | O que é | Onde está |
|---|---|---|
| Site | Um único `index.html`, gerado por `npm run build`. Pode ser servido por qualquer servidor web (IIS, Nginx, Apache) ou pelo próprio servidor de referência | `dist/` |
| Configuração | `config.json` ao lado do `index.html`. A TI edita esse arquivo sem gerar o site de novo | `public/config.json.exemplo` |
| API | Quatro rotas: `/saude`, `/dataset`, `/eventos` e `/login` | `docs/api.yaml` |
| Servidor de referência | Implementação pronta da API em Node.js 20, compatível com PostgreSQL e SQL Server | `server/` |
| Contrato de dados | Tabelas de entrada que a TI alimenta | `sql/postgres`, `sql/sqlserver`, `docs/Contrato de dados - Consigaz Performance.xlsx` |
| Motor de cálculo | Regras de comissão em TypeScript puro, com 25 testes | `src/engine/` |

O motor de cálculo não sabe de onde vêm os dados. Para trocar o simulador pelos dados reais, basta alimentar as tabelas de entrada e mudar o `config.json`. As regras, as telas e os relatórios continuam os mesmos.

## 2. O que a TI precisa fazer

1. **Banco:** executar `sql/postgres/01_entrada.sql` e `02_plataforma.sql`, ou as versões em `sql/sqlserver/`.
2. **Carga:** alimentar as tabelas do schema `entrada` a partir do Salesforce, do TOTVS e do RH, por view, ETL, API ou arquivo agendado. As regras de frequência, histórico e chaves de ligação estão na aba "Regras de carga" do contrato de dados. Para testar antes da carga real, use `sql/exemplo/03_carga_exemplo.sql` (só PostgreSQL) ou os CSV de `integracao/exemplo-csv/`, que têm dados fictícios.
3. **Usuário de banco da plataforma:** só precisa de SELECT no schema `entrada` e de SELECT e INSERT em `plataforma.eventos`.
4. **API e site:** escolher uma das opções abaixo.
5. **Login:** escolher entre senha local, SSO por cabeçalho ou a integração da própria TI com AD / Microsoft Entra (seção 5).

## 3. Opções de hospedagem

**A. Contêiner (o mais rápido)**

```
docker build -t consigaz-performance .
docker run -d -p 8080:8080 \
  -e DB_TIPO=postgres -e DB_URL="postgres://usuario:senha@servidor:5432/comissoes" \
  -e SEGREDO_SESSAO="texto-longo-aleatorio" consigaz-performance
```

Para subir uma homologação completa, com o banco e os dados de exemplo, use `docker compose up -d` e abra http://localhost:8080.

**B. Servidor Windows ou Linux com Node.js 20**

```
npm ci && npm test && npm run build          # gera dist/
cd server && npm install --omit=dev
copie .env.exemplo para as variáveis do serviço e ajuste DB_TIPO, DB_URL, SEGREDO_SESSAO
node index.js                                # ou como serviço (NSSM no Windows, systemd no Linux, PM2)
```

Para usar o IIS na frente, configure um proxy reverso (URL Rewrite + ARR) para a porta do Node.

**C. Outra tecnologia (.NET, Java etc.)**

Sirva a pasta `dist/` como site estático e implemente as quatro rotas de `docs/api.yaml` no padrão da TI. O arquivo `server/dataset.js` mostra o mapeamento campo a campo das tabelas para o JSON.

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
| `login` | `api` (produção) ou `demo` (senha única de teste) |
| `faixa` | Texto de aviso no topo, por exemplo "HOMOLOGAÇÃO". Vazio = sem faixa |

Com o servidor de referência, o `config.json` é opcional: se ele não existir, o servidor entrega a configuração de produção a partir das variáveis de ambiente.

## 5. Login e permissões

- **Senha local:** `node server/criar-usuario.js <matrícula> <login> <senha>` grava em `plataforma.usuarios` com hash scrypt. Serve para homologação.
- **SSO por cabeçalho:** com o site atrás do IIS (autenticação Windows), do Azure App Service ou de um proxy de SSO, defina `CABECALHO_SSO` com o nome do cabeçalho que traz o e-mail. A plataforma encontra a matrícula pelo e-mail em `entrada.profissionais`.
- **Perfis:** saem do campo `cargo` de `entrada.profissionais` (consultor, supervisor, regional, gg, presidente, admin). As telas e os menus de cada perfil já estão prontos.
- **Sessão:** cookie HttpOnly assinado, com validade de 12 horas. A gravação de eventos exige sessão, e o autor gravado é sempre a matrícula da sessão.

## 6. Segurança: o que ainda falta para produção

| Item | Situação |
|---|---|
| Rede | Manter a plataforma na rede interna ou atrás do SSO corporativo |
| Filtro no servidor | Hoje `/dataset` entrega a base inteira e o site filtra pelo perfil. Para produção, o servidor deve filtrar pelo escopo da sessão: o consultor recebe só os dados dele, o supervisor só os da equipe. É o próximo item do roadmap |
| HTTPS | Obrigatório. O cookie recebe o atributo Secure quando o proxy informa `x-forwarded-proto: https` |
| LGPD | CPF de pessoa física e remuneração: definir mascaramento e retenção junto com a TI |

## 7. Validação antes de ligar

1. `GET /api/saude` deve responder `ok: true`.
2. Entre como presidente e confira o total do mês com o fechamento em planilha.
3. Rode um mês já fechado, compare com o que foi pago e trate as diferenças. A tela de Exceções mostra os motivos.
4. Um supervisor aprova num aparelho e o painel do presidente atualiza em até `intervaloSegundos` segundos.

Esse fluxo foi testado de ponta a ponta com PostgreSQL 16, o servidor de referência e a carga de exemplo. A variante SQL Server usa os mesmos comandos, adaptados para T-SQL, e deve ser validada na homologação da TI.
