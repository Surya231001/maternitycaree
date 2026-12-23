# Import today's visits from a sheet: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Neha uploads a CSV (later Excel) of today's visits, sees a preview in 4 groups, and adds them with one button, without ever creating a second visit for a mother today.

**Architecture:** The page reads the file and checks what it can alone (columns, date, time, doctor name). The database matches mothers and sorts rows into groups (action `day_import_check`), because phones of registered mothers never leave the database. Saving (`day_import`) re-runs the same checks per row and skips any row whose key it has already seen.

**Tech Stack:** TypeScript, zod, vitest, React; Postgres plpgsql migration; `read-excel-file` (Task 6 only, after a dependency check).

**Spec:** `docs/superpowers/specs/2026-12-23-import-day-sheet-design.md`

## Global Constraints

- Only the coordinator role. Button hidden when `useStory() !== null`. Story numbers unchanged.
- Times: `HALF_HOURS` in `src/domain/ops.ts` (09:00 to 16:30, :00 or :30). Accept `9:30`, `9:30 AM`, `09:30`, Excel time cells.
- A date column with any date other than `day.date`: stop, save nothing, say so.
- Reject only: unknown doctor, bad time, time already taken. On leave or in theatre: add it anyway.
- No match: `patient_id` null, shown "Not registered". `cc_see_today` already marks weeks unknown.
- Match by phone, then name. More than one candidate: Neha picks. Never guess.
- Never delete or cancel a visit missing from the sheet. Never a second visit for the same mother today.
- Phone stored only on imported rows; returned only to the coordinator.
- Each request body under 8,000 characters (`MAX_BODY` in `demo-site/worker.ts`). Retrying a part adds nothing twice.
- Never use the npm package `xlsx`. Made-up mothers only. Screen text plain and short.
- Rule changes in `ops.ts`/`day-import.ts` and in SQL together; new migration `0029_care_import_day_sheet` in `_journal.json`, closed to `anon` like 0028.
- Database checks run only on the local test copy (port 54329), never the live database.

## Review Focus

1. Same sheet imported twice: the second time every row is "Already on the board". Test in Task 2 (`check_import.py`).
2. A part sent twice after a timeout: visit count unchanged. Test in Task 2.
3. Two rows in one sheet for the same mother: the second is "Can't add: she is twice in this sheet". Test in Task 1.
4. Excel with a header row in a different order or with spaces/caps ("  time "): columns still found. Test in Task 1 and Task 6.
5. A CSV with a quoted name containing a comma ("D'Souza, Grace"): one row, not two. Test in Task 1.

---

### Task 1: Read the sheet in the page

**Files:**
- Create: `src/domain/day-import.ts`, `public/visit-sheet-template.csv`
- Test: `src/test/day-import.test.ts`

**Interfaces:**
- Produces:
  - `type SheetRow = { line: number; time: string; name: string; phone: string; kind: string; doctor: string; date?: string }`
  - `readCsv(text: string): string[][]` (RFC 4180: quotes, commas and newlines inside quotes, BOM stripped)
  - `toRows(cells: (string | number | Date | null)[][]): { rows: SheetRow[]; missing: string[] }` (headers matched case- and space-insensitive: Time, Mother, Phone, Visit type, Doctor, optional Date)
  - `parseTime(value: string | number | Date): string | undefined` returning `HH:MM` in `HALF_HOURS`, else undefined. A number is an Excel day fraction (0.395833… is 09:30).
  - `normalPhone(p: string): string` (digits only, last 10)
  - `normalName(n: string): string` (lowercase, curly quotes to straight, single spaces)
  - `type Checked = { row: SheetRow; time?: string; doctor_id?: string; problem?: string }`
  - `checkRows(day: Day, rows: SheetRow[]): { wrongDate?: string; rows: Checked[] }`. Problems, exact text: `"Time must be between 9:00 and 4:30, on the hour or half hour"`, `"No doctor called <name> today"`, `"She is twice in this sheet"`.
  - `toParts<T>(items: T[], max = 7000): T[][]` (JSON length of each part plus wrapper stays under `max`)

