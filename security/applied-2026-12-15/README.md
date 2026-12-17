# Remediation migrations applied live on 2026-12-15 (Supabase project izyromjlcqxuefnfuwnf)
Each has a rollback in ../backup-2026-12-15/ . None deletes user data. No row-data backup exists (metadata only).

| Version | What | Rollback |
|---|---|---|
| v54 security_fix_org_delete_null_role | org_delete: non-members (role NULL) could delete any organization. Now owner only. | restore `org_delete` from ../backup-2026-12-15/functions.json |
| v55 revoke_anon_and_excess_privileges | anon lost ALL table/sequence privileges + execute on all functions except get_profile_details, login_failed, login_status, username_available. authenticated lost TRUNCATE/REFERENCES/TRIGGER. Default privileges for role postgres changed too. | ../backup-2026-12-15/rollback_grants_exact.sql |
| v56 login_lock_per_ip | login_failed/login_status keyed by sha256(email + caller address). Adds nullable columns email_key, ip_key. | ../backup-2026-12-15/rollback_login_lock.sql |
| v57 login_reset_own_address_only | login_reset clears only the caller's own address counter | same file |
| v59 storage_posts_stories_read_follows_post_visibility | Files in buckets posts/stories readable only by the owner or by someone who may see the post/story/highlight (fixes: any logged-in user could read friends-only post files). Adds 5 partial indexes. | v59_storage_policies_ROLLBACK.sql (this folder) |
| v58 guardian_eval_word_boundaries | English moderation phrases must match whole words (fixes "skill you" -> threat) | ../backup-2026-12-15/rollback_guardian_eval.sql |

| v60 guardian_banglish | guardian_eval also recognises a few high-precision Banglish threats/abuse words (2026-12-16) | v60_guardian_banglish_ROLLBACK.sql |
| ai-chat v11 (edge function, 2026-12-16) | At most 8 Google calls per request; 8 s timeout on model discovery. verify_jwt stays true. Source: ai-chat_index.ts | Supabase Dashboard -> Edge Functions -> ai-chat -> versions (v10) |

v59 files: v59_storage_policies.sql, v59_storage_policies_ROLLBACK.sql.
Full current text of the changed functions: current_functions.sql (v58 version of guardian_eval; v60 text is in v60_guardian_banglish.sql)
