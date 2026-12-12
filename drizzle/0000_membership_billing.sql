CREATE TABLE membership_offers (
 id TEXT PRIMARY KEY NOT NULL, token TEXT NOT NULL UNIQUE,
 name TEXT NOT NULL, email TEXT NOT NULL, amount_minor INTEGER NOT NULL CHECK(amount_minor >= 200 AND amount_minor <= 1000000),
 months INTEGER NOT NULL CHECK(months IN (3,6,12)), mode TEXT NOT NULL CHECK(mode IN ('test','live')),
 status TEXT NOT NULL DEFAULT 'draft', created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 created_by TEXT NOT NULL, terms_version TEXT NOT NULL, consent_at INTEGER,
 checkout_started_at INTEGER, checkout_id TEXT UNIQUE, checkout_url TEXT,
 customer_id TEXT, payment_intent_id TEXT UNIQUE, price_id TEXT, schedule_id TEXT UNIQUE,
 subscription_id TEXT UNIQUE, next_payment_at INTEGER, term_end INTEGER,
 lease_until INTEGER NOT NULL DEFAULT 0, last_error TEXT, updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE billing_payments (
 id TEXT PRIMARY KEY NOT NULL, offer_id TEXT NOT NULL REFERENCES membership_offers(id),
 kind TEXT NOT NULL, amount_minor INTEGER NOT NULL, currency TEXT NOT NULL,
 status TEXT NOT NULL, occurred_at INTEGER NOT NULL, paid_at INTEGER,
 invoice_url TEXT, attempt_count INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX billing_payments_offer_idx ON billing_payments(offer_id);
--> statement-breakpoint
CREATE TABLE stripe_events (
 id TEXT PRIMARY KEY NOT NULL, type TEXT NOT NULL, created_at INTEGER NOT NULL, processed_at INTEGER NOT NULL
);
