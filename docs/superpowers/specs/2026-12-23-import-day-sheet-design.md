# Import today's visit list from a sheet

Approved by the owner on 23 Dec 2026 (plan plus 11 changes).

## Why
The care team types the day's visits from the hospital sheet into the app. Typing twice causes mistakes and mismatches between the four users. Import once, and never create a second visit for the same mother today.

## Who and where
- Only the care coordinator (Neha). Button "Import today's visits" on her Today tab.
- Hidden during the 8-step story. The story's numbers stay the same (the import never runs in the story).

## The sheet
- Template with 5 columns: Time, Mother, Phone, Visit type, Doctor. Made-up mothers only.
- CSV first, then Excel (.xlsx) via `read-excel-file` after a dependency check. Never the npm `xlsx` package.
- Optional Date column: if any date isn't today (IST), stop and say so. Nothing is saved.
- Times: 9:00 to 4:30, on the hour or half hour (`HALF_HOURS` in `ops.ts`). Accept `9:30`, `9:30 AM`, `09:30`, Excel time cells.

## Matching a row to a mother
1. By phone, then by name.
2. Two mothers could match: ask Neha to pick. Never guess.
3. No match: add with `patient_id` empty, marked "Not registered". Her weeks are unknown, so the existing `cc_see_today` rule marks her "See today".
- Phone is used for matching. `cc_day_visits` has no phone column. If stored, only the coordinator may see it.

## Preview groups (nothing saved until Neha confirms)
1. New: will be added.
2. Already on the board: same mother, same time and doctor. Skipped.
3. Time or doctor is different: shows old and new. Changed only if Neha ticks it. Never a second visit for her today.
4. Can't add, with the reason: unknown doctor, bad time, or time already taken. Only these three reject.
- Doctor on leave or in theatre: still added, and shows in "Visits to sort out".
- A visit missing from the sheet is never deleted or cancelled.

## Saving
- New `cc_ops` action, checked again in the database with the same rules (`ops.ts` and SQL changed together), one audit entry per row, new numbered migration in `_journal.json`, closed like every other `cc_*` function.
- `worker.ts` rejects bodies over 8,000 characters: rows are sent in parts. Each row carries a key from the sheet (date + row content), so a retried part adds nothing twice.

## Checks
Tests first. Before "done": `bun run typecheck`, `bun run test`, `bunx eslint src demo-site`, and `db/check_day.py`, `check_same_visits.py`, `check_safe_move.py`, `check_story.py`, plus a new `db/check_import.py`, all on a test copy, never the live database.

## Not in scope
Changing the live database or publishing. That waits for the owner's yes.
