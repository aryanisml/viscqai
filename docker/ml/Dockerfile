# ── ViscQ.ai Python ML Service Dockerfile ────────────────────
# Multi-stage build — keeps image lean

# ── Stage 1: Build dependencies ───────────────────────────────
FROM python:3.11-slim AS builder
WORKDIR /app

# Install build tools needed for some packages
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc g++ && \
    rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --upgrade pip && \
    pip install --prefix=/install --no-cache-dir -r requirements.txt

# ── Stage 2: Production ───────────────────────────────────────
FROM python:3.11-slim AS runner
WORKDIR /app

# Security: run as non-root user
RUN addgroup --system --gid 1001 mlgroup && \
    adduser  --system --uid 1001 mluser

# Copy installed packages from builder
COPY --from=builder /install /usr/local

# Copy application source
COPY main.py .
COPY src ./src

# Create model and data directories
RUN mkdir -p /app/models /app/data /app/models_retrained && \
    chown -R mluser:mlgroup /app

USER mluser

EXPOSE 8000

# Health check
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health')" || exit 1

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", \
     "--workers", "2", "--log-level", "info"]
