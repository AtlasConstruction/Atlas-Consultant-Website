# Atlas Consultant Admin Security and Recovery

## Current Storage

- Tender records, contractor records, payment records, download approvals, download history, and Admin security metadata are stored in the private `tenders/store.json` Vercel Blob object.
- Tender and BOQ files are stored as private Vercel Blob objects under the tender storage namespace.
- The public application must never expose the private Blob token or a permanent private document URL.

## Required Environment Variables

- `TENDERS_ADMIN_SECRET`: existing first-step Admin Secret Code. It is never returned to the browser.
- `ADMIN_SESSION_SECRET`: new long random secret used for OTP hashing and session token derivation. Configure a separate value in Preview and Production.
- `RESEND_API_KEY`: server-side Resend API key with sending permission.
- `ADMIN_EMAIL`: registered Admin destination for OTP and security alerts.
- `EMAIL_FROM`: verified `atlasconsultant.in` sender address.

## Backup Recommendation

The current application does not contain an automated daily backup job. Before production activation, configure a private scheduled backup for:

1. `tenders/store.json`.
2. Private tender and BOQ Blob objects.
3. Payment proofs and QR assets.
4. Security event records.

Backups must use a separate access-controlled storage location and must not be placed in `public/` or committed to Git.

## Phase 2 Security Controls

- Admin sessions have a 60-minute absolute lifetime and a 10-minute inactivity timeout.
- The dashboard warns after 9 minutes of inactivity with a 60-second countdown. Continue Session refreshes inactivity only; it does not extend the absolute session expiry.
- Security settings and event logs are available only after Admin authentication.
- Emergency controls are protected by a separate, action-specific, single-use email OTP. Purchase/download suspension is enforced by the server APIs.
- The existing Store schema is normalized with `adminActionChallenges` and `securityControls` fields without changing existing tender, payment, contractor, or document records.

Recovery codes are intentionally not enabled as a login bypass in this phase. A secure recovery-code system requires an approved operator enrollment and storage/revocation policy before it can be enabled safely. Until then, recovery is performed by authorized infrastructure access using the procedure below.

## Recovery Procedure

1. Revoke all Admin sessions from Security Settings, or rotate `ADMIN_SESSION_SECRET` and redeploy if the dashboard is unavailable.
2. Preserve the current private Blob snapshot before restoring anything.
3. Restore `store.json` and private document objects from the most recent verified backup.
4. Validate tender IDs, payment records, UTR references, download history, and private document availability.
5. Run the Admin authentication and protected-document checks before reopening access.

Never reset the production store or restore over current records without explicit approval and a second backup.

## Preview Status

The V1.1 authentication migration is deployed to a Vercel Preview deployment only. Production has not been changed.
