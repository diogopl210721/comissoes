# Consigaz Comissões · imagem única com o site e a API
# Build:  docker build -t consigaz-performance .
# Rodar:  docker run -p 8080:8080 -e DB_URL=postgres://... -e SEGREDO_SESSAO=... consigaz-performance

FROM node:20-alpine AS site
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run typecheck && npm test && npm run build

FROM node:20-alpine
WORKDIR /srv/server
ENV NODE_ENV=production PORTA=8080 PASTA_SITE=/srv/site
COPY server/package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY server/ ./
COPY sql/ /srv/sql/
COPY --from=site /app/dist /srv/site
EXPOSE 8080
USER node
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:8080/api/saude || exit 1
CMD ["node", "index.js"]
