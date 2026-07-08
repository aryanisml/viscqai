# ── ViscQ.ai React Frontend Dockerfile ───────────────────────
# Multi-stage: Node build → Nginx serve

# ── Stage 1: Build ────────────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app

# Build-time args — baked into the React bundle
ARG REACT_APP_API_URL=http://localhost:4000/api/v1
ARG REACT_APP_USE_MOCK=false

ENV REACT_APP_API_URL=$REACT_APP_API_URL
ENV REACT_APP_USE_MOCK=$REACT_APP_USE_MOCK

COPY frontend/package*.json ./
RUN npm ci --legacy-peer-deps

COPY frontend/. .
RUN npm run build

# ── Stage 2: Serve with Nginx ─────────────────────────────────
FROM nginx:alpine AS runner

# Copy built React app
COPY --from=builder /app/build /usr/share/nginx/html

# Custom Nginx config — handles React Router (SPA routing)
COPY docker/frontend/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:80 || exit 1

CMD ["nginx", "-g", "daemon off;"]
