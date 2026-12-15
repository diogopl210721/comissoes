# Consigaz Comissões · imagem única: frontend Next.js (gerado) + backend .NET 9
# Build:  docker build -t consigaz-comissoes .
# Rodar:  docker run -p 8080:8080 -e DB_URL=postgres://... -e SEGREDO_SESSAO=... consigaz-comissoes

# 1) Frontend: testes do cálculo e geração do site (pasta out)
FROM node:20-alpine AS frontend
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run typecheck && npm test && npm run build

# 2) Backend: testes e publicação
FROM mcr.microsoft.com/dotnet/sdk:9.0 AS backend
WORKDIR /src
COPY sql/ ./sql/
COPY backend/ ./backend/
RUN dotnet run --project backend/tests/ConsigazComissoes.Testes -c Release \
 && dotnet publish backend/src/ConsigazComissoes.Api -c Release -o /publicado

# 3) Imagem final (só o runtime)
FROM mcr.microsoft.com/dotnet/aspnet:9.0
WORKDIR /app
ENV PORTA=8080 PASTA_SITE=/app/wwwroot DOTNET_CLI_TELEMETRY_OPTOUT=1
COPY --from=backend /publicado ./
COPY --from=frontend /app/out ./wwwroot
EXPOSE 8080
USER app
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:8080/api/saude || exit 1
ENTRYPOINT ["dotnet", "ConsigazComissoes.Api.dll"]
