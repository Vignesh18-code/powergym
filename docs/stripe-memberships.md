# Fixed-term membership billing

Staff desk: `/staff/memberships`. Customer offers: `/join/<random-token>`.
The marketing homepage and its animation system remain unchanged.

## Implemented flow

1. A staff member signed in through Sites as `vignesh.teach01@gmail.com` creates a draft with the customer's name/email, final monthly AED amount and 3, 6 or 12 months. The server validates amounts in integer fils and persists the draft in D1. Repeated submissions use a request ID. Links expire after seven days.
2. The customer sees the amount, number of payments, total commitment and merchant descriptor. They explicitly authorise saving their card and charging the fixed monthly plan. Card details go directly to Stripe hosted Checkout. Only a secret random offer token resolves customer pages; those pages do not expose names, email addresses, internal IDs or other customers' records.
3. Checkout takes the **first monthly payment** in payment mode and saves the card using `setup_future_usage=off_session`. A verified webhook retrieves the canonical Checkout Session and PaymentIntent and records the first payment.
4. The backend creates a future subscription schedule for **the remaining 2, 5 or 11 monthly payments**, with `end_behavior=cancel` and no proration. Therefore the first payment plus the schedule equals 3, 6 or 12 instalments. A lost webhook cannot accidentally create an open-ended subscription. Renewal starts one calendar month after the first charge (UTC, clamped at month end); subsequent billing follows that date. The returned Stripe phase end date is stored and shown.
5. Invoice and schedule webhooks keep payment records and membership state current. Stripe's retry settings apply to unpaid invoices; retries do not create additional membership periods. Staff can refresh from Stripe to reconcile a missed delivery. Cancellation/refunds remain staff actions in Stripe, not automatic decisions by this app.

No customers, charges, keys or subscriptions were created in Stripe while implementing this change. Local tests use synthetic records in an in-memory SQLite database.

## Runtime and access

`npm run build:site` builds the React app under `dist/client` and a Worker under `dist/server`. `.openai/hosting.json` retains the existing project ID, declares D1 as `DB`, and no longer declares static hosting. The packaging helper includes the schema migration under `.openai/drizzle`. The Worker uses the `ASSETS` binding to serve existing frontend files.

The existing GitHub Pages command `npm run build` remains a static marketing build; Pages cannot execute this payment backend. Staff/payment pages on a static-only host display a server-unavailable error. The Sites build excludes ignored `public/newassets` originals and includes the optimised assets the page actually uses.

The deployed Worker relies on Sites' verified `oai-authenticated-user-id` and `oai-authenticated-user-email` headers for staff authorisation. Every staff API checks both identity and the configured email. Do not expose this Worker on a host that allows clients to forge those headers. Local preview injects a synthetic owner identity **only through a loopback-only Vite development middleware**, which is absent from the deployed bundle.

POST APIs require same-origin JSON. Webhooks use the raw body, HMAC-SHA256 signatures and a five-minute timestamp tolerance. Events are acknowledged only after successful processing. The ledger uses unique payment IDs and retrieves current invoice state so old failure events cannot overwrite successful payments. Offer leases and Stripe idempotency keys prevent duplicate side effects. A schedule lookup by customer and metadata recovers lost schedule responses beyond Stripe's idempotency retention. Setup delayed past the first renewal date requires staff review rather than silently back-charging.

## Configuration still required

The published integration defaults to disabled test mode. Set secrets through the Sites environment-variable tools or approved secret settings; never place them in client code or Git.

| Variable | Purpose |
| --- | --- |
| `STRIPE_SECRET_KEY` | Stripe test restricted/secret key, then separately approved live key. Server only. |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for this endpoint and mode. Server only. |
| `BILLING_MODE` | `test` or `live`; key mode must agree. |
| `BILLING_STAFF_EMAIL` | `vignesh.teach01@gmail.com`. |
| `APP_ORIGIN` | Canonical HTTPS origin for customer return URLs. |
| `BILLING_PUBLIC_ENDPOINT_READY` | Set `true` only after verifying public customer and webhook reachability. |
| `BILLING_ENABLED` | Set `true` only after credentials, access and testing are complete. |

The key must belong to `acct_1TPQXqCgrIH1pyKg`; the server verifies this before creating Checkout. Relevant API permissions: account read, Checkout Sessions read/write, PaymentIntents read, Products/Prices write, Customers read, Subscriptions read, Subscription Schedules read/write and Invoices read. Verify the exact restricted-key scopes in Stripe when provisioning.

The existing Site remains owner-private. Stripe cannot send its signed webhook through an interactive ChatGPT sign-in page, nor can customers open private membership links. Activation requires an approved public Site audience or a separately approved public deployment. Do not put a Sites bypass token in a webhook URL. On a public Site, staff routes remain protected by the email check; the customer summary is accessible only with the random offer link.

Stripe currently identifies the merchant as Body Perfect Holistic Dieting & Weight Control Services LLC, website bodyperfect.ae and descriptor BODYPERFECT CLINIC. Those account details were not changed. The customer summary discloses the merchant identity. Confirm Power Gym's coverage with the account owner/Stripe before live activation; changing website branding in this app does not update Stripe's business profile.

## Webhook configuration

Endpoint: `https://hadkaur-fitness-vignesh.poisedbud2.chatgpt.site/api/stripe/webhook`

Use snapshot events with API version `2026-11-18.endive`:

- `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`
- `invoice.paid`, `invoice.payment_failed`, `invoice.payment_action_required`, `invoice.marked_uncollectible`, `invoice.voided`
- `customer.subscription.updated`, `customer.subscription.deleted`
- `subscription_schedule.updated`, `subscription_schedule.completed`, `subscription_schedule.canceled`, `subscription_schedule.aborted`, `subscription_schedule.released`

Keep test and live secrets separate. Test records retain their mode and cannot be checked out or reconciled with another mode's key.

## Verification

`npm test` covers exact term counts; integer amounts; calendar boundaries; signature tampering/expiry/rotation; staff access; CSRF; disabled configuration; duplicate draft requests; duplicate events; schedule/API failures; lost schedule responses; failed invoices recovered later; out-of-order failures; unpaid/wrong-mode/wrong-amount sessions; and late-setup safety. Existing animation tests also remain green.

Browser QA covered desktop staff form/draft creation and record details, mobile customer summary, AED 250 × 6 = AED 1,500, disabled payment state, page overflow and console errors. No actual Stripe Checkout, webhook delivery or test-clock end-to-end run has occurred because Stripe secrets/public ingress are not configured.

Before enabling live mode, run a Stripe sandbox checkout and verify the first payment, future schedule, signature verification and database ledger. Exercise failed/3DS renewal invoices, duplicate deliveries, expiration and all three end dates with test clocks or dedicated sandbox fixtures. Then confirm the approved merchant identity, agreed cancellation/refund terms, tax-inclusive monthly amounts, Stripe Billing fees and invoice recovery settings. These are launch tasks, not implemented business-policy assumptions.

Reference: [subscription schedules](https://docs.stripe.com/billing/subscriptions/subscription-schedules), [saving payment details](https://docs.stripe.com/payments/checkout/save-during-payment?ui=full-page), [webhooks](https://docs.stripe.com/webhooks).
