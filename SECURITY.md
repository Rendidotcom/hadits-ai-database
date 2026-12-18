# Security Policy

## Protecting Secrets & API Keys

- **Never commit `.env`, `.env.local`, or credential files** into this repository.
- Keep `GEMINI_API_KEY` and any future database/API credentials strictly inside server-side environment variables (or AI Studio **Settings > Secrets**).
- Never prefix private keys with `VITE_` so secrets are never bundled into browser JavaScript.
- The `credentials/` directory is ignored in `.gitignore` except for `credentials/.gitkeep`.

## Reporting a Vulnerability

If you discover a security issue or accidentally exposed credential:

1. Immediately revoke and rotate the affected key in Google AI Studio / Google Cloud Console.
2. Do not open a public GitHub issue containing live secrets or exploit payloads.
3. Contact the repository maintainer directly via GitHub security advisories.
