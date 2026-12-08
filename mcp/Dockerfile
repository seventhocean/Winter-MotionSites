FROM node:22-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV CATALOG_ROOT=/app
ENV PUBLIC_CATALOG_BASE_URL=https://wintertool.bond

COPY mcp/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY mcp/src ./src
COPY data/catalog-meta.json data/catalog-lite.json data/catalog-text-index.json data/catalog_sources.json data/catalog-media.json data/catalog-details.json data/catalog-reference.json ./data/
COPY data/catalog-text ./data/catalog-text

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "src/server.js"]
