# Security
This is an educational civic-awareness prototype, not an official election service or a production identity platform.

## Reporting
Please report security issues privately to the project maintainer (use GitHub's private vulnerability reporting feature if enabled). Avoid posting credentials, voter details or exploitable reports in public issues.

## Deployment checklist
- Keep server API keys in runtime secrets; never use a Firebase browser API key for server-side Gemini requests.
- Restrict the browser Firebase key to the required Firebase APIs and authorized origins and verify your Firestore rules separately.
- If a secret appears in Git history, revoke or rotate it in the issuing provider before relying on code changes. Do not copy keys into a report.
- Keep dependencies up to date and run the unit/browser tests before releasing.
- Do not enter real Aadhaar numbers or personal contact details in the voter registration demo.

No security or uptime guarantee is implied.
