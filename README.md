# FASTLEND

Kenyan digital lending platform foundation.

## Included
- Responsive public homepage
- Interactive illustrative loan repayment calculator
- Express backend with health and product endpoints
- Security headers and request-size limits
- Initial PostgreSQL schema for future implementation

## Run locally
1. Install Node.js 20+.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Run `npm run dev`.
5. Open http://localhost:3000.

## Important
This is a development starter, not a production lending system. The calculator rate is illustrative and is not an approved FASTLEND price. Online applications, identity checks, credit decisions, disbursement and M-Pesa collection are intentionally not enabled yet.

Before handling real borrowers, the company must verify its current CBK authorisation and applicable legal obligations, approve loan terms and disclosures, and complete privacy, security, fraud, credit assessment, payment reconciliation and operational controls. Do not put API keys, customer records, identity documents or production secrets in GitHub.

## Next milestones
1. Confirm licence details and approved products, fees, rates and terms.
2. Implement customer accounts, consent, applications and staff roles.
3. Add secure identity and credit assessment integrations.
4. Integrate Daraja repayments with authenticated callbacks, idempotency and reconciliation.
5. Add controlled disbursement, maker-checker approvals, ledger and audit logs.
6. Complete privacy, security and production readiness reviews.
