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
- Demo-mode business logic lives in `src/domain/` (pure TS store + services, tested in `src/test/demo-domain.test.ts`); `/demo/*` routes are `ssr: false` and only render/call it. Why: one tested source of rules, swappable for a database adapter later without UI rewrites; SSR would share in-memory state across visitors.
- Demo data is in-browser memory only (never localStorage, never sent to a backend). The one exception is the Learn AI assistant, which sends only the typed questions to `/api/public/learn-chat` (owner-approved, public, unstored). Why: health records must not live in browser storage.
- The active demo persona is the validated `as` search param on `/demo` (kept across demo links by `retainSearchParams`), never store state; `useDemo()` resolves it. Why: reloads and shared links must open the same persona.
- Every demo screen must show seeded data or a working action; no placeholder panels for unbuilt features, and the top banner is the only prototype notice. Seed data is built relative to today in `src/domain/fixtures.ts`, with an audit entry for every seeded event.
- Navigation tabs use `src/components/NavLink.tsx` (exact match, classes merged with `cn()`), and each route sets its own `head()` (demo routes via `src/lib/demo-head.ts`).
- `/api/public/learn-chat` checks live in `src/lib/learn-chat-guard.ts` (own-origin only, user messages only, size caps, in-memory per-IP limit). The limit is best-effort by the owner's choice: it is per server instance and resets on restart.
