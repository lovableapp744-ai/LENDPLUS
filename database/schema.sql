-- FASTLEND PostgreSQL foundation.
-- Run only against a durable production database after the company's data map and retention schedule are approved.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(120) NOT NULL,
  phone_e164 VARCHAR(16) NOT NULL UNIQUE,
  email VARCHAR(254),
  account_status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (account_status IN ('pending','active','locked','closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS staff_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(24) NOT NULL CHECK (role IN ('admin','loan_officer','finance','support','compliance','read_only')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  mfa_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  mfa_secret_enc TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ
);
ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS mfa_secret_enc TEXT;
ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS customer_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id),
  consent_type VARCHAR(60) NOT NULL,
  policy_version VARCHAR(40) NOT NULL,
  consented BOOLEAN NOT NULL,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  source_ip_hash TEXT,
  user_agent TEXT
);

CREATE TABLE IF NOT EXISTS loan_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id),
  requested_amount_kes NUMERIC(12,2) NOT NULL CHECK (requested_amount_kes > 0),
  requested_term_days INTEGER NOT NULL CHECK (requested_term_days BETWEEN 1 AND 365),
  purpose VARCHAR(500) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted','under_review','approved','rejected','cancelled')),
  assigned_staff_id UUID REFERENCES staff_users(id),
  decision_reason_code VARCHAR(60),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS loan_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL UNIQUE REFERENCES loan_applications(id),
  principal_kes NUMERIC(12,2) NOT NULL CHECK (principal_kes > 0),
  interest_kes NUMERIC(12,2) NOT NULL CHECK (interest_kes >= 0),
  fees_kes NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (fees_kes >= 0),
  total_repayable_kes NUMERIC(12,2) NOT NULL CHECK (total_repayable_kes >= principal_kes),
  term_days INTEGER NOT NULL CHECK (term_days > 0),
  due_at TIMESTAMPTZ NOT NULL,
  disclosure_version VARCHAR(40) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','issued','accepted','expired','withdrawn')),
  approved_by UUID REFERENCES staff_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id),
  offer_id UUID NOT NULL UNIQUE REFERENCES loan_offers(id),
  principal_kes NUMERIC(12,2) NOT NULL CHECK (principal_kes > 0),
  outstanding_kes NUMERIC(12,2) NOT NULL CHECK (outstanding_kes >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active','paid','overdue','written_off','cancelled')),
  disbursed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider VARCHAR(24) NOT NULL,
  provider_transaction_id VARCHAR(100) NOT NULL,
  checkout_request_id VARCHAR(100),
  loan_id UUID REFERENCES loans(id),
  phone_e164 VARCHAR(16),
  amount_kes NUMERIC(12,2) NOT NULL CHECK (amount_kes > 0),
  currency CHAR(3) NOT NULL DEFAULT 'KES',
  status VARCHAR(20) NOT NULL CHECK (status IN ('received','confirmed','failed','reversed','reconciled')),
  raw_payload_hash TEXT NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(provider, provider_transaction_id)
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loan_id UUID REFERENCES loans(id),
  payment_event_id UUID REFERENCES payment_events(id),
  entry_type VARCHAR(24) NOT NULL CHECK (entry_type IN ('disbursement','repayment','fee','interest','reversal','adjustment')),
  debit_kes NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (debit_kes >= 0),
  credit_kes NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (credit_kes >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((debit_kes > 0 AND credit_kes = 0) OR (credit_kes > 0 AND debit_kes = 0))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_staff_id UUID REFERENCES staff_users(id),
  actor_customer_id UUID REFERENCES customers(id),
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_applications_customer_created ON loan_applications(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_applications_status_created ON loan_applications(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_loans_customer_status ON loans(customer_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_loan_received ON payment_events(loan_id, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_entity_created ON audit_logs(entity_type, entity_id, created_at DESC);
