-- Restores the anon/authenticated table privileges exactly as they were before remediation (from grants.json).
-- Only run if something legitimate stops working.
grant select, insert, update, delete, truncate, references, trigger on all tables in schema public to anon;
grant truncate, references, trigger on all tables in schema public to authenticated;
