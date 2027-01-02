# FYNZA

Social app for the web and Android. This is a **private** project.

## Where things are

Everything that is not needed to build the app is inside **`docs/`**. The files and folders at the top level are the ones the build tools require to find them there.

| At the top level | What it is |
|---|---|
| `src/`, `public/`, `index.html`, `build.mjs`, `package.json` | The web app (React + esbuild). `npm run build` writes `dist/`. |
| `vercel.json` | Web-app hosting settings on Vercel (build command and security headers). |
| `website/` | The company website (separate Vercel project, plain HTML). |
| `.github/workflows/android.yml` | Builds the Android APK (Capacitor) on every push to `main`. |
| `capacitor.config.json`, `res/` | Android app settings, icons, splash image. |
| `docs/` | Everything else: hand-off notes, setup guide, audit and security reports, database SQL, browser tests, design sources. Start with `docs/README.md`. |

## Rules of this repo

- No secrets in the code. The Supabase publishable key in `public/config.js` is public by design; data is protected by database access rules (RLS).
- The Gemini key and the e-mail app password live only in the Supabase dashboard (Edge Function Secrets / Auth SMTP).
- The owner's to-do list is **not** kept in files. It lives in the app: Owner Command → Guide.
