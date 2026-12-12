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
3. Copy `.env.example` to `.env`.
4. Run `npm run dev`.
5. Open http://localhost:3000.

## Current functionality
- Responsive public homepage and illustrative calculator.
- Public FAQ, privacy-notice draft, terms draft, contact information page.
- Staff portal setup placeholder.
- API health and product-information endpoints.
- Rate limiting and security headers.
- PostgreSQL schema foundation for customers, consent records, applications, offers, loans, payments, double-entry ledger entries and audit logs.

## Deliberately not enabled
Real customer registration, loan applications, staff sign-in, credit decisions, loan disbursement and M-Pesa payment processing are disabled. The site does not collect borrower identity documents or payment credentials. Do not enable these features until the company has configured a durable database, approved loan pricing and disclosures, production authentication/MFA, access controls, data protection controls, fraud controls, payment reconciliation and operational approval workflows.

The calculator's 18% annual rate and product ranges are illustrative placeholders only, not FASTLEND's approved prices or offers.

## Production requirements
- Verify the legal entity's current CBK authorisation and scope before launch.
- Approve product pricing, fees, terms, affordability and collections policies.
- Complete the company's Kenya Data Protection Act compliance work, privacy notice, lawful-basis mapping, retention schedule, data-subject request process and any required DPIA.
- Configure secure customer identity verification and consent capture.
- Configure staff authentication with MFA, role-based permissions, audit trails and maker-checker approval.
- Integrate Daraja using server-side secrets, validated callbacks, idempotency, transaction reconciliation and tested reversal handling.
- Add monitoring, alerting, backups, restore tests and incident response procedures.
- Conduct security testing before processing live borrower data or money.
