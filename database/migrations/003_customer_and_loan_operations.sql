-- FASTLEND operational controls. Apply after schema.sql.
-- Store provider references and hashes, not raw identity documents or OTPs.
CREATE TABLE IF NOT EXISTS customer_credentials (
 customer_id UUID PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE,
 password_hash TEXT NOT NULL, phone_verified_at TIMESTAMPTZ, email_verified_at TIMESTAMPTZ,
 failed_sign_in_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_sign_in_attempts >= 0),
 locked_until TIMESTAMPTZ, password_changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS verification_challenges (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
 channel VARCHAR(12) NOT NULL CHECK (channel IN ('sms','email')),
 purpose VARCHAR(24) NOT NULL CHECK (purpose IN ('registration','sign_in','password_reset','phone_change')),
 code_hash CHAR(64) NOT NULL, expires_at TIMESTAMPTZ NOT NULL, consumed_at TIMESTAMPTZ,
 failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts BETWEEN 0 AND 5),
 provider_message_ref VARCHAR(160), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_verification_challenges_active ON verification_challenges(customer_id,purpose,expires_at DESC) WHERE consumed_at IS NULL;
CREATE TABLE IF NOT EXISTS kyc_checks (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), customer_id UUID NOT NULL REFERENCES customers(id),
 application_id UUID REFERENCES loan_applications(id), provider VARCHAR(60) NOT NULL,
 provider_reference VARCHAR(160), status VARCHAR(20) NOT NULL CHECK (status IN ('pending','verified','failed','manual_review','expired')),
 result_code VARCHAR(80), evidence_hash CHAR(64), checked_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_kyc_customer_status ON kyc_checks(customer_id,status,created_at DESC);
CREATE TABLE IF NOT EXISTS affordability_assessments (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), application_id UUID NOT NULL REFERENCES loan_applications(id),
 policy_version VARCHAR(40) NOT NULL, monthly_income_kes NUMERIC(12,2) NOT NULL CHECK (monthly_income_kes >= 0),
 monthly_expenses_kes NUMERIC(12,2) NOT NULL CHECK (monthly_expenses_kes >= 0),
 existing_monthly_debt_kes NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (existing_monthly_debt_kes >= 0),
 proposed_monthly_repayment_kes NUMERIC(12,2) NOT NULL CHECK (proposed_monthly_repayment_kes >= 0),
 outcome VARCHAR(20) NOT NULL CHECK (outcome IN ('pass','refer','fail')), rationale_code VARCHAR(80) NOT NULL,
 assessed_by UUID REFERENCES staff_users(id), assessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_affordability_application ON affordability_assessments(application_id,assessed_at DESC);
CREATE TABLE IF NOT EXISTS credit_decisions (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), application_id UUID NOT NULL REFERENCES loan_applications(id),
 decision VARCHAR(16) NOT NULL CHECK (decision IN ('approved','rejected','refer')), policy_version VARCHAR(40) NOT NULL,
 reason_codes JSONB NOT NULL DEFAULT '[]'::jsonb, decided_by UUID NOT NULL REFERENCES staff_users(id),
 approved_by UUID REFERENCES staff_users(id), decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 CHECK (approved_by IS NULL OR approved_by <> decided_by)
);
CREATE INDEX IF NOT EXISTS idx_credit_decisions_application ON credit_decisions(application_id,decided_at DESC);
CREATE TABLE IF NOT EXISTS offer_acceptances (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), offer_id UUID NOT NULL REFERENCES loan_offers(id),
 customer_id UUID NOT NULL REFERENCES customers(id), disclosure_hash CHAR(64) NOT NULL,
 accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), source_ip_hash CHAR(64), user_agent_hash CHAR(64),
 UNIQUE(offer_id,customer_id)
);
CREATE TABLE IF NOT EXISTS loan_repayment_schedule (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), loan_id UUID NOT NULL REFERENCES loans(id),
 installment_number INTEGER NOT NULL CHECK (installment_number > 0), due_at TIMESTAMPTZ NOT NULL,
 principal_due_kes NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (principal_due_kes >= 0),
 interest_due_kes NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (interest_due_kes >= 0),
 fees_due_kes NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (fees_due_kes >= 0),
 amount_paid_kes NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (amount_paid_kes >= 0),
 status VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','partial','paid','overdue')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE(loan_id,installment_number)
);
CREATE INDEX IF NOT EXISTS idx_repayment_schedule_due ON loan_repayment_schedule(status,due_at);
CREATE TABLE IF NOT EXISTS disbursement_requests (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), loan_id UUID NOT NULL REFERENCES loans(id),
 idempotency_key VARCHAR(100) NOT NULL UNIQUE, amount_kes NUMERIC(12,2) NOT NULL CHECK (amount_kes > 0),
 recipient_phone_e164 VARCHAR(16) NOT NULL,
 status VARCHAR(20) NOT NULL DEFAULT 'pending_approval' CHECK (status IN ('pending_approval','approved','submitted','succeeded','failed','reversed','cancelled')),
 initiated_by UUID NOT NULL REFERENCES staff_users(id), approved_by UUID REFERENCES staff_users(id),
 provider_reference VARCHAR(160), request_payload_hash CHAR(64), callback_payload_hash CHAR(64),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 CHECK (approved_by IS NULL OR approved_by <> initiated_by)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_disbursement_provider_reference ON disbursement_requests(provider_reference) WHERE provider_reference IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_disbursement_status_created ON disbursement_requests(status,created_at DESC);
CREATE TABLE IF NOT EXISTS repayment_allocations (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), payment_event_id UUID NOT NULL REFERENCES payment_events(id),
 schedule_id UUID NOT NULL REFERENCES loan_repayment_schedule(id),
 principal_kes NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (principal_kes >= 0),
 interest_kes NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (interest_kes >= 0),
 fees_kes NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (fees_kes >= 0),
 allocated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE(payment_event_id,schedule_id),
 CHECK (principal_kes + interest_kes + fees_kes > 0)
);
CREATE TABLE IF NOT EXISTS customer_complaints (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), customer_id UUID REFERENCES customers(id),
 reference_code VARCHAR(40) NOT NULL UNIQUE, category VARCHAR(40) NOT NULL, description TEXT NOT NULL,
 status VARCHAR(20) NOT NULL DEFAULT 'received' CHECK (status IN ('received','in_review','resolved','escalated','closed')),
 assigned_staff_id UUID REFERENCES staff_users(id), resolution_summary TEXT,
 received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), resolved_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS data_subject_requests (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), customer_id UUID REFERENCES customers(id),
 request_type VARCHAR(24) NOT NULL CHECK (request_type IN ('access','correction','deletion','objection','restriction','portability')),
 identity_verification_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (identity_verification_status IN ('pending','verified','failed')),
 status VARCHAR(20) NOT NULL DEFAULT 'received' CHECK (status IN ('received','in_review','completed','declined')),
 due_at TIMESTAMPTZ, completed_at TIMESTAMPTZ, assigned_staff_id UUID REFERENCES staff_users(id),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
