# Bilva

See [Commerce setup and verification](COMMERCE.md) for local sign-in codes, simulated payments, manual delivery and the MongoDB replica set.

Full stack for Sri Bilva Jewels: marketing site, CRM, and API — plus MongoDB, Redis, RabbitMQ, and Kafka.

| App | Default URL |
|-----|-------------|
| Landing | http://localhost:8000 |
| CRM | http://localhost:8001 |
| API | http://localhost:8400 |
| Swagger | http://localhost:8400/api/docs |
| Kafka UI | http://localhost:8088 |
| RabbitMQ UI | http://localhost:8568 |
| MongoDB | localhost:8270 |
| Redis | localhost:8379 |
| Kafka | localhost:8902 |

---

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Compose v2)
- Node.js 20+ (only needed for `bilva seed admin` and local non-Docker dev)
- Copy env before first start:

```bash
cp .env.example .env
```

Edit `.env` for ports, secrets, and admin credentials (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`).

---

## Bilva CLI

From the **repo root**, no install needed:

```powershell
./bilva help
./bilva start all
./bilva build backend crm landing
./bilva status
./bilva logs backend
./bilva seed admin
./bilva seed catalog
```

Same on Linux / macOS / Git Bash: `bash scripts/bilva start all`. If `./bilva` says "Permission denied", the script is not marked executable yet; `bash` still runs it.

### Optional: install globally

Adds `bilva` to PATH so it works from any directory (not only `./bilva`).

**Windows (PowerShell):**

```powershell
.\scripts\install-bilva.ps1
```

**Linux / macOS:**

```bash
bash scripts/install-bilva.sh
```

Then:

```bash
bilva start all
```

---

## Commands

### Help

```bash
./bilva help
./bilva -h
./bilva --help
```

### Start = build + start

Always runs `docker compose up --detach --build`. Rebuilds images when needed, creates containers if missing, and recreates/updates ones that are already running. The command exits when finished (no Docker Desktop menu / attached logs).

```bash
./bilva start all              # build + start entire stack
./bilva start                  # same as start all
./bilva up                     # same as start all

./bilva start backend
./bilva start backend crm landing
./bilva start mongo redis kafka
```

`./bilva build …` is an alias for the same behavior.

### Restart = bounce only (no rebuild)

Restarts existing containers. Does **not** rebuild images.

```bash
./bilva restart all
./bilva restart                # same as restart all

./bilva restart backend
./bilva restart crm landing
```

### Stop

```bash
./bilva stop all               # docker compose down (volumes kept)
./bilva stop                   # same as stop all
./bilva down                   # alias for stop all

./bilva stop backend
./bilva stop crm landing
```

### Status & logs

```bash
./bilva status

./bilva logs                   # follow all services
./bilva logs backend
./bilva logs backend crm
./bilva logs -n 50 backend crm
./bilva logs --tail=200 landing
./bilva logs --no-follow backend
```

### Seed

```bash
./bilva seed admin             # create missing CRM admins from root .env
```

Equivalent without CLI:

```bash
node scripts/seed-admin.mjs
```

---

## Services & aliases

| Service | Aliases | Role |
|---------|---------|------|
| `mongo` | `db`, `mongodb` | Database |
| `redis` | — | Cache / sessions |
| `rabbitmq` | `mq`, `rabbit` | Message queue |
| `kafka` | — | Event bus |
| `kafka-ui` | `ui`, `kafkaui` | Kafka browser UI |
| `backend` | `api` | Express API (`/api/v1`) |
| `crm` | `frontend` | Admin CRM (Next.js) |
| `landing` | `web`, `site` | Marketing site (Next.js) |

Examples:

```bash
./bilva start api frontend web
./bilva restart db
./bilva logs mq
```

Legacy forms also work: `./bilva start-all`, `./bilva restart-backend`, `./bilva logs-crm`.

---

## Docker Compose (without CLI)

From the repo root:

```bash
# same as ./bilva start …
docker compose up -d --build
docker compose up -d --build backend crm landing

docker compose ps
docker compose logs -f --tail=100 backend
docker compose restart backend      # same as ./bilva restart backend
docker compose stop crm
docker compose down                 # stop stack, keep volumes
```

---

## Local development (without Docker apps)

Infra still usually runs in Docker (`bilva start mongo redis rabbitmq kafka`).

### Backend (`bilva-backend`)

```bash
cd bilva-backend
cp .env.example .env.development   # if needed
npm install
npm run dev                        # tsx watch
npm run build
npm start                          # production dist
npm run clean
```

### CRM (`bilva-crm`)

```bash
cd bilva-crm
npm install
npm run dev                        # http://localhost:8001
npm run build
npm start
npm run lint
npm run typecheck
```

Set `NEXT_PUBLIC_API_URL=http://localhost:8400/api/v1` (or match your API).

### App API (`bilva-app-backend`)

```bash
cd bilva-app-backend
cp .env.example .env.development   # if needed
npm install
npm run dev                        # http://localhost:8410
```

### Bilva app (`bilva-app`)

```bash
cd bilva-app
npm install
npm run dev                        # http://localhost:8000
npm run build
npm start
npm run lint
npm run typecheck
```

Set `NEXT_PUBLIC_API_URL=http://localhost:8410/api/v1` for the app.

---

## Useful API / CRM endpoints

| What | URL / path |
|------|------------|
| API health / docs | http://localhost:8400/api/docs |
| Staff sign-in | `POST /api/v1/auth/admin/start`, then verify OTP and MFA |
| Public catalog filters | `GET /api/v1/catalog/filters?surface=gifting` |
| CRM filters admin | http://localhost:8001/filters |
| Seed catalog filters (auth) | `POST /api/v1/crm/catalog-filters/seed` |

Surfaces: `gifting`, `corporate`, `coins-bars`, `silver-coins-bars`, `search`.

---

## Typical first-run flow

```bash
cp .env.example .env
# edit ADMIN_* and secrets

./bilva build all
./bilva seed admin
```

Then open:

- Landing → http://localhost:8000  
- CRM → http://localhost:8001 (sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`)  
- Swagger → http://localhost:8400/api/docs (CRM) and http://localhost:8410/api/docs (app)  

In CRM **Landing filters**, click **Seed defaults** (or call the seed API) so list pages pick up filter groups.

---

## Project layout

```
bilva/
├── bilva / bilva.ps1 / bilva.cmd   # ./bilva entrypoint
├── bilva-app/                      # Public site
├── bilva-app-backend/              # Public site API (:8410)
├── bilva-crm/                      # Admin CRM
├── bilva-backend/                  # CRM API (:8400)
├── scripts/
│   ├── bilva.cmd / bilva.ps1 / bilva
│   ├── install-bilva.ps1 / .sh
│   └── seed-admin.mjs
├── docker-compose.yml
├── .env.example
└── README.md
```

Brand photography for the landing site lives under  
`bilva-app/public/images/bilva/brand/` (sourced from `Sri Bilva - eComm/`).

### Demo storefront catalog

Start the local MongoDB service, then run `bilva seed catalog` from the repository root. This development-only command uses `bilva-backend/.env.development` and inserts missing categories and products (six categories and thirteen SKUs on an empty database). Repeating it preserves product edits and stock. It links legacy products by category name, fills missing visibility flags and populates empty Best Sellers and Signature shelves. The CRM demo seed also includes this catalog. Application startup and CMS seeding leave the product catalog alone.

Open `/search` for all searchable products or `/search?category=coins` for a category and its subcategories. Publish products with a positive price and available stock in an enabled category. Choose home shelf SKUs in Landing content.
