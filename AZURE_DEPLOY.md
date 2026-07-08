# ViscQ.ai — Azure Deployment Guide

## Architecture on Azure

```
Internet
  │
  ├── Azure Static Web Apps ──────────── React Frontend (free tier)
  │
  └── Azure Application Gateway ────── (optional, if using custom domain)
        │
        ├── Azure App Service (B2) ──── Node.js API + Python ML (sidecar)
        │     └── Internal VNet
        │           ├── Azure Database for PostgreSQL Flexible Server
        │           └── Azure Cache for Redis (Basic C0)
```

## Estimated monthly cost (demo / experience centre scale)

| Service | Tier | Cost/month |
|---|---|---|
| Azure Static Web Apps | Free | $0 |
| Azure App Service | Basic B2 (2 vCPU / 3.5 GB) | ~$75 |
| Azure Database for PostgreSQL | Burstable B2ms (2 vCPU / 8 GB) | ~$60 |
| Azure Cache for Redis | Basic C0 (250 MB) | ~$16 |
| **Total** | | **~$151/month** |

---

## Step-by-step deployment

### Prerequisites
- Azure CLI installed and logged in (`az login`)
- Docker installed locally
- Azure Container Registry (ACR) or Docker Hub account

---

### Step 1 — Create resource group

```bash
az group create \
  --name viscqai-rg \
  --location eastus
```

---

### Step 2 — Create PostgreSQL Flexible Server

```bash
az postgres flexible-server create \
  --resource-group viscqai-rg \
  --name viscqai-db \
  --location eastus \
  --admin-user viscqai \
  --admin-password YOUR_STRONG_PASSWORD \
  --sku-name Standard_B2ms \
  --tier Burstable \
  --version 16 \
  --storage-size 32 \
  --database-name viscqai_db

# Allow Azure services to connect
az postgres flexible-server firewall-rule create \
  --resource-group viscqai-rg \
  --name viscqai-db \
  --rule-name AllowAzureServices \
  --start-ip-address 0.0.0.0 \
  --end-ip-address 0.0.0.0
```

---

### Step 3 — Create Redis Cache

```bash
az redis create \
  --resource-group viscqai-rg \
  --name viscqai-redis \
  --location eastus \
  --sku Basic \
  --vm-size C0
```

---

### Step 4 — Create App Service Plan and Web Apps

```bash
# App Service Plan
az appservice plan create \
  --resource-group viscqai-rg \
  --name viscqai-plan \
  --is-linux \
  --sku B2

# API Web App
az webapp create \
  --resource-group viscqai-rg \
  --plan viscqai-plan \
  --name viscqai-api \
  --deployment-container-image-name node:20-alpine

# ML Service Web App
az webapp create \
  --resource-group viscqai-rg \
  --plan viscqai-plan \
  --name viscqai-ml \
  --deployment-container-image-name python:3.11-slim
```

---

### Step 5 — Configure API environment variables

```bash
# Get connection strings
DB_URL=$(az postgres flexible-server show-connection-string \
  --server-name viscqai-db \
  --database-name viscqai_db \
  --admin-user viscqai \
  --admin-password YOUR_STRONG_PASSWORD \
  --query connectionStrings.jdbc -o tsv)

REDIS_KEY=$(az redis list-keys \
  --resource-group viscqai-rg \
  --name viscqai-redis \
  --query primaryKey -o tsv)

# Set API app settings
az webapp config appsettings set \
  --resource-group viscqai-rg \
  --name viscqai-api \
  --settings \
    DATABASE_URL="postgresql://viscqai:YOUR_STRONG_PASSWORD@viscqai-db.postgres.database.azure.com:5432/viscqai_db?sslmode=require" \
    REDIS_URL="rediss://:${REDIS_KEY}@viscqai-redis.redis.cache.windows.net:6380" \
    ML_SERVICE_URL="https://viscqai-ml.azurewebsites.net" \
    JWT_SECRET="YOUR_64_CHAR_RANDOM_HEX" \
    NODE_ENV="production" \
    PORT="4000" \
    CORS_ORIGIN="https://YOUR_STATIC_APP_URL"
```

---

### Step 6 — Deploy React frontend to Static Web Apps

```bash
az staticwebapp create \
  --name viscqai-frontend \
  --resource-group viscqai-rg \
  --location eastus2 \
  --source https://github.com/YOUR_ORG/viscqai \
  --branch main \
  --app-location "/frontend" \
  --output-location "build" \
  --login-with-github
```

Or deploy the build folder directly:

```bash
cd frontend
REACT_APP_API_URL=https://viscqai-api.azurewebsites.net/api/v1 \
REACT_APP_USE_MOCK=false \
npm run build

az staticwebapp deploy \
  --name viscqai-frontend \
  --resource-group viscqai-rg \
  --source ./build
```

---

### Step 7 — Run database migrations and seed

```bash
# SSH into the API container and run setup
az webapp ssh --resource-group viscqai-rg --name viscqai-api

# Inside the container:
npm run setup
```

---

### Step 8 — Verify deployment

```bash
# Test API health
curl https://viscqai-api.azurewebsites.net/health

# Test ML service health
curl https://viscqai-ml.azurewebsites.net/health

# Run integration tests against production
node test/integration.js \
  --api https://viscqai-api.azurewebsites.net \
  --ml  https://viscqai-ml.azurewebsites.net
```

---

## Production checklist

- [ ] Change all default passwords in `.env`
- [ ] Generate a new 64-char JWT_SECRET
- [ ] Set CORS_ORIGIN to your actual frontend domain
- [ ] Enable SSL on PostgreSQL (`sslmode=require`)
- [ ] Set up Azure Monitor alerts for CPU/memory
- [ ] Configure automated database backups (Azure default: 7 days)
- [ ] Restrict ML service to internal VNet only (no public endpoint)
- [ ] Add custom domain and SSL certificate to Static Web App

---

**Prepared by Vijay R. · Product Manager · GlobalLogic**
