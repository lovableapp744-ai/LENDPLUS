# FASTLEND

FASTLEND is a Kenyan digital-lending platform foundation. The public information website is deployed at https://fastlend.onrender.com.

## Current deployment
- GitHub: https://github.com/lovableapp744-ai/LENDPLUS
- Render: https://dashboard.render.com/web/srv-dcejvk59el5s73b0tgtg
- Runtime: Node.js 20+
- Start command: `npm start`
- Region: Frankfurt
- Automatic deploys from `main`: enabled

## Local development
1. Install Node.js 20+.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and configure the values.
4. Run `npm run dev`.
5. Open http://localhost:3000.

## Implemented
- Responsive public homepage and illustrative calculator.
- Public FAQ, contact, privacy-notice draft and terms draft.
- PostgreSQL schema for customers, staff, consent records, applications, offers, loans, payment events, ledger entries and audit logs.
- Additional migration for verification challenges, KYC provider references, affordability assessments, maker-checker credit decisions and disbursement controls, repayment schedules, complaints and data-subject requests.
- Repeatable database migration runner with migration history.
- API rate limits, security headers and health checks.
- Staff portal with database-backed sessions, password verification, mandatory TOTP authenticator codes, role checks and audit events.
- Staff application queue and a controlled action to assign a submitted application for review.
- One-time initial administrator bootstrap script; it never overwrites an existing account.

## Still disabled / not production-ready
- No production database is currently provisioned or connected.
- Staff sign-in therefore remains unavailable until a durable PostgreSQL database is configured and the schema is applied.
- Customer self-registration, identity/phone verification and customer login are not enabled.
- Customer application intake is deliberately disabled.
- No automated credit scoring, approval/rejection, offer issuance, loan agreement acceptance, disbursement, M-Pesa STK/callback processing or repayment reconciliation is enabled.
- The privacy notice and terms are drafts requiring company/legal review.
- Loan calculator rate and displayed product ranges are illustrative only and must not be treated as approved pricing.

## Database and staff setup
1. Provision a durable PostgreSQL database appropriate for regulated borrower data. Do not use ephemeral storage or a temporary/free database for live customer records.
2. From a secure environment, run `npm run db:migrate` to apply `database/schema.sql` and ordered SQL migrations. Review the SQL and migration history with the database owner before production use.
3. Configure Render environment variables: `DATABASE_URL`, `SESSION_SECRET` (at least 32 random characters), `STAFF_MFA_ENCRYPTION_KEY` (32 random bytes encoded as 64 hexadecimal characters), and `PUBLIC_APP_URL=https://fastlend.onrender.com`. Keep all secrets in Render's secret environment settings; never commit them.
4. In a secure one-off environment, run `npm run bootstrap:staff` with `DATABASE_URL`, `BOOTSTRAP_STAFF_EMAIL`, `BOOTSTRAP_STAFF_PASSWORD` (14+ characters), `BOOTSTRAP_STAFF_TOTP_SECRET` (a newly generated Base32 authenticator seed), and `STAFF_MFA_ENCRYPTION_KEY`. The script creates the first admin only if the email does not already exist. Immediately store the TOTP seed in the company's approved authenticator/secret vault and remove the one-off bootstrap variables.
5. Sign in at `/staff` with the admin email, password and six-digit authenticator code.

The staff queue only supports starting a review and assigning the application to a loan officer. Additional operational tables are data-model foundations only; they do not implement or authorize automated credit decisions, KYC, disbursement or payment processing. It does not grant authority to approve credit or disburse funds. Those functions require an approved credit policy, offer disclosures, maker-checker controls and further implementation/testing.

## Production launch gates
- Verify the legal entity's current CBK authorisation and scope.
- Approve loan pricing, fees, term limits, affordability and collections policies.
- Complete Kenya Data Protection Act compliance, privacy notice, lawful-basis mapping, retention schedule, data-subject request process and any required DPIA.
- Configure customer identity and phone verification, consent capture and customer authentication.
- Implement credit assessment, human review, documented decisions, formal offers and customer acceptance.
- Integrate Daraja with server-side secrets, callback validation, idempotency, ledger posting, reconciliation and reversal handling.
- Implement approved disbursement rails and maker-checker controls.
- Add monitoring, alerting, backups, restore tests and incident response.
- Conduct independent security testing before processing live borrower data or money.
