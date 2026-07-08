# ── ViscQ.ai Node.js API Dockerfile ──────────────────────────
# Multi-stage build — keeps production image lean

# ── Stage 1: Dependencies ─────────────────────────────────────
FROM node:20-alpine AS deps
WORKDIR /app

# Install only production dependencies
COPY package*.json ./
RUN npm ci --omit=dev

# ── Stage 2: Build (Prisma generate) ─────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app

# Prisma needs OpenSSL present to detect the right query engine target
RUN apk add --no-cache openssl

COPY package*.json ./
RUN npm ci

COPY prisma ./prisma
RUN npx prisma generate

# ── Stage 3: Production ───────────────────────────────────────
FROM node:20-alpine AS runner
WORKDIR /app

# Prisma's query engine binary is linked against the runtime's OpenSSL
RUN apk add --no-cache openssl

# Security: run as non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser  --system --uid 1001 nodeapp

# Copy generated Prisma client and production deps
COPY --from=builder --chown=nodeapp:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodeapp:nodejs /app/prisma       ./prisma

# Copy application source
COPY --chown=nodeapp:nodejs src ./src
COPY --chown=nodeapp:nodejs package*.json ./

# Create uploads directory
RUN mkdir -p /app/uploads && chown -R nodeapp:nodejs /app/uploads

USER nodeapp

EXPOSE 4000

# Health check
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD wget -qO- http://127.0.0.1:4000/health || exit 1

CMD ["node", "src/server.js"]
