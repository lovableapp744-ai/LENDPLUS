# FASTLEND production launch checklist

This checklist is a gate, not a claim that FASTLEND has completed these controls.

## Company and product approval
- [ ] Confirm legal entity name, registration and current CBK authorisation scope.
- [ ] Approve product types, customer eligibility, principal limits and repayment terms.
- [ ] Approve interest calculation method, fees, taxes, total cost examples and default treatment.
- [ ] Approve affordability, creditworthiness, complaints, hardship and collections policies.
- [ ] Obtain legal review of customer agreements and all marketing claims.

## Data protection and customer onboarding
- [ ] Complete data inventory, purpose/lawful-basis mapping and retention schedule.
- [ ] Confirm ODPC registration/obligations and complete any required DPIA before high-risk processing.
- [ ] Publish final privacy notice and customer rights / complaints channels.
- [ ] Implement identity verification through approved provider; avoid storing raw identity documents unless necessary.
- [ ] Implement explicit, versioned consent records and customer account recovery.
- [ ] Implement data-subject request, correction, objection and deletion workflows.

## Security and operations
- [ ] Provision durable managed PostgreSQL with private networking, backups and tested restore.
- [ ] Configure staff authentication, MFA, role-based permissions and least privilege.
- [ ] Implement session rotation, secure cookies, CSRF protections and login throttling.
- [ ] Implement immutable audit trails and maker-checker approval for sensitive actions.
- [ ] Add secrets management, monitoring, alerting, incident response and vulnerability management.
- [ ] Complete independent penetration testing and remediate findings.

## Payments and lending ledger
- [ ] Configure production Daraja credentials only as Render secrets.
- [ ] Validate callback authenticity and schema; enforce idempotency on provider transaction IDs.
- [ ] Implement payment reconciliation, reversals, refunds and exception handling.
- [ ] Implement double-entry ledger and daily balancing.
- [ ] Implement disbursement approvals and verified beneficiary checks.
- [ ] Run sandbox end-to-end tests before controlled production pilot.

## Current deployment state
- [x] GitHub repository created and populated.
- [x] Public Render web service deployed.
- [x] API health endpoint implemented.
- [x] Security headers and API rate limiting added.
- [x] Informational pages and draft notices added.
- [ ] Production database not provisioned or connected.
- [ ] Staff and customer authentication not enabled.
- [ ] Applications, loan decisions, disbursement and M-Pesa transactions remain disabled.
