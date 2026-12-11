# Bilva CRM Backend

Express + MongoDB API for the Bilva jewellery CRM (`bilva-crm`).

## Run

```powershell
cp .env.development.example .env.development
# set MONGO_URI / JWT secrets

npm install
npm run dev
```

Default port: `4000`.

Point the CRM frontend at:

```
NEXT_PUBLIC_API_URL=http://localhost:8400/api/v1
```

## Auth

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/api/v1/auth/register` | Creates `staff` user |
| POST | `/api/v1/auth/login` | Returns `access_token` + `expires_in` |
| POST | `/api/v1/auth/refresh` | Rotate refresh token |
| POST | `/api/v1/auth/logout` | Bearer required |
| GET | `/api/v1/auth/me` | Current staff user |

## CRM

All `/api/v1/crm/*` routes require `Authorization: Bearer <access_token>`.

| Area | Paths |
| --- | --- |
| Dashboard | `GET /crm/dashboard/overview` |
| Orders | `GET/POST /crm/orders`, detail, fulfilment, dispatch, bulk, export |
| Products | `GET/POST /crm/products`, `GET/PATCH /crm/products/:sku`, export |
| Customers | `GET/POST /crm/customers`, `GET/PATCH /crm/customers/:id` |
| Inventory | `GET /crm/inventory` |
| Metal rates | `GET/PUT /crm/metal-rates` |
| Certificates / Categories / Enquiries | CRUD under `/crm/*` |
| Settings | `GET /crm/settings` |
| Seed | `POST /crm/seed-demo` |

## Notes

- Inflio creator/marketplace routes are no longer mounted.
- Legacy unused Inflio modules may still exist under `src/` but are not part of the live API.
