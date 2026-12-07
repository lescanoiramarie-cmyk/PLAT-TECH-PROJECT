# AmPawn submission file audit

Reviewed the clean working tree at commit `953b735` on December 7, 2026. This is a static file and reference audit. No files were removed. The web build, live Supabase data, hosted email templates, Render settings, and Android build were outside verification.

## Safe to leave out of a submission copy

| Paths | Why they can be left out |
| --- | --- |
| `node_modules/`, `.next/`, and `.husky/_/` | Local dependencies, Next.js output, and generated Husky hooks. They are already ignored. The recipient can regenerate them by installing dependencies and building. Keep the tracked `.husky/pre-commit` if sharing the development workflow. |
| `.env.local` and any local environment files, Android signing keys, or per-machine Firebase configuration | Keep these locally and leave them out of the submission. Include `.env.example` and let reviewers configure their own environment or use the deployed demo. Deleting the local environment file can break the local app. |
| `.agents/` and `skills-lock.json` | Agent skills and their lockfile. The web package scripts, CI workflow, deployment blueprint, and application do not reference them. Keep them in the working repo if the team uses them. |
| `docs/archive/`, `docs/agent_convo/` | Upstream historical notes and an agent transcript. They are outside the app and build workflow. The transcript also contains old machine-specific paths. |
| `docs/design/pawmap-list-first/` | A standalone design preview referenced by a planning document. Omit it together with that plan unless design evidence is required. |
| `ROADMAP.md` and the pre-existing numbered `plans/001-*.md` through `plans/007-*.md` plus `plans/README.md` | Upstream roadmap and planning material, including affiliate and engagement proposals. The app does not use them. |
| `supabase/.temp/cli-latest` | Tracked local CLI metadata containing a version string. Keep the adjacent Supabase configuration and migration. |

For a file upload, package a separate copy so you can preserve the working repo. A source archive from the committed tree automatically leaves out ignored local files, but still includes the tracked entries listed above unless explicitly excluded. If the instructor asks for repository history, submit the repository link or preserve the history in the requested format.

## Keep or decide based on submission scope

- **Web source, tests, and configuration.** Keep the application directories, package manifest and lockfile, Next.js, TypeScript, Tailwind and PostCSS configs, test and lint setup, and `.env.example`. Keep `public/` as a whole. `app/layout.tsx` and `public/site.webmanifest` use branding assets. The SQL seeds use `public/images/mock/`, and saved database rows may reference assets the code does not name. Files including `public/og-image.png` and `public/web-app-manifest-*.png` had no matching in-repo references in the search, but externally shared URLs and stored values were unverified.
- **Database and authentication setup.** Keep `supabase_setup.sql`, `supabase/config.toml`, the tracked admin email migration, `email-templates/`, and `public/email-icons/`. The setup SQL contains schema, policies, triggers and sample data. Supabase email templates are configured in the dashboard and reference public icons.
- **Deployment and development tooling.** Keep `render.yaml` if the submission uses or documents a Render Blueprint. A manually configured Render service follows the separate README instructions. Keep `.github/workflows/ci.yml` for repository submissions that should retain automated checks. Keep `.github/rulesets/` and the optional scripts if submitting the team's repository workflow. `scripts/migrate-images-to-webp.ts` is still called by `npm run migrate:webp`, and the other scripts support Android builds, icons, or admin email verification.
- **Android.** Keep `mobile/android/`, `capacitor.config.ts` and Android helper scripts if the Android app is being graded. The wrapper loads the live web app. A web-only submission can omit the Android wrapper files, but the existing `cap:*` commands then no longer support building or opening the Android project from that copy.
- **Submission documents and attribution.** Keep `README.md`, `SETUP_GUIDE.md`, `PROJECT_DOCS.md`, `LICENSE`, the upstream credit in the README and project documentation, and `public/images/pets/CREDITS.md`. Keep `AUDIT.md` if the team needs to show what it changed from the starter project. Review the rest of `docs/` individually if you want to shrink the submission further. It contains a mix of maintenance guides, contributor policies, and older architecture notes.

## Documentation findings for AmPawn

- The README links to a root `CONTRIBUTING.md` that does not exist. The tracked file is `docs/CONTRIBUTING.md`.
- The setup guide opens with a dated update for the team's live database and links directly to its dashboard. A reviewer setting up from scratch needs instructions for their own Supabase project. Move the dated migration note into the existing-project instructions if the guide is revised.
- The project documentation still uses `YOUR-APP.onrender.com` and has an empty Testing Evidence section. Fill these with the confirmed demo URL and actual captures if required by the rubric. Preserve placeholders until those details are confirmed.
- The Render Blueprint still has the service name `pet-adoption-web`, and the Android project retains its upstream application ID. Changing those can affect deployment or Android identity. Keep them unless that change is separately requested.

Before handing in an exclusion-only copy, verify it with `npm ci`, `npm run lint`, `npm run type-check`, `npm test -- --run`, and `npm run build` using the required environment. If an Android deliverable is required, verify it separately. Check browsing, member authentication, and the admin adoption workflow against the intended demo environment.