- [ ] **Step 1: Write failing tests** in `src/test/day-import.test.ts`:
  - `parseTime`: `"9:30"`, `"9:30 AM"`, `"09:30"`, `"4:30 pm"`, `0.395833333`, `new Date(1899,11,30,9,30)` all give `"09:30"` or `"16:30"`; `"8:30"`, `"4:45 PM"`, `"17:00"`, `"abc"` give undefined.
  - `readCsv('Time,Mother\n10:00,"D\'Souza, Grace"\n')` gives 2 rows, second `["10:00","D'Souza, Grace"]`.
  - `toRows` with headers `["  time ","MOTHER","Phone","Visit type","Doctor"]` finds all 5; without Doctor, `missing` is `["Doctor"]`.
  - `checkRows` with seeded day (reuse the day fixture in `src/test/ops.test.ts`): row with date ≠ `day.date` gives `wrongDate`; doctor `"Dr. Latha Menon"` (on leave) gives `doctor_id: "doc-latha"` and no problem; doctor `"Dr. Nobody"` gives the doctor problem; same normalized phone twice gives `"She is twice in this sheet"` on the second.
  - `toParts` of 300 rows: every `JSON.stringify(part).length < 7000`, flattened equals input.
- [ ] **Step 2:** `bun run test src/test/day-import.test.ts`, expected FAIL (module not found).
- [ ] **Step 3:** Implement `src/domain/day-import.ts`. Doctor name match: `normalName` equal to a `kind==="doctor"` status name, with or without `"dr. "`. Write the template: header plus 6 made-up mothers, 2 matching seeded mothers by name, one on-leave doctor, one bad time.
- [ ] **Step 4:** Tests PASS; `bun run typecheck` clean.
- [ ] **Step 5:** Commit `src/domain/day-import.ts src/test/day-import.test.ts public/visit-sheet-template.csv`.

### Task 2: Check and save in the database

**Files:**
- Create: `drizzle/migrations/0029_care_import_day_sheet.sql`, `db/check_import.py`
- Modify: `drizzle/migrations/meta/_journal.json`

**Interfaces:**
- Consumes: payload rows from Task 1 shape `{ key, time, name, phone, kind, doctor_id }`.
- Produces:
  - Columns on `cc_day_visits`: `phone text`, `import_key text`, unique index `(sandbox_id, import_key)`.
  - `cc_day_taken(p_sid uuid, p_doctor text, p_time time, p_visit text) returns boolean`: the second half of `cc_day_free` only (another booked/arrived/moved visit at that time, or a held offer). Not the doctor's state.
  - `cc_ops(token,'day_import_check',{rows})` returns `{ rows: [{ key, group: 'new'|'same'|'different'|'pick'|'cannot', reason?, visit?: {id, doctor_id, time}, candidates?: [{patient_id, name}] , patient_id? }] }`.
  - `cc_ops(token,'day_import',{rows:[{key, time, name, phone, kind, doctor_id, patient_id?: string|null, change?: boolean, visit_id?: string}]})` returns the normal read plus `imported: { added, changed, skipped }`.
- Matching, in order: registered mother by `normalPhone(cc_profiles.phone)`, then today's visits by stored `phone`, then registered mother by name, then today's visits by name. More than one distinct mother: `pick`. Matched mother with a visit today: `same` if doctor and time equal, else `different`. Unknown doctor, bad time, taken: `cannot`.
- Saving: rows whose `import_key` exists are skipped. `change` true updates `doctor_id, at_time`, state stays/becomes `moved` (as `cc_visit_to_board` does). New rows: `id = 'import-'||key`, `state='booked'`, `first_time=time`, `phone_only=false`, `handled_by=pid`. One `cc_log(sid,pid,'visit_imported'|'visit_import_changed','day_visits',id)` per row. Visits not in the sheet are not touched.
- Read: add `'phone', case when role_name='coordinator' then x.phone end` to each visit.
- Patch `cc_ops` the way 0027 does (`pg_get_functiondef` plus `replace`, asserting each anchor is found). Add `revoke all ... from public, anon, authenticated` for `cc_day_taken`.

- [ ] **Step 1: Write `db/check_import.py`** (same `sql`/`rpc` helpers as `check_day.py`) asserting:
  - patient, clinician, family and floor manager: `day_import_check` and `day_import` raise.
  - 3 rows: new unregistered mother at 13:00 Dr. Kiran; Ritu by phone at 11:30 Dr. Meera (`same`); Pooja by name at 13:30 (`different`, old 12:00).
  - Two profiles given the same name in the test: `pick` with 2 candidates.
  - 12:30 Dr. Meera for a new mother: `cannot`, "That time is taken".
  - Dr. Latha (on leave) 14:00: `new`; after save it appears in `day_problems` count.
  - Save: `imported == {added: 2, changed: 0, skipped: 0}` without the tick for Pooja; visit count 8 to 10; Pooja still 12:00.
  - Send the same part again: `added 0, skipped 2`, count still 10.
  - Import the same sheet again: those rows are `same`.
  - New unregistered visit: `patient_id` null, `see_today` = "We don’t know how many weeks she is" unless the kind gives weeks.
  - Phone: present for Neha, absent (`None`) for Sam and Meera.
  - Divya (cancelled, not in sheet) still cancelled.
