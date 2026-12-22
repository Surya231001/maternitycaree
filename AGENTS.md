<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

<!-- LOVABLE:END -->

# AGENTS.md

## Architecture rules

- Auth UI lives at `/auth` (email/password + Google); `/login` is a permanent redirect kept for the old URL. `/auth` and `/account` are reachable by URL only: the landing page and header link to the demo, not to sign-in. Why: the owner wants the demo to be the single entry point.
- Protected pages go under `src/routes/_authenticated/`; the pathless `route.tsx` gate is client-only (`ssr: false`) because the session lives in localStorage. Never add a second gate or an SSR auth check.
- Roles live only in `public.user_roles` (enum `app_role`), never on the profile or in user metadata; users get `patient` by default via the `handle_new_user` trigger and cannot modify roles. Why: roles in user-editable places are a privilege-escalation vector.
- Privileged role assignment is intentionally not implemented in app code. Do not add a role-editing UI.
- The single `onAuthStateChange` subscriber lives in `src/routes/__root.tsx`, filtered to SIGNED_IN/SIGNED_OUT/USER_UPDATED; no other component subscribes. Sign-out follows the four-step hygiene in `_authenticated/account.tsx` (cancel queries, clear cache, signOut, navigate with replace).
- Root error and 404 fallbacks must stay router-free (plain `<a>`, no `Link`/`useRouter`) — they render before the router context exists.
- CARE Companion foundation data lives in Lovable Cloud `cc_*` tables; `src/domain/care-foundation.ts` holds pure parsing and display rules. The old in-memory domain is preserved but legacy demo routes redirect to `/demo`. Why: migrate incrementally without exposing conflicting records.
- Guest demo identity uses a 256-bit HttpOnly Secure SameSite=None cookie and a hashed capability in `cc_demo_sessions`; `cc_demo` validates the capability and projects only role-allowed records. No anonymous Auth signups or client ownership IDs. Why: private guest persistence without changing existing auth accounts.
- The active foundation persona is stored in `cc_demo_sessions`; a validated `as` parameter is an entry hint only, checked against that visitor’s profiles. Why: switching and refresh preserve a server-verified identity inside the visitor space.
- Fictional data is disclosed in landing About and by one line on every demo page (owner, 22 Dec 2026); no banner. `db/phase1.sql` is the exact initial seed source; migrations own application. Template cloning shifts IST calendar dates and elapsed timestamps at create/reset, with an audit entry for each seeded entity. Why: stable per-visitor records and reproducible resets.
- Navigation tabs use `src/components/NavLink.tsx` (exact match, classes merged with `cn()`), and each route sets its own `head()` (demo routes via `src/lib/demo-head.ts`).
- `/api/public/learn-chat` checks live in `src/lib/learn-chat-guard.ts` (own-origin only, user messages only, size caps, in-memory per-IP limit). The limit is best-effort by the owner's choice: it is per server instance and resets on restart.

- Existing `profiles` and `user_roles` remain auth-only; `cc_profiles` and `cc_user_roles` are separate fictional identities. Private `cc_*` tables deny direct browser access; the capability RPC enforces assignments and consent without leaking clinical notes to coordinators or admins. Why: preserve account isolation during the rebuild.
- Patient and caregiver screens read and write only through the `cc_care` capability RPC (via `src/lib/care-space.functions.ts`); it resolves the acting person from the visitor session, allows writes for patients only, and re-checks consent on every read. Screen rules live in `src/domain/care-view.ts`; `/demo` owns the single care-space query and shares it through `CareContext`. Why: one server-enforced path, so withdrawn sharing disappears everywhere at once.
- Seeded clock times (visits, task due times) shift by whole IST days on copy/reset; only “minutes ago” times shift by elapsed time. Why: a 10:30 visit must stay 10:30.
- All role actions (patient, clinician, coordinator) go through `cc_care`, which checks the role and the staff assignment per action and writes an audit entry; staff homes are components chosen by role in `demo.index.tsx`, and staff forms use `ActionDialog`. Safety rules run in the demo regardless of the `active` column; urgency is computed by the fixed rules in the database and by the same rules bundled in the page (`urgencyFor`), never by AI. Why: one enforced path and guidance that works without a network.
- The server calls `cc_more` only: it runs the baby, birth and handover actions, passes every other action to `cc_care`, then adds stage articles and the baby record for patients. Impact totals come from `cc_impact` (counts only). Why: new actions without rewriting the checked `cc_care`.
- Priya (`src/lib/care-guide.server.ts`, rules in `src/domain/care-guide.ts`): fixed safety rules and refusals run first, then at most one call to the lowest-cost gateway model through the existing `ai` + `@ai-sdk/openai` packages, answering only from the patient's stage articles; on failure the closest article is shown as "Article match". Why: owner asked for no new packages and AI that never decides urgency.
