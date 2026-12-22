# CARE Companion

One care plan, from pregnancy to age two. Built with TanStack Start, React 19,
TypeScript, Tailwind CSS v4 and Lovable Cloud.

Live address: https://maternitycaree.lovable.app (publishing is separate from saving code).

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

## Run and check

```sh
bun install
bun run dev
bun run test --maxWorkers=2
bun run typecheck
bun run build
```

Cloud configuration is supplied by Lovable. Never commit private credentials.
`db/phase1.sql` records the initial migration source, not a command to rerun manually.
Applied migrations are managed in `drizzle/migrations`.
`db/seed-counts.json` lists initial per-space counts and shared reference counts.
With the Cloud server environment configured, `python3 db/check_phase1.py` exercises
real counts, reset, all personas, separate visitors and access denials. It does not print
credentials or visitor capabilities.

## Remaining phases

Patient/caregiver editing, concern reporting and clinical queues, coordinator actions,
birth/baby/loss workflows, Priya/admin/Impact/Hindi, and final accessibility testing wait
for their phase approvals. Clinical automation also needs actual clinical approval.
