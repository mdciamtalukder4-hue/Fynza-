# docs — everything that is not the app itself

| Path | What is inside |
|---|---|
| `HANDOFF.md` | Notes for a new developer/session: where things are, decisions made, what each round changed. |
| `SETUP-BN.md` | First-time Supabase set-up steps (Bangla, phone only). Older; the live database history is the source of truth. |
| `reports/` | `SECURITY-AUDIT-BN.md`, `FULL-AUDIT-BN.md` (honest status of everything requested), `REMEDIATION-REPORT-BN.md` (security fixes). |
| `database/` | SQL that was applied to Supabase, with backups and rollback files (`applied-*`, `backup-*`) plus the early schema files and SQL tests. |
| `tests/` | Browser test harness (fake Supabase + headless Chromium). See `tests/README.txt`. |
| `design-sources/` | Source files for the intro video and its sound. |
