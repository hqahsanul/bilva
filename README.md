# Bilva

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
- Node.js 20+ (only needed for `bilwa seed admin` and local non-Docker dev)
- Copy env before first start:

```bash
cp .env.example .env
```

Edit `.env` for ports, secrets, and admin credentials (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`).

---

## Bilva CLI

From the **repo root**, no install needed:

```powershell
./bilwa help
./bilwa start all
./bilwa build backend crm landing
./bilwa status
./bilwa logs backend
./bilwa seed admin
```

Same on Linux / macOS / Git Bash: `bash scripts/bilwa start all`. If `./bilwa` says "Permission denied", the script is not marked executable yet; `bash` still runs it.

### Optional: install globally

Adds `bilwa` to PATH so it works from any directory (not only `./bilwa`).

**Windows (PowerShell):**

```powershell
.\scripts\install-bilwa.ps1
```

**Linux / macOS:**

```bash
bash scripts/install-bilwa.sh
```

Then:

```bash
bilwa start all
```

---

## Commands

### Help

```bash
./bilwa help
./bilwa -h
./bilwa --help
```

### Start = build + start

Always runs `docker compose up --detach --build`. Rebuilds images when needed, creates containers if missing, and recreates/updates ones that are already running. The command exits when finished (no Docker Desktop menu / attached logs).

```bash
./bilwa start all              # build + start entire stack
./bilwa start                  # same as start all
./bilwa up                     # same as start all

./bilwa start backend
./bilwa start backend crm landing
./bilwa start mongo redis kafka
```

`./bilwa build …` is an alias for the same behavior.

### Restart = bounce only (no rebuild)

Restarts existing containers. Does **not** rebuild images.

```bash
./bilwa restart all
./bilwa restart                # same as restart all

./bilwa restart backend
./bilwa restart crm landing
```

### Stop

```bash
./bilwa stop all               # docker compose down (volumes kept)
./bilwa stop                   # same as stop all
./bilwa down                   # alias for stop all

./bilwa stop backend
./bilwa stop crm landing
```

### Status & logs

```bash
./bilwa status

./bilwa logs                   # follow all services
./bilwa logs backend
./bilwa logs backend crm
./bilwa logs -n 50 backend crm
./bilwa logs --tail=200 landing
./bilwa logs --no-follow backend
```

### Seed

```bash
./bilwa seed admin             # create missing CRM admins from root .env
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
./bilwa start api frontend web
./bilwa restart db
./bilwa logs mq
```

Legacy forms also work: `./bilwa start-all`, `./bilwa restart-backend`, `./bilwa logs-crm`.

---

## Docker Compose (without CLI)

From the repo root:

```bash
# same as ./bilwa start …
docker compose up -d --build
docker compose up -d --build backend crm landing

docker compose ps
docker compose logs -f --tail=100 backend
docker compose restart backend      # same as ./bilwa restart backend
docker compose stop crm
docker compose down                 # stop stack, keep volumes
```

---

## Local development (without Docker apps)

Infra still usually runs in Docker (`bilwa start mongo redis rabbitmq kafka`).

### Backend (`bilwa-backend`)

```bash
cd bilwa-backend
cp .env.example .env.development   # if needed
npm install
npm run dev                        # tsx watch
npm run build
npm start                          # production dist
npm run clean
```

### CRM (`bilwa-crm`)

```bash
cd bilwa-crm
npm install
npm run dev                        # http://localhost:8001
npm run build
npm start
npm run lint
npm run typecheck
```

Set `NEXT_PUBLIC_API_URL=http://localhost:8400/api/v1` (or match your API).

### Landing (`landing-page`)

```bash
cd landing-page
npm install
npm run dev                        # http://localhost:8000
npm run build
npm start
npm run lint
npm run typecheck
```

Set `NEXT_PUBLIC_API_URL` the same way for live catalog filters.

---

## Useful API / CRM endpoints

| What | URL / path |
|------|------------|
| API health / docs | http://localhost:8400/api/docs |
| Auth login | `POST /api/v1/auth/login` |
| Public catalog filters | `GET /api/v1/catalog/filters?surface=gifting` |
| CRM filters admin | http://localhost:8001/filters |
| Seed catalog filters (auth) | `POST /api/v1/crm/catalog-filters/seed` |

Surfaces: `gifting`, `corporate`, `coins-bars`, `silver-coins-bars`, `search`.

---

## Typical first-run flow

```bash
cp .env.example .env
# edit ADMIN_* and secrets

./bilwa build all
./bilwa seed admin
```

Then open:

- Landing → http://localhost:8000  
- CRM → http://localhost:8001 (sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`)  
- Swagger → http://localhost:8400/api/docs  

In CRM **Landing filters**, click **Seed defaults** (or call the seed API) so list pages pick up filter groups.

---

## Project layout

```
bilwa/
├── bilwa / bilwa.ps1 / bilwa.cmd   # ./bilwa entrypoint
├── landing-page/                   # Marketing site
├── bilwa-crm/                      # Admin CRM
├── bilwa-backend/                  # API
├── scripts/
│   ├── bilwa.cmd / bilwa.ps1 / bilwa
│   ├── install-bilwa.ps1 / .sh
│   └── seed-admin.mjs
├── docker-compose.yml
├── .env.example
└── README.md
```

Brand photography for the landing site lives under  
`landing-page/public/images/bilva/brand/` (sourced from `Sri Bilva-eComm/`).
