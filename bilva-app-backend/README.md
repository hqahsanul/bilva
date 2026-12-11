# landing-backend

Express API for the Bilva **landing page** and **admin panel** (`bilva-crm`).

Same stack and `/api/v1` contract as `bilva-backend`, focused on storefront + CMS + CRM admin.

## API surface (`/api/v1`)

| Area | Paths |
|------|--------|
| Admin auth | `/auth/*` (OTP + MFA, session, refresh) |
| Customer auth | `/auth/customer/*` |
| CRM admin | `/crm/*` (orders, products, customers, metal rates, settings, …) |
| Landing CMS | `/crm/landing-content`, `/landing/content` |
| Media library | `/crm/media` |
| Catalog filters | `/crm/catalog-filters`, `/catalog/filters` |
| Public catalog | `/catalog/products` |
| Uploads / delivery | `/uploads`, `/delivery`, `/notifications` |

Swagger: `http://localhost:8410/api/docs`

## Local run

```bash
cp .env.development.example .env.development
npm install
npm run dev
```

Default port: **8410** (bilva-backend stays on 8400). Shares MongoDB with the rest of the stack.

## Docker

```bash
# from repo root
docker compose up -d --build landing-backend
```

Health: `GET /health/live`