- [ ] **Step 2:** Rebuild test copy, run it. Expected FAIL (`day_import_check` unknown action).
- [ ] **Step 3:** Write migration 0029, add it to `_journal.json`.
- [ ] **Step 4:** Rebuild and run `check_import.py`, `check_day.py`, `check_same_visits.py`, `check_safe_move.py`, `check_story.py`, `check_late_replies.py`. All pass.
- [ ] **Step 5:** Commit.

### Task 3: Page schemas and the visit's phone

**Files:**
- Modify: `src/domain/care-foundation.ts` (add `day_import_check` and `day_import` to `careWriteSchema`; `phone: text.optional()` on `dayVisitSchema`; schema for the check reply)
- Test: `src/test/care-foundation.test.ts`

- [ ] **Step 1:** Failing tests: `careWriteSchema` accepts a `day_import` with 1 row; rejects 0 rows, more than 80 rows, `time "8:00"`, a `key` that is not `^[a-f0-9-]{36}:\d{1,4}$`.
- [ ] **Step 2:** Run, FAIL. **Step 3:** Implement. **Step 4:** PASS, typecheck clean. **Step 5:** Commit.

### Task 4: Preview screen

**Files:**
- Create: `src/components/care/ImportVisits.tsx`
- Modify: `src/components/care/CoordinatorHome.tsx` (button on Today tab, hidden when `guided`), `demo-site/index.html` (one line in the summary)
- Test: `src/test/import-visits.test.tsx`

**Interfaces:**
- Consumes: Task 1 functions, Task 2 actions through the existing write path used by `ActionDialog`, `toParts`.
- Groups, in this order, with exact headings: `New · N`, `Time or doctor is different · N`, `Already on the board · N`, `Can't add · N`. Rows needing a pick sit at the top of New with radio choices for each candidate plus "None of these, she is new".
- "Different" rows show `Now 12:00, Dr. Meera Iyer → Sheet 13:30, Dr. Meera Iyer` and an unticked checkbox.
- Main button: `Add N visits` (counts New plus ticked Different). Disabled until every pick is made.
- Unregistered rows show the pill `Not registered`.
- Wrong date: only `This sheet is for 24 Dec. Today is 23 Dec. Nothing was added.`
- Missing columns: `The sheet needs these columns: Doctor.` with a link to the template.
- After saving: `Added 5 visits. Changed 1. 2 were already on the board.`
- Batch id: `crypto.randomUUID()` per file, key `<batch>:<line>`; parts sent one after another; a failed part is retried with the same keys.

- [ ] **Step 1:** Failing tests with a fake reply: the four headings and counts; button text `Add 3 visits`; ticking a Different row makes it `Add 4 visits`; wrong-date sheet shows the date message and no button; component renders nothing when the role is not coordinator; button absent when the story is active.
- [ ] **Step 2:** FAIL. **Step 3:** Implement, using `ActionDialog` patterns and existing `Section`, `Pill`. **Step 4:** PASS. **Step 5:** Commit.

### Task 5: Excel dependency check

- [ ] **Step 1:** Run the `supply-chain-risk-auditor` skill on `read-excel-file`: licence, maintainers, last release, open advisories, its dependencies. Write the result in 5 lines in the plan's PR notes.
- [ ] **Step 2:** If it fails the check, stop and tell the owner; CSV stays the only format.

### Task 6: Excel files

**Files:** Modify `src/components/care/ImportVisits.tsx`, `package.json`, `bun.lock`; Test `src/test/day-import.test.ts`.

- [ ] **Step 1:** Failing test: a small `.xlsx` built in the test (fixture file `src/test/fixtures/visits.xlsx`, made-up mothers, a real Excel time cell) gives the same `SheetRow[]` as the CSV template.
- [ ] **Step 2:** FAIL. **Step 3:** `bun add read-excel-file@<checked version>`, load it with dynamic `import()` only when an `.xlsx` is picked. **Step 4:** PASS. **Step 5:** Commit.

### Task 7: Verify and show

- [ ] `bun run typecheck`, `bun run test`, `bunx eslint src demo-site`: all clean.
- [ ] Rebuild test copy; run every `db/check_*.py` that uses psql (day, same_visits, safe_move, story, late_replies, booking, feelings, shared_day, import): all pass. Say plainly that `check_phase1`, `check_phase2`, `check_health` need the REST address and were not run.
- [ ] The page reaches the database through Supabase's REST layer, which plain Postgres lacks. Run the free PostgREST program (single file from its GitHub releases, owner's yes first) on the test copy, point the dev server at it, sign in as Neha, import the template, take a screenshot of the preview. Show it to the owner and stop. No live database change, no publish.
