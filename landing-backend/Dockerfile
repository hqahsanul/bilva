# syntax=docker/dockerfile:1

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json tsconfig.json ./
COPY src ./src
RUN npm run build \
  && npm prune --omit=dev --ignore-scripts --no-audit --no-fund

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8410

RUN apk add --no-cache wget \
  && addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 bilwa

COPY --from=builder --chown=bilwa:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=bilwa:nodejs /app/dist ./dist
COPY --from=builder --chown=bilwa:nodejs /app/package.json ./package.json

USER bilwa
EXPOSE 8410

# Env is injected by Compose — do not rely on a baked-in .env file.
CMD ["node", "dist/server.js"]
