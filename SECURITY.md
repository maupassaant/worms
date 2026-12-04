# Security

## Reporting a vulnerability

Please do not open a public issue. Report it privately through GitHub:
**Security → Report a vulnerability** on this repository. Include the steps to reproduce and the
version (commit) affected. You will get an answer within a week.

## Scope

Worms handles confidential deal documents, so these reports matter most:

- reading a deal, a document or an export without being a member of the deal
  (`requireDeal`, `loadDeal`);
- exporting without a recorded human approval (`requireApproval`);
- a citation shown as verified when the passage is not in the document;
- secrets leaking into logs, exports, the repository or the static tour.

## Running Worms safely

- Keep secrets in environment variables only (`.env.example` lists them). `npm run check` scans
  tracked files and Git history for secrets.
- Set `SESSION_SECRET` in production, and `WORMS_SECURE_COOKIE=1` behind HTTPS.
- Never set `WORMS_AUTOLOGIN` outside a demo: it bypasses authentication.
- The demo accounts share a public password. Create real accounts before loading real data.
- `materials/` and `demo/` are tracked by Git: never put confidential documents there.
