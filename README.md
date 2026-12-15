# Consigaz Comissões

Plataforma de comissões da Consigaz: Comercial, Pós-Vendas, Revenda e Licitações. Cada pessoa vê só a própria comissão, com a origem de cada valor. O sistema lê o TOTVS Datasul e o Salesforce, nunca grava neles, e recalcula sozinho quando entra um valor novo.

## Tecnologia (padrão da TI)

| Parte | Tecnologia | Pasta |
|---|---|---|
| Frontend | Next.js 16 + React 19 + TypeScript (telas e motor de cálculo) | `frontend/` |
| Backend | .NET 9 (C#): API, login, permissões, carga automática do Datasul | `backend/` |
| Banco | PostgreSQL | `sql/postgres/` |

O frontend é gerado como site estático (`frontend/out`) e entregue pelo próprio backend: um único serviço no servidor.

## Rodar

```bash
# Frontend
cd frontend && npm ci && npm test && npm run build        # gera frontend/out
# Backend
cd backend && dotnet run --project tests/ConsigazComissoes.Testes   # testes
DB_URL=postgres://... SEGREDO_SESSAO=... PASTA_SITE=../frontend/out \
  dotnet run --project src/ConsigazComissoes.Api
# Ou tudo junto
docker compose up -d                                       # http://localhost:8080 (dados de exemplo)
```

## Documentos

- `docs/IMPLANTACAO-TI.md`: instalação, variáveis, ligação com Datasul, Salesforce e RH, segurança.
- `backend/CARGA-DATASUL.md`: carga automática do Datasul (consultas, regras de conversão, avisos).
- `backend/.env.exemplo`: todas as variáveis de ambiente.
- `docs/api.yaml`: contrato da API.
- `CONTEXTO-DO-PROJETO.md`: histórico, regras e decisões.
