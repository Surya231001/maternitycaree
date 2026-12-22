# CARE Companion

For maternity hospitals where two or three people run everything by phone and Excel: one shared view
of the day for the care team, and one clear answer for each mother, so fewer leave before the birth.
Requirements: https://claude.ai/artifact/9QZT5YrP4e6GYHNgpnFQwH. Built with TanStack Start, React 19,
TypeScript, Tailwind CSS v4 and Supabase.

## Phase 1

The landing opens a private visitor space with the exact Part 2 starting records.
Fifteen people cover five roles: patient, caregiver, clinician, coordinator and admin.
Switching people and refreshing preserve the space. Reset restores its starting records.
Later phase workflows are deliberately not exposed through the old demo screens.
Legacy demo URLs redirect to the foundation workspace. Email/Google sign-in and account
remain available by URL and use their existing, separate account tables.

## Data and safety

- Fictional people and records only; not for medical use.
- `cc_*` tables keep the rebuild separate from existing account profiles and roles.
- A 256-bit Secure HttpOnly cookie identifies a visitor; only its SHA-256 hash is stored.
- Private tables enable RLS and deny direct public/authenticated table access.
- The restricted `cc_demo` capability function validates the visitor and returns fixed
  role projections. The caller cannot supply a sandbox or ownership ID.
- Caregivers receive consented published plans and visits, never symptom notes.
- Clinicians see assigned records. Coordinators never receive symptom notes or alert
  outcome notes. Admin audit records exclude clinical payloads.
- Published plans require a different approver and immutable published versions.
- All 48 safety rules remain Draft and inactive. Articles retain Needs clinical review.
- Spaces expire after seven days. Every request denies expired spaces; hourly SQL cleanup
  removes them. No health data is stored in browser storage or analytics.

The guest mechanism intentionally uses capability sessions, not anonymous Auth sign-ups.
The user approved private visitor persistence; existing auth providers are unchanged.

## Set up

1. Create an empty Supabase project.
2. Copy `.env.example` to `.env` and fill it in.
3. Create the tables and demo records: `bunx drizzle-kit migrate`.
4. For Google sign-in, turn on the Google provider in Supabase Auth and add
   `<your site>/auth` to its redirect URLs.

## Run and check

```sh
bun install
bun run dev          # http://localhost:8080
bun run test --maxWorkers=2
bun run typecheck
bun run build        # Cloudflare by default; set NITRO_PRESET for another host
```

The `VITE_` values must be present when building. On the host, set the others as
secrets. Never commit private credentials.
`db/phase1.sql` records the initial migration source, not a command to rerun manually.
Applied migrations are managed in `drizzle/migrations`.
`db/seed-counts.json` lists initial per-space counts and shared reference counts.
With the server environment configured, `python3 db/check_phase1.py` exercises
real counts, reset, all personas, separate visitors and access denials. It does not print
credentials or visitor capabilities.

## Public demo on Cloudflare Pages

`demo-site/` builds the same screens and database without accounts, as one folder
with its own small server (`_worker.js`). Run `demo-site/build.sh` with `SUPABASE_URL` and
`SUPABASE_PUBLISHABLE_KEY` set, zip `dist-demo/site`, and upload it as a new deployment.

## Health record and rules

`python3 db/check_health.py` exercises access by role, every threshold, second-clinician
approval, visitor isolation and reset against a running Supabase project. Rule sources are
listed on the Admin screen. All rules are Draft and need clinical approval.

See `roadmap.md` for what is not built.
