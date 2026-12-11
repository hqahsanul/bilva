# Landing content contract

CRM API: **bilva-backend** `/api/v1` (compose `:8400`). The public site uses **bilva-app-backend** on `:8410`. Both share one Mongo database.

## Public

| Method | Path | Notes |
|--------|------|--------|
| GET | `/landing/content?page={pageKey}` | Enabled sections only |
| GET | `/catalog/products?skus=` | Storefront cards for shelves |

## CRM (staff/admin JWT)

| Method | Path |
|--------|------|
| GET/PATCH | `/crm/landing-content`, `/crm/landing-content/:id` |
| POST | `/crm/landing-content/seed` |
| POST | `/crm/landing-content/import-media` |
| * | `/crm/media`, `/crm/catalog-filters` |

## pageKey → section types

| pageKey | sectionKey | type |
|---------|------------|------|
| global | nav | nav |
| global | footer | footer |
| global | search-overlay | search_overlay |
| home | hero | hero_carousel |
| home | metal-rates | metal_rates |
| home | collections | collection_tiles |
| home | best-sellers / signature | product_shelf |
| home | legacy | legacy_story |
| home | small-denominations | small_denominations |
| home | gifting | occasion_tabs |
| home | how-it-works | how_it_works |
| home | confidence | confidence |
| bag / wishlist / checkout / login / my-account | chrome | commerce_chrome |
| corporate-enquiry / gifting-enquiry | chrome | form_chrome |
| list pages | chrome | list_page_chrome |
| legal / FAQ | body | rich_page |
| pdp-* | chrome | pdp_chrome |

Extra pageKeys: `bag`, `wishlist`, `checkout`, `login`, `my-account`, `corporate-enquiry`, `gifting-enquiry`.

## Env

| Var | Role |
|-----|------|
| `NEXT_PUBLIC_API_URL` | Browser → API |
| `API_INTERNAL_URL` | SSR in Docker → `http://bilva-app-backend:8410/api/v1` |
| `LANDING_ASSETS_DIR` | `bilva-app/public` for MinIO import |
| `S3_PUBLIC_URL` | Browser-reachable MinIO/CDN base |
| `LANDING_REVALIDATE_URL` | Backend → landing `POST /api/revalidate` |
| `LANDING_REVALIDATE_SECRET` / `REVALIDATE_SECRET` | Shared secret for revalidate |
