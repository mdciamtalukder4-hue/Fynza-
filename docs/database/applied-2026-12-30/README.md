# applied-2026-12-30 — what changed and how to undo it

All DB changes here are ADDITIVE (nothing existing was changed or deleted). Each was first run inside one transaction together with its test, ending with an
error on purpose (so nothing stayed), and only then applied for real (`apply_migration`). Afterwards the live DB was checked (3 users, 1 post, no test rows left).

| file | what | undo |
|---|---|---|
| v71_mentions.sql | @mention notifications for posts/comments, `user_settings.who_can_mention` (everyone/friends/nobody), 'mention' added to allowed notification types, 3 new functions + 2 triggers (not callable by app users) | v71_ROLLBACK.sql |
| v71_TEST_block.sql / v71_TEST_RESULT.txt | 24 checks, all matched | |
| v72_study_history.sql | table `study_sessions` (own rows only, 500-row cap) so the study timer history can live in the account | v72_ROLLBACK.sql (deletes saved study history in accounts) |
| v72_TEST_block.sql | 17 checks, all matched (result printed by the run; same style as v71) | |

Edge function `command-ai` v3 (Gemini answers requested in Bengali): source = `docs/database/applied-2026-12-21/command-ai_index.ts` (the deployed file was compared and is identical). NOT verified: no GEMINI_API_KEY is set.

App-side (no DB change): Workspace Calendar / Activity / Departments views (`src/work2.jsx`), mention links in posts/comments (`MentionText` in `src/feed.jsx`), toast timer fix (`src/ui.jsx`).

Status words: v71 Verified in DB test + mocked-app test, Not tested on a real phone. v72 same. Workspace views: mocked-app test only. command-ai Bengali: Fixed but Not Tested.
