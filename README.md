# Consigaz Performance

Plataforma de comissões e performance da Consigaz. Calcula as comissões a partir dos registros do Salesforce (vendas) e do TOTVS Datasul (ordens de serviço e faturamento). Cada valor tem memória de cálculo, a aprovação passa por três níveis e cada perfil tem sua visão no celular e no computador.

**Fase 1: Comercial.** O módulo Pós-Vendas já existe no código e está desligado (`MODULOS_ATIVOS` em `src/sim/seed.ts`).

## Stack

React 18, TypeScript, Vite 5, Tailwind 3, Recharts, ExcelJS, Supabase (Realtime) e Vitest. O build gera um único `dist/index.html` (vite-plugin-singlefile), que é publicado no GitHub Pages pelo workflow `.github/workflows/deploy.yml`.

## Comandos

```
npm install
npm test        # testes do motor de cálculo
npm run dev
npm run build   # dist/index.html
```

## Implantação na infraestrutura da Consigaz

O guia para a TI está em `docs/IMPLANTACAO-TI.md`. Pastas envolvidas:

| Pasta | Conteúdo |
|---|---|
| `server/` | API de referência (Node.js 20, PostgreSQL ou SQL Server) |
| `sql/` | Scripts das tabelas para PostgreSQL e SQL Server, e uma carga de exemplo |
| `docs/` | Contrato de dados (Excel) e especificação da API (`api.yaml`) |
| `Dockerfile`, `docker-compose.yml` | Execução em contêiner |

O `config.json` define se a plataforma usa o simulador ou os dados reais.

## Ambiente de demonstração

- Dados fictícios e determinísticos, de dez/2025 a nov/2026. A data simulada é 30/11/2026.
- Os usuários de teste usam o domínio `@demo.test` e a senha `teste1234`.
- O ADM é o único perfil que digita nos simuladores de Salesforce e TOTVS. Os demais perfis só consultam.
- Ao vivo na demonstração: Supabase (`sql/supabase-demo/cgp_eventos.sql`), configurado em `src/config.ts`.

A arquitetura e as decisões estão em `CONTEXTO-DO-PROJETO.md`.
