FROM node:24-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000
ENV HOST=0.0.0.0
ENV DATABASE_PATH=/app/data/portfolio.sqlite
ENV UPLOADS_DIR=/app/data/uploads

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 apiuser \
 && mkdir -p /app/data/uploads \
 && chown -R apiuser:nodejs /app/data

COPY --from=builder --chown=apiuser:nodejs /app/package.json ./package.json
COPY --from=builder --chown=apiuser:nodejs /app/dist ./dist
COPY --chown=apiuser:nodejs drizzle ./drizzle
COPY --chown=apiuser:nodejs seed.json ./seed.json

USER apiuser

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/index.js"]
