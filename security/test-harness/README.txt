FYNZA browser test harness (kept in the repo so it is not lost on a container reset). 2026-12-30.
- mock.cjs  : fake Supabase (REST/auth) served to the built app in a headless Chromium at phone size; each *.cjs is one suite.
- srv.sh    : builds the app (copies to a work folder, runs node build.mjs) and serves it on http://localhost:8765. `node build.mjs` run directly inside the repo can fail (missing node_modules) - always use srv.sh.
- Run: (timeout 110 ./srv.sh > srv.out 2>&1; tail -1 srv.out)  then  NODE_PATH=/opt/npm-tools/node_modules node <suite>.cjs
- The scripts expect to live in /tmp/vt (copy this folder there). They only talk to the local mock; nothing real is touched.
- Honest limits: this is NOT a test on a real phone and not against the real database (DB changes are tested separately with rolled-back SQL in security/applied-*/).
- smoke.cjs always shows 1 expected "fail": a CORS block to api.github.com from localhost (not a problem on a real phone).
