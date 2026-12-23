# CARE Companion: handoff to Claude Code

State on 23 December 2026, evening. Read `AGENTS.md` in the repo first. It holds the rules for this project.

## What it is

One app where a maternity hospital's four users share the same day: patient (Ritu), doctor (Dr. Meera), care coordinator (Neha), floor manager (Sam). When one acts, the others see it. Demo with made-up patients. No hospital uses it yet.

## Where everything is

| What              | Where                                                                     |
| ----------------- | ------------------------------------------------------------------------- |
| Live demo         | https://care-companion-demo.pages.dev/signin and `/story` (8 steps)       |
| Code              | https://github.com/Surya231001/maternitycaree, branch `care-companion-v2` |
| Built site        | same repo, branch `demo-site-build`                                       |
| Database          | Supabase project `care-companion-demo`, ref `iwiylvqjtuglbuorrshb`        |
| Hosting           | Cloudflare Pages project `care-companion-demo`, AI binding named `AI`     |
| PRD (4 pages)     | https://claude.ai/artifact/DFSpiLKMhXbDuWqHSR4DZ9                         |
| How to present it | https://claude.ai/artifact/XbjpJeaumXEKTQyDHo8AV1                         |

Newest migration: `0029_care_import_day_sheet`. It is **not live yet**: it is on `care-companion-v2` and tested on a local copy only. `0028_care_seen_is_not_answered` is the newest live one.

`cc_ops` checksum, `select md5(prosrc) from pg_proc where proname='cc_ops'`: `b4638fb7824565802cfa7d25bd87c68a` after 0029 (`dd530ac98bbdcf31e1ebe7f45969169f` after 0028).

## Start

```sh
git clone https://github.com/Surya231001/maternitycaree
cd maternitycaree
git checkout care-companion-v2
bun install
bun run typecheck
bun run test
```

196 tests should pass.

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

| Job                  | Skill                                                                                                       |
| -------------------- | ----------------------------------------------------------------------------------------------------------- |
| New feature          | `superpowers:brainstorming`, then `superpowers:writing-plans`                                               |
| Code                 | `superpowers:test-driven-development`                                                                       |
| Bug or mismatch      | `superpowers:systematic-debugging`                                                                          |
| Database             | `supabase:supabase`, `supabase:supabase-postgres-best-practices`                                            |
| Screens              | `ui-design-review:ui-review`, `ui-design-review:ui-polish`, `design:ux-copy`, `design:accessibility-review` |
| PRD and metrics      | `product-management:write-spec`, `product-management:metrics-review`                                        |
| Before publishing    | `engineering:code-review`, `engineering:deploy-checklist`                                                   |
| Before saying "done" | `superpowers:verification-before-completion`                                                                |

Ask me before using anything that needs a login or credits (Superdesign), or that starts several agents at once (Feature Dev, the Code Review plugin). My app runs on Cloudflare, not Vercel.

If a skill isn't installed in Claude Code, do the work anyway and tell me which one is missing.

## Publish

1. If there is a new migration, apply it to `iwiylvqjtuglbuorrshb` first. Only with my yes. 0029 is waiting for it.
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

## Test copy of the database

The `db/check_*.py` checks change records, so they run on a local copy only. This needs PostgreSQL 16 and Python 3.12, no Docker. Don't use `supabase start` (it doesn't read `drizzle/migrations`), and never run `supabase link` or `supabase db push`.

1. Make the folder once, outside the project:
   `"C:\Program Files\PostgreSQL\16\bin\initdb" -D C:\Users\<you>\care-testdb -U postgres -A trust -E UTF8 --locale=C`
2. Start it, localhost only. The database must be in UTC like the live one, or `check_phase2` fails:
   `pg_ctl -D C:\Users\<you>\care-testdb -o "-p 5599 -c listen_addresses=localhost" -l C:\Users\<you>\care-testdb\log.txt start`
3. Make the database `care_test`, set `alter database care_test set timezone='UTC'`, and run the stand-in SQL first. It adds the roles `anon`, `authenticated` and `service_role`, the schemas `extensions` (with pgcrypto) and `auth`, `auth.users`, `auth.uid()` and the default grants.
4. **pg_cron workaround:** Windows Postgres has no `pg_cron`. In the test copy only, the stand-in SQL also adds a do-nothing `cron.schedule(text,text,text)` returning 1, and line 3 of `0002` (`create extension if not exists pg_cron;`) is skipped. No other line is skipped, and the migration files stay unchanged.
5. Run every file in `drizzle/migrations` in number order, each in one transaction (`psql -1 -v ON_ERROR_STOP=1`), and stop on any error. Strip Windows line endings (`\r`) first, or the `cc_ops` checksum won't match.
6. Check the `cc_ops` checksum above.
7. Set `PYTHONUTF8=1` and `PGCLIENTENCODING=UTF8`, put the PostgreSQL `bin` folder on PATH, then run each check with `python db/check_<name>.py postgres://postgres@localhost:5599/care_test`: late_replies, same_visits, feelings, story, shared_day, booking, day, safe_move, import. All 9 should say PASS.

On Windows, `psql` ignores options placed after the database address, which breaks the checks. A small wrapper that moves the address to the end fixes it without changing the scripts. In this setup the stand-in SQL, the build script and that wrapper are in `C:\Users\<you>\care-testdb-tools` (`setup.sql`, `build.sh`, `run_check.py`), outside the repo.

To try the app against the copy, `rest-shim.ts` in the same folder answers the app's four calls on `http://127.0.0.1:54321` as the visitor role. Start the dev server with `SUPABASE_URL` and `VITE_SUPABASE_URL` set to that address and any key.

Also: this repo sets `core.autocrlf false`. Windows line endings had broken the formatter and the checksum.

## Not built yet, in this order

1. Patient screens in Hindi, checked by a native speaker.
2. A screen where the hospital's doctors approve the medical rules. All rules are drafts today.
3. A list of hospital holidays.
4. Real login, consent, backups and a security test. Needed before any real patient.

## Known limits

- Staff pages refresh every 20 seconds, not instantly.
- There is no list of hospital holidays, so 25 December is offered as a free day.
- The first opening after a quiet period can take a few seconds.
- Past results and money figures are made up and labelled so.
- The database checks (`db/check_*.py`) need a test copy of the database. Don't run them against the live one: they change records. See "Test copy of the database".
- The visit import is checked on the test copy only. 0029 is not live, so the live site has no import button yet.
- `check_phase1`, `check_phase2` and `check_health` need the live address, so they were not run for 0029.
- Leftovers to delete only if I say yes: Cloudflare Worker `demo-publish-helper` with its KV store; in Supabase, the schema `publish_relay`, the `http` extension and the edge function `publish-relay`.
