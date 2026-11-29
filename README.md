# Moadian POS bridge

A dependency-free Node.js bridge that maps orders from POS / CRM / WooCommerce sources into
Iranian National Tax Administration (Moadian) e-invoice packets, and submits them with
certificate-based JWS authentication. No npm dependencies, no database in v1.

## Architecture

```
tavpos.com POS API  ─┐
posmana.com CRM     ─┼─> src/sources.js ─> src/normalize.js ─> Moadian invoice packet
WooCommerce REST    ─┘                                          │
                                                               ▼
                                  src/moadian.js: nonce → RS256 JWS → /invoice
```

`src/server.js` exposes the bridge to the POSMana Android client and other consumers:

| Endpoint | Purpose |
|---|---|
| `GET /health` | liveness |
| `GET /config` | which required env vars are missing (never prints values) |
| `GET /invoice/preview` | sample invoice from `test/fixtures/order.json`, no network |
| `GET /sources/woocommerce` | WooCommerce orders (requires consumer key/secret) |
| `GET /sources/crm` | POSMana WordPress REST posts/pages (plain permalinks) |
| `GET /sources/tavpos` | tavpos.com orders (requires token) |
| `GET /moadian/server-information` | authenticated Moadian status call |
| `POST /invoice/submit` | submit `{ "invoice": ... }` or a raw order |

## Quick start

```bash
node --test          # run all tests (no network, no credentials)
node src/cli.js check
node src/cli.js preview
node src/server.js   # http://localhost:8787/health
```

Copy `.env.example` to `.env` and fill values, or export them in the shell. The server reads
`process.env` directly; no dotenv package is included.

## Required secrets / variables

| Name | Purpose |
|---|---|
| `MOADIAN_CLIENT_ID` | Moadian client identifier |
| `MOADIAN_PRIVATE_KEY_PATH` | Path to the RSA private key (PEM) |
| `MOADIAN_CERTIFICATE_PATH` | Path to the signing certificate (PEM or base64) |
| `MOADIAN_TAX_ID` | Seller tax id written to `header.tins` |
| `WOO_CONSUMER_KEY`, `WOO_CONSUMER_SECRET` | WooCommerce REST credentials |
| `TAVPOS_TOKEN` | Bearer token for the tavpos.com POS API |
| `CRM_BASE_URL` | WordPress REST base; defaults to `https://posmana.com/wp/index.php?rest_route=` |
| `WOO_REST_MODE` | `plain` (default, matches live site) or `pretty` |
| `MOADIAN_BASE_URL` | Defaults to `https://tp.tax.gov.ir/requestsmanager/api/v2/` |
| `MOADIAN_INVOICE_PATH` | Defaults to `invoice` |
| `PORT` | Bridge server port, default 8787 |

Never commit keys, certificates, `.env`, or tokens. `.gitignore` excludes them.

## Reference implementations consulted

- `BaseMax/moadian-api-example` — nonce → JWS → server-information flow (PHP), base URL and header format.
- `arjavand/moadian` — Python `TaxApi`, packet shape and invoice fields.
- `thisiskarimi/moadian2` — Python v2 client, `send_invoice` and fiscal-id usage.
- `ErtebateWeb/pytax` — token/normalizer samples for Moadian payloads.
- Local projects: `posmana-android` (REST consumer), `posmana-cms` / `posmana.com/wp`, `tavpos-com`.

## Limitations

- Invoice field mapping is a starting scaffold: verify every field against the current official
  Moadian technical document before sending real invoices. Amounts are assumed to be integer
  rials; VAT defaults to 9%.
- `GET /sources/*` endpoints are pass-through proxies and require live credentials.
- No retries, queue, idempotency store, or audit log yet — add before production use.
- No government branding or official claims are reproduced from the reference apps.

## Related roadmap

Crypto settlement and the USDT watch-only / hard-trust wallet live in
https://github.com/imanbarati/x402-usdt-wallet . Phase 3 of that roadmap links
x402 settlement to this bridge's `POST /invoice/submit`.

## Payment-to-invoice handoff (x402 settlement -> Moadian)

| Endpoint | Purpose |
|---|---|
| `POST /orders/:id/payment-link` | creates an x402 resource link for an order, status `pending` |
| `GET /payments/:id` | payment status |
| `GET /payments` | all payment records |
| `POST /payments/webhook` | signed settlement callback; marks the order paid and builds the invoice |

The webhook requires `X-Signature: sha256=<HMAC-SHA256(body, WEBHOOK_SECRET)>`; unsigned
requests get 401. A signed settlement sets `status: paid`, stores the tx hash and payer,
and returns a validated Moadian invoice ready for `POST /invoice/submit`. Records persist to
`BRIDGE_DATA_DIR/payments.json` (gitignored).

Set `RAILS_URL` to the Worker base URL and `WEBHOOK_SECRET` to the same value configured in
the x402 Worker for this bridge to accept its callbacks.

Verified locally: 7/7 tests pass, and an HTTP smoke test covered link creation (201),
unsigned webhook (401), signed webhook (paid, invoice `errors: []`) and final state.
