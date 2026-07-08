# ViscQ.ai — Installation & Running Guide

This guide gets a new machine — Windows or Mac — from a fresh clone of this repo to the app running at `http://localhost:3000`. It assumes no prior Docker experience.

Everything (frontend, backend, ML service, database, cache) runs in containers via one command. You do **not** need Node.js or Python installed on your machine to run the app — only to develop on individual pieces outside Docker (covered at the end).

---

## 1. Prerequisites

| Tool | Why | Get it |
|---|---|---|
| Docker Desktop | Runs all 5 services (frontend, API, ML service, Postgres, Redis) | https://www.docker.com/products/docker-desktop/ |
| Git | Clone the repo | https://git-scm.com/downloads |

Docker Desktop bundles Docker Compose — no separate install needed.

---

## 2. macOS setup

1. **Install Git** (if not already present): open Terminal and run
   ```bash
   git --version
   ```
   If it prompts to install Xcode Command Line Tools, accept — that installs Git too.

2. **Install Docker Desktop for Mac**
   - Download from the link above (pick **Apple Silicon** for M1/M2/M3/M4 Macs, **Intel chip** for older Macs — check via Apple menu → About This Mac).
   - Open the downloaded `.dmg`, drag Docker to Applications, launch it.
   - Approve any permission prompts. Wait until the whale icon in the menu bar stops animating — that means Docker is ready.

3. **Clone the repo and enter it**
   ```bash
   git clone <your-repo-url> viscqai
   cd viscqai
   ```

4. Continue at **[Section 4 — Configure and run](#4-configure-and-run-both-platforms)** below.

---

## 3. Windows setup

Docker Desktop on Windows requires WSL2 (Windows Subsystem for Linux) as its backend.

1. **Enable WSL2**
   - Open **PowerShell as Administrator** and run:
     ```powershell
     wsl --install
     ```
   - Restart your PC when prompted. This installs WSL2 and a default Ubuntu distro.

2. **Install Git for Windows**
   - Download and run the installer from the link above, defaults are fine.
   - This gives you **Git Bash**, which is what the commands below assume (they also work in PowerShell with minor differences noted inline).

3. **Install Docker Desktop for Windows**
   - Download from the link above and run the installer.
   - During install, make sure **"Use WSL 2 instead of Hyper-V"** is checked (it's the default).
   - Launch Docker Desktop after install, sign in/skip sign-in, and wait for the whale icon in the system tray to show "Docker Desktop is running".
   - In Docker Desktop → **Settings → Resources → WSL Integration**, make sure your default WSL distro is enabled.

4. **Clone the repo** — open **Git Bash** and run:
   ```bash
   git clone <your-repo-url> viscqai
   cd viscqai
   ```

5. Continue below.

> **Note for Windows:** run all commands in this guide from **Git Bash** (not Command Prompt) so `cp`, `ls`, etc. work as written. If you prefer PowerShell, replace `cp` with `Copy-Item` and adjust paths (`\` instead of `/`) where needed.

---

## 4. Configure and run (both platforms)

From inside the `viscqai` folder:

1. **Create your environment file**
   ```bash
   cp .env.example .env
   ```

2. **Set the required secrets.** Open `.env` in any text editor and replace:
   - `POSTGRES_PASSWORD` — any strong password
   - `JWT_SECRET` — a long random string
   - `INTERNAL_API_TOKEN` — another random string

   Easiest way to generate random values on **either OS**, using Docker itself (no local Node/OpenSSL needed):
   ```bash
   docker run --rm node:20-alpine node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
   ```
   Run it twice — once for `JWT_SECRET`, once for `INTERNAL_API_TOKEN`. Pick any password for `POSTGRES_PASSWORD`.

3. **Build and start everything**
   ```bash
   docker compose up --build
   ```
   First run takes several minutes (downloading base images, installing dependencies, building the React app). Leave this terminal open — it streams logs from all 5 containers. Wait until you see the `api`, `ml`, and `frontend` containers report healthy (no more red/error lines scrolling).

4. **First-time database setup** — open a **second** terminal, `cd` into the same `viscqai` folder, and run:
   ```bash
   docker compose exec api npm run setup
   ```
   This creates the database tables and seeds demo data (vessels, users, alerts). You only need to run this once, ever (unless you later wipe the database volume).

5. **Open the app**: go to **http://localhost:3000**

   Log in with:
   - Email: `vijay.r@globallogic.com`
   - Password: `demo1234`

---

## 5. Everyday use after the first run

Once set up, you don't need to repeat step 4 (database setup) again. Day to day:

```bash
# Start everything (uses the images already built)
docker compose up -d

# Stop everything
docker compose down

# Stop everything AND wipe the database (full reset — you'll need to re-run npm run setup)
docker compose down -v

# View logs for one service
docker compose logs -f api

# Rebuild after pulling code changes
docker compose up --build -d
```

Service URLs once running:

| Service | URL |
|---|---|
| App (frontend) | http://localhost:3000 |
| API | http://localhost:4000 |
| API health check | http://localhost:4000/health |
| ML service docs | http://localhost:8000/docs |

---

## 6. Troubleshooting

**"Cannot connect to the Docker daemon"**
Docker Desktop isn't running. Launch it and wait for the whale/status icon to show it's ready, then retry.

**A port is already in use (3000, 4000, 8000, 5432, or 6379)**
Something else on your machine is using that port. Either stop that other program, or change the port in `.env` (e.g. `FRONTEND_PORT=3001`) and restart with `docker compose up -d`.

**`JWT_SECRET must be set in .env`**
You skipped step 2 above, or left the placeholder text in `.env`. Edit `.env` and set a real value.

**Windows: Docker Desktop won't start / WSL error**
Run `wsl --update` in PowerShell (as Administrator), restart, then relaunch Docker Desktop. Make sure virtualization is enabled in your PC's BIOS/UEFI (usually on by default; check under CPU/Virtualization settings if disabled).

**Mac: containers seem stuck or file changes aren't picked up**
Restart Docker Desktop (menu bar icon → Restart). If problems persist, try Docker Desktop → Troubleshoot → "Clean / Purge data" (this removes all local images/containers — you'll need to rebuild).

**ML service shows `"mode":"fallback_heuristic"` instead of `"mode":"ml_service"`**
Check `curl http://localhost:8000/health` — if `models` are all `null`, the container couldn't read the `.pkl` files in `data-modeling/models/`. Confirm that folder actually has the 4 model files, then restart: `docker compose restart ml`. On Windows, make sure the drive containing this repo is shared with Docker Desktop (Settings → Resources → File Sharing).

**Full reset (nuclear option)**
```bash
docker compose down -v
docker compose up --build -d
docker compose exec api npm run setup
```

---

## 7. Running without Docker (optional, for active development)

Only needed if you're developing a single piece and want faster iteration than a full container rebuild. Requires installing Node.js 20+ and Python 3.11+ locally. See the **"Running without Docker"** section in [README.md](README.md) for per-service instructions.
