Metadata backup taken 2026-12-15 BEFORE any security remediation.
Files: grants.json (table grants for anon/authenticated), policies.json (all RLS policies),
fn_grants.json (function EXECUTE rights), functions.json (full definition of every public function).
Row data is NOT included (no database dump is available from this environment). The remediation only changes
function bodies and privileges; it does not delete or modify user rows.
To roll back a function, run its "def" text from functions.json.
