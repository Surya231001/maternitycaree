# CARE Companion: handoff to Claude Code

State on 23 December 2026, evening. Read `AGENTS.md` in the repo first. It holds the rules for this project.

## What it is

One app where a maternity hospital's four users share the same day: patient (Ritu), doctor (Dr. Meera), care coordinator (Neha), floor manager (Sam). When one acts, the others see it. Demo with made-up patients. No hospital uses it yet.

## Where everything is

| What | Where |
|---|---|
| Live demo | https://care-companion-demo.pages.dev/signin and `/story` (8 steps) |
| Code | https://github.com/Surya231001/maternitycaree, branch `care-companion-v2` |
| Built site | same repo, branch `demo-site-build` |
| Database | Supabase project `care-companion-demo`, ref `iwiylvqjtuglbuorrshb` |
| Hosting | Cloudflare Pages project `care-companion-demo`, AI binding named `AI` |
| PRD (4 pages) | https://claude.ai/artifact/DFSpiLKMhXbDuWqHSR4DZ9 |
| How to present it | https://claude.ai/artifact/XbjpJeaumXEKTQyDHo8AV1 |

Newest migration: `0028_care_seen_is_not_answered`. It is live.

## Start

```sh
git clone https://github.com/Surya231001/maternitycaree
cd maternitycaree
git checkout care-companion-v2
bun install
bun run typecheck
bun run test
```

107 tests should pass.

## Never

- Push to `main`. It syncs with my Lovable app.
- Touch any Supabase project other than `iwiylvqjtuglbuorrshb`.
- Use a paid service, a card or a paid API key.
- Ask me to paste a password, key or token in chat. I sign in myself.
- Use real patient details.
- Delete anything permanently without my yes.
- Open personal files on my computer.

## How I like to work

- Replies as short as possible, with exact steps.
- Plain words. No jargon, no clutter, no half information.
- Every number and every visit must match on every user's screen.
- Say plainly what you did not check.

## Skills to use

| Job | Skill |
|---|---|
| New feature | `superpowers:brainstorming`, then `superpowers:writing-plans` |
| Code | `superpowers:test-driven-development` |
| Bug or mismatch | `superpowers:systematic-debugging` |
| Database | `supabase:supabase`, `supabase:supabase-postgres-best-practices` |
| Screens | `ui-design-review:ui-review`, `ui-design-review:ui-polish`, `design:ux-copy`, `design:accessibility-review` |
| PRD and metrics | `product-management:write-spec`, `product-management:metrics-review` |
| Before publishing | `engineering:code-review`, `engineering:deploy-checklist` |
| Before saying "done" | `superpowers:verification-before-completion` |

Ask me before using anything that needs a login or credits (Superdesign), or that starts several agents at once (Feature Dev, the Code Review plugin). My app runs on Cloudflare, not Vercel.

If a skill isn't installed in Claude Code, do the work anyway and tell me which one is missing.

## Publish

1. If there is a new migration, apply it to `iwiylvqjtuglbuorrshb` first.
2. Build. The address and publishable key are in Supabase under Project Settings, API Keys. Both are public by design.

```sh
SUPABASE_URL=https://iwiylvqjtuglbuorrshb.supabase.co SUPABASE_PUBLISHABLE_KEY=<publishable key> sh demo-site/build.sh
```

3. Send it. The first time, `bunx wrangler login` opens a browser for me to sign in.

```sh
bunx wrangler pages deploy dist-demo/site --project-name care-companion-demo --branch main
```

Here `--branch main` is the Cloudflare production name. It does not touch Git `main`.

4. Wait about a minute. A page opened during the changeover can be blank; refresh it.
5. Open the live site and walk all 8 story steps.

On Windows, run `build.sh` in Git Bash or WSL.

To undo: Cloudflare, Pages, `care-companion-demo`, Deployments, choose the earlier one, Rollback.

## Not built yet, in this order

1. Import the day's visit list from a sheet, so no visit is typed twice.
2. Patient screens in Hindi, checked by a native speaker.
3. A screen where the hospital's doctors approve the medical rules. All rules are drafts today.
4. A list of hospital holidays.
5. Real login, consent, backups and a security test. Needed before any real patient.

## Known limits

- Staff pages refresh every 20 seconds, not instantly.
- There is no list of hospital holidays, so 25 December is offered as a free day.
- The first opening after a quiet period can take a few seconds.
- Past results and money figures are made up and labelled so.
- The database checks (`db/check_*.py`) need a test copy of the database. Don't run them against the live one: they change records.
- Leftovers to delete only if I say yes: Cloudflare Worker `demo-publish-helper` with its KV store; in Supabase, the schema `publish_relay`, the `http` extension and the edge function `publish-relay`.
