-- Apply after database/schema.sql. Safe to run more than once.
ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS mfa_secret_enc TEXT;
ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
UPDATE staff_users SET mfa_enabled = TRUE WHERE mfa_secret_enc IS NOT NULL AND mfa_enabled = FALSE;
