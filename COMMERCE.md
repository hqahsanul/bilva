# Bilva commerce setup

The storefront and CRM use the same MongoDB database. The website submits a server quote and reserves stock. Payment and delivery are independent state changes. The CRM shows the payment mode and the order’s delivery mode.

## Local environment

Use `.env.example` as the reference for the root Compose settings. Keep existing secrets private. Choose a unique JWT signing secret for each token type. The two API services must share both secrets and the same commerce settings.

- `BILVA_PAYMENT_PROVIDER=simulation` in root Compose selects test payments for new orders. This is the Compose default. Set it to `manual` before accepting real orders. The equivalent API environment variable is `PAYMENT_PROVIDER`. Simulated orders have test references, appear as test orders and never go to a partner. No gateway is called and no money moves. Do not fulfil test orders as real purchases.
- Leave `METAL_RATE_PROVIDER_URL` blank for the simulated third-party feed. It supplies gold 24K, 22K and 18K, and silver 999 and 925. The simulated rates vary every four hours. Keep `METAL_RATE_FETCH_ON_ORDER=true` to refresh them on quotes. These are example prices, not market prices.
- Leave delivery settings off for manual delivery. A partner requires a name and a configured webhook secret or HTTPS status URL. For polling, set `DELIVERY_PARTNER_ORIGIN` to the trusted HTTPS origin with no trailing slash. Changing settings does not automatically hand existing manual orders to a partner.
- Check the browser-facing API and media URLs before building. For local use the app API is `http://localhost:8410/api/v1` and the CRM API is `http://localhost:8400/api/v1`. The browser must also be able to reach the MinIO signing and public URLs. Personal data and production credentials do not belong in public media.

### Database rollout

Transactions require MongoDB replica-set support. Compose now starts MongoDB with a single voting member named `mongo:27017` in replica set `bilva`, a persistent key file and a primary readiness check. This is a local configuration with no redundancy. For an existing installation, back up the database and verify restore procedures before the first restart. Preserve the data and config volumes. For an externally managed cluster use its normal connection string. Host-side tools accessing the Compose member on port 8270 need `directConnection=true`.

An existing CRM contact is **not automatically linked** to a shopper by matching a mutable email or phone. Verify ownership and assign the authenticated shopper’s public user ID to the CRM customer's unique `shopperId` before the first new session. For an unlinked pair with a matching verified identifier, run `node --env-file=.env.development --import tsx scripts/link-shopper.ts usr_ID cust_ID` from bilva-backend, pointing at the intended database. It defaults to a dry run. Append `--apply` only after independent ownership verification. If both records already have links, review their orders, cart and address ownership before merging. No historical customer links, payments or shipments are inferred. Older orders without a recorded stock reservation cannot automatically restore inventory.

### Sign-in

Use `docker compose up -d --build` after configuring the local environment. The normal CLI remains available. Local Compose creates short-lived, single-use codes in the API container. After requesting a code on the matching login screen, an operator can retrieve it once with one of these commands.

```powershell
docker compose exec bilva-app-backend node /app/local-code.mjs shopper buyer@example.org
docker compose exec bilva-app-backend node /app/local-code.mjs shopper 9876543210
docker compose exec bilva-backend node /app/local-code.mjs admin admin@example.org
```

Use the actual identifier submitted to the form. Staff also complete authenticator setup or verification. Development and test mode can display the code in the response when explicitly running with `NODE_ENV=development` or `test`. Keep these environments private.

For actual delivery configure `OTP_DELIVERY_URL` and `OTP_DELIVERY_TOKEN`. The API posts JSON containing `target`, `purpose`, `code` and `expiresIn` to the HTTPS endpoint with bearer authentication. The provider must route to the indicated destination and return a successful HTTP response. No default SMS, WhatsApp or email service is bundled. Order updates are in-app notifications for opted-in, linked shoppers.

## Workflow and API checks

1. Create a category, select it in the four-step product wizard and confirm stock, purity, net weight, packed weight, fees and sale window. Upload product photos and optional public authenticity documents. Publish. Later draft edits are staged until republished. Use a distinct SKU per purchasable configuration.
2. Sign in as a shopper. Add an available piece, change quantities, save the address and review the final server quote. Review the item and total again if the price changes. The client never collects a payment credential. PAN collection was removed because no verification service or applicable business rule was specified.
3. In simulation, choose failure and then success on the pending screen. The saved order must change state on the server. In manual mode an operator verifies the external receipt and records its reference in CRM. No simulated receipt is valid evidence of an external payment.
4. In CRM, paid orders start in Packing. Advance through packing, shipping and delivery. Optional tracking and customer updates are managed on the order. Pending reservations expire after 30 minutes on the website and 24 hours for staff-created orders. The periodic worker releases stock. Unshipped cancellation or an approved return restores recorded stock once.
5. In My Account, open the order to view the stored lines, payment and shipping state, tracking, updates, printable receipt and attached certificates. Request a return after delivery. Staff record the completed external refund reference in manual mode. The printable receipt is an order record, not a tax invoicing service.

Swagger is available at `/api/docs` on each API. Use `POST /api/v1/account/quote` before `POST /api/v1/account/orders`. Pass the quoted total as `expectedTotal`, a structured recipient, PIN and shipping address, payment method and accepted terms. `POST /api/v1/crm/orders/quote` prices the items before separate staff order fees. Supply a new `Idempotency-Key` on each new order or list edit, reusing the key only on a retry of the same body. Fetch the current receipt by order ID after placement or payment. Address writes merge by ID. Use the explicit delete operation for removal.

## Verification

Install dependencies in both API folders. From `bilva-backend`, run `npm test`. The integration suite starts both Express apps and a temporary MongoDB 7 replica set with no connection to the configured business database. The first run downloads the MongoDB test binary. Redis and external services are outside the test. A deliberate cart write failure checks rollback and may emit a test-only error log. The parity tests compare shared API source and Swagger paths. Build each project using `npm run build`.
