# Manipal Maternity CARE Companion — Foundation Plan (Revision 5)

Status: **M0 approved (UI-only; no backend, no migrations, no Cloud, no deploy).** M-PoC and later await separate approval. PLANNING ONLY beyond M0. Synthetic-data prototype. Not clinically approved, not production-ready. No code, migrations or deployment until you approve M0.

## 0. STOP — governing documents not accessible
Files available to me (re-checked 15 Oct 2026, 13:13 IST — unchanged):
- `Manipal_Maternity_CARE_PRD_v2.pdf` — PRD **v2.0**
- `Digital_Maternity_and_Pediatric_Care_Workflow.pdf` — **original, unversioned** workflow
- two instruction notes (.md)

**Workflow Revised v1.0 and PRD Revised v3.0 are NOT attached.** I cannot confirm their contents and make no claim of alignment with them. Every requirement below cites v2.0 / original and is marked `UNVERIFIED-v3`. Please upload both revised PDFs; I will then re-run §1 and §9 before M1.

## 1. Scope reconciliation (pending v3.0)
You state v3.0 has foundation requirements for appointments, approved content, care-plan display and transparent AI education/navigation. I cannot see their exact wording, so I propose **restoring a governed minimum of each into the foundation** (option A). If v3.0 requires more, the gap becomes a formal scope change (option B) needing your signed approval.

| Area | Option A — restored foundation minimum | Milestone |
|---|---|---|
| Appointments | Read-only list + detail of **synthetic** appointments created by staff; every record labelled "Synthetic — not a booking". Reschedule = request record to coordinator, status "Requested — not confirmed". No booking/HIS integration, no reminders sent | M4b |
| Approved content | Content registry with draft → clinically approved → published → retired; patient sees **only published** items; empty state "No approved content yet" | M4a |
| Care-plan display | Clinician-authored care plan items per patient with approval status; patient sees approved items only; no % completion until a calculation is approved | M4b |
| AI education/navigation | Transparent "Assistant" page explaining it is AI, what it will and won't do, and that it is **not enabled**. No model calls. Enabling requires D-09 | M4a |

**Option A is a reduced synthetic prototype, not the PRD v3.0 feature set.** What is built vs what the PRD requires:
| Area | Built in prototype | Not built (PRD requirement remains open) |
|---|---|---|
| AI | Static explainer page; no model calls; **not an assistant** | Any conversational, educational or navigational AI behaviour |
| Appointments | Synthetic records + internal request record | Any hospital booking, confirmation, reminder or HIS sync |
| Content | Registry with simulated approval states | Any genuinely clinically approved content |
| Care plan | Synthetic items with simulated approval states | Any clinician-approved care plan |

Formal scope change (record of what stays deferred): AI conversation, booking integration, reminders delivery, care-plan PDF, weekly baby content *text* (registry exists, content needs approval), Hindi, triage, R3–R5 phases. Approval needed: **your explicit written approval (D-16). Until given, M1+ does not start.**

## 2. Requirement traceability (all `UNVERIFIED-v3`)
INC included · DEF deferred (formal scope change D-16) · BLK blocked · EXC excluded

| ID | Requirement (source) | M | Acceptance | Status / reason |
|---|---|---|---|---|
| R01 | Login first; no unauthenticated route (PRD F1) | M1 | Signed-out → /login; server fns 401 | INC |
| R02 | SMS OTP + lockout (F1) | — | — | BLK D-04 (email+password in prototype) |
| R03 | EHR-linked account (F1, WF 1.2) | — | — | BLK D-07 |
| R04 | Onboarding (audit #12) | M2 | consent, dating, care-team intro, prefs; resumable | INC (tour DEF) |
| R05 | PHQ-9/GAD-7/SDoH assessment (WF 1.2) | R4 | — | DEF D-02 |
| R06 | One dating source (audit #3) | M2 | Same GA on every screen via `dating_current_for()` | INC |
| R07 | Weekly content (F2) | M4a | Registry; only published shown; simulated-approval label | INC (registry, simulated approvals), genuine content BLK D-08 |
| R08 | Care-plan display (F5) | M4b | Approved items only; author ≠ approver; simulated label | INC (synthetic, simulated approval) |
| R08b | Care-plan % / PDF (F5, audit #11) | R2 | — | DEF D-16 |
| R09–R13 | Symptom 1–3, note ≤500, submit, history, chart (F3) | M3 | §7 | INC; labels BLK D-02 |
| R14 | Tips + "When to seek help" (F3) | — | Placeholder "Awaiting approved guidance" | BLK D-02 |
| R15 | 2+ consecutive Severe → alert (F3) | M5 | Seeded draft; no enable path exists; cannot fire | INC governed-inactive |
| R16a | Transparent AI page (F4 / v3 per you) | M4a | Discloses AI, states disabled | INC — explainer only, not an AI assistant |
| R16b | AI chat (F4) | R2 | — | DEF D-09; "no AI wording" EXC |
| R17 | Profile; EHR fields locked (F5) | M4 | "Simulated EHR source" locked | INC |
| R18 | Notification prefs; emergency (F5) | M4 | Pref saved; delivery "Not configured" | INC (modified) |
| R19 | Privacy toggles (F5) | M2 | Opt-in, off by default | INC (modified) D-03 |
| R20 | ≤3 emergency contacts, tel: (F5) | M4 | DB-enforced ≤3 | INC; hospital text BLK D-06 |
| R21 | Password change; 2FA (F5) | M4 | Password change; 2FA DEF | INC/DEF |
| R22 | Data export (F5) | R2 | — | DEF |
| R24a | Appointment list/detail (F6) | M4b | Synthetic, labelled | INC (minimum) |
| R24b | Reschedule request (F6) | M4b | Request record only; never "confirmed" without staff action | INC — internal synthetic request, not a hospital booking |
| R24c | Reminders 24h/2h, calendar sync (F6) | — | — | BLK D-05 / DEF |
| R25 | Coordinator dashboard (PRD 5.2) | M5 | Active assignments only | INC |
| R26 | Caregiver access (5.3) | — | — | BLK D-10 |
| R27 | Triage L1–L3 (WF 5.2) | — | — | BLK D-02/D-06; "911" EXC |
| R28 | 24h inactivity expiry (7.2) | M1 | §5 | INC partial D-11 |
| R29 | Hindi (7.3) | R2 | — | DEF D-12 |
| R30 | WCAG 2.1 AA (7.3) | M0+ | axe clean, keyboard pass | INC |
| R31 | Server-side persistence (audit #7) | M1+ | No health data in browser storage | INC |
| R32 | Postpartum/newborn/pediatric (WF §3–4) | R3–R5 | — | DEF |

## 3. Repository and architecture (unchanged, verified)
TanStack Start 1.168 / Router 1.170 file-based, React 19, Vite 7, Tailwind v4, shadcn, react-query, zod; Cloudflare Workers target; Vitest + jsdom; Playwright available. No backend yet — Lovable Cloud enabled in M-PoC. Layers: `domain/` pure logic, `server/*.functions.ts`, `routes/` UI, `integrations/adapters/`.

URL map (underscore folders are pathless):
```text
/                    public landing         routes/index.tsx
/login               public                 routes/login.tsx
(layout)             session gate           routes/_authenticated/route.tsx (managed, ssr:false)
/onboarding /home /symptoms /profile /care-plan /appointments /learn /assistant
                     role=patient           routes/_authenticated/_patient/*.tsx
/staff/*             staff roles            routes/_authenticated/staff/*.tsx
  /staff  /staff/patients/$id  /staff/alerts/$id  /staff/content  /staff/rules
  /staff/integrations (admin)  /staff/audit (auditor)  /staff/roles (security_admin)
```
Guards are UX only; every server fn and table enforces access independently.

## 4. Milestone sequence
| M | Scope | Exit criteria |
|---|---|---|
| M0 | Design system, landing, /login shell (non-functional, labelled "Sign-in not yet connected"), prototype banner, a11y baseline. No data, no backend | See §4a |
| **M-PoC** | Enable Cloud; one table `poc_notes` with owner RLS; two seeded users; one `requireSupabaseAuth` server fn reading it; deploy-shaped build on Workers runtime | User A reads own row via server fn; user B gets 0 rows; unauthenticated call 401; works after publish preview, not just dev server |
| M-PoC close | Cleanup + evidence (see Appendix A.9) | Evidence pack retained (test output, RLS policy text, request/response logs with tokens redacted, build hash) in `docs/evidence/poc/`; `poc_notes` table, policies, server fn and PoC users removed; verification query confirms none remain; sign-off before M1 |
| M1 | Roles, seed (non-prod guard), gates, audit_log, adapters, **clinical automation gate** | Role/escalation tests pass at DB+SF |
| M2 | Consent, onboarding, dating | §6, §8 tests |
| M3 | Symptoms + revisions + chart | §7 tests |
| M4a | Profile, contacts, prefs, content registry, /learn, /assistant (disabled) | Only published content visible |
| M4b | Synthetic appointments, reschedule requests, care-plan display | Labels present; approval gating tests |
| M5 | Assignments, queue, simulated alerts, rule governance, audit viewer | §6 tests |

## 4a. M0 accessibility and acceptance criteria
- Automated: axe-core (Playwright) on every M0 page at 375px and 1280px — **zero** serious/critical violations; results saved to `docs/evidence/m0/`.
- Contrast: all text ≥ 4.5:1, large text and UI component boundaries/focus rings ≥ 3:1, verified per design token pair in a token contrast table.
- Typography: body ≥ 16px on mobile; content usable at 200% zoom and 320px width without horizontal scroll (WCAG 1.4.10 reflow).
- Keyboard: every interactive element reachable in logical order, visible focus indicator, skip-to-content link, no keyboard traps.
- Semantics: one `h1` per page, landmark regions, labelled form fields with programmatic error association, `lang="en"`, meaningful page titles.
- Motion: animations respect `prefers-reduced-motion`.
- Screen reader: manual pass with VoiceOver (Safari) and NVDA or TalkBack on landing and /login; findings logged.
- Prototype banner: present on every page, announced as a region, not dismissible.
- No network call to any backend, analytics or AI service from M0 pages (verified by Playwright request log).
- Head metadata unique per page; no "Lovable App" placeholders.

## 5. Security model
**Roles:** patient, coordinator, clinician, admin (ops: assignments, content drafts, adapters), protocol_approver, content_approver, auditor, **security_admin**.
- Only `security_admin` can grant/revoke roles, via one function; cannot self-grant; two security_admins required to grant security_admin (second approves pending grant); last security_admin cannot be removed. `admin` cannot touch `user_roles`.
- Public sign-up disabled; seeded synthetic accounts; seed refuses when `APP_ENV=production`.
- **Controlled provisioning of the two initial synthetic security_admins (genesis pair):**
  1. Identities: two synthetic accounts `sec-admin-a@synthetic.invalid`, `sec-admin-b@synthetic.invalid` (reserved `.invalid` TLD — cannot receive mail, cannot be real people). Passwords generated at seed time, stored only as Lovable Cloud secrets, never in code or logs.
  2. Execution: run once by the engineer through the seed script using service role, **only** when `APP_ENV` ∈ {prototype, test} **and** the database is tagged `synthetic_only = true` in `system_flags`; refuses otherwise.
  3. The bootstrap function inserts both `user_roles` rows in one transaction with `origin='bootstrap'`, `granted_by = null`, `bootstrap_batch_id`, writes two audit rows, sets `system_flags.bootstrap_complete = true`, then the migration drops the function. A check constraint allows `granted_by is null` **only** when `origin='bootstrap'`; a trigger rejects any further `origin='bootstrap'` insert once `bootstrap_complete` is true.
  4. Evidence: bootstrap batch id, timestamp, operator, and verification query output stored in `docs/evidence/m1/`.
  5. All other roles are granted afterwards via `grant_role()` by a security_admin; security_admin grants require the second security_admin's approval.
- Session: auth provider's server-side session/inactivity timeout configured (D-11); actual behaviour documented; frontend timer supplementary.

**Database function privileges**
- Read helpers take **no user argument**: `current_user_has_role(_role)` and `current_user_assigned_to(_patient_id)` always evaluate `auth.uid()`. `SECURITY DEFINER`, `STABLE`, `SET search_path = ''`, boolean only, `REVOKE ALL FROM PUBLIC, anon`, `GRANT EXECUTE TO authenticated`. No function accepting an arbitrary user id is executable by `authenticated`; a patient can therefore only learn their own roles/assignments. `user_roles` / `care_assignments` SELECT policies: own rows only (security_admin/auditor see all via their role).
- Every privileged function re-checks authorization internally (does not rely on the caller having passed a policy).
- State-changing functions (rule transitions, alert transitions, role grants, consent events, dating confirm): `SECURITY DEFINER`, `SET search_path = ''`, first statement checks `auth.uid()` is not null + required role/assignment, validate inputs, write audit row; `REVOKE ALL FROM PUBLIC, anon`; execute granted only to `authenticated`. No dynamic SQL.
- Everything else `SECURITY INVOKER` so RLS applies.
- Server functions call these as the user (bearer client). Service role only for seed script and adapter health checks.

**Current-dating and current-consent views cannot bypass RLS**
- Implemented as views with `WITH (security_invoker = true)` over RLS-protected base tables, so the caller's policies apply. Alternative if needed: `SECURITY INVOKER` set-returning functions taking `patient_id`. Never security-definer views. Grants: `SELECT TO authenticated` only.
- Test: patient B querying the view for patient A returns 0 rows; unassigned staff returns 0 rows.

**Prototype-wide clinical automation gate (permanently off)**
- In the prototype deployment there is **no enable path at all**: no flag-setting function, no API, no UI, no admin route. `create_rule_alert` and the rule evaluator are compiled as stubs that unconditionally raise `clinical_automation_disabled_in_prototype`; rule activation to `active` is rejected for the same reason. Environment variables are not consulted.
- Manual staff-created simulated alerts remain allowed, always `simulation = true`.
- **Future live activation (out of scope)** requires a separate, reviewed release containing the real evaluator, plus recorded evidence of: approved protocol version; clinical governance sign-off; operational sign-off incl. verified coverage hours (D-15); security/privacy sign-off (D-03); integration readiness with verified delivery channel (D-05); and a release authorization record. No environment variable or single role can substitute (D-18).

**Simulated vs genuine approval:** all synthetic content and care-plan fixtures carry `approval_kind = 'simulated'` and display "Simulated approval — not clinically reviewed". `approval_kind = 'clinical'` cannot be set in the prototype (check constraint + function refuses). Approval of any item requires an approver with content_approver (content) or clinician + content_approver (care plan) role who is **not** the author; enforced in the approval function and a table check (`approved_by <> authored_by`).

Policy matrix — as Revision 2 §4, plus: content_registry (patient: published only; admin: draft; content_approver: approve/publish), care_plan_items (patient: approved own; clinician assigned: author; approve by a different clinician), appointments + reschedule_requests (patient: own read + create request; coordinator assigned: manage), system_flags (read authenticated; write via gated function only), user_roles (write only via security_admin function).

## 6. Clinical rule and alert governance
- `clinical_rule_versions`: once status ≥ `submitted`, columns `definition, protocol_source, population, site, version` are **immutable** — enforced by a BEFORE UPDATE trigger that rejects changes to them; changes require a new version. Only `status`, approval/activation metadata may change, and only through the transition function. DELETE revoked for all roles.
- Lifecycle: draft → submitted (admin) → approved (protocol_approver ≠ submitter, evidence URL required; in prototype marked `approval_kind='simulated'`) → retired. The `active` state is **unreachable in the prototype**.
- "2+ consecutive Severe": seeded draft, severity mapping null; evaluation impossible (gate off, undefined "Severe", not approved).
- Alert transitions, actors, delivery states: unchanged from Revision 2 §6.

## 7. Symptom policy
- **One entry per patient per local calendar day** (unique patient_id + entry_date). A second submit that day **updates** that entry.
- `client_request_id` makes retries idempotent; `version` gives optimistic concurrency (stale version → conflict, nothing overwritten).
- **Correction history:** every update inserts the previous values into `symptom_entry_revisions` (version, nausea, fatigue, **full previous note**, changed_by, changed_at, reason). Revisions are append-only, readable by the patient and assigned clinicians, never by admin/auditor. Audit log records only "entry X updated, fields changed" — no values or note text.
- Backdated entries allowed for up to 7 days (proposed, D-13); entry_date never in the future.
- Chart: missing days are gaps.

## 8. Pregnancy dating
Timezone: all "today" calculations use the patient's configured timezone, default **Asia/Kolkata** (D-14). Dates stored as `date`, timestamps as `timestamptz` (UTC).

Each dating event resolves to one **anchor EDD**:
| Method | Inputs | Anchor EDD |
|---|---|---|
| lmp | lmp_date | lmp + 280 d |
| patient_edd | edd | edd |
| ultrasound | scan_date, GA at scan (w+d) | scan_date + (280 − GA_days) |
| clinician_edd | edd, clinician id, reason | edd |
GA(today) = 280 − (anchor EDD − today) days, shown as "Xw Yd".

Authority (single function `dating_current_for(patient)`):
1. Latest **clinician_confirmed** event (any method; a clinician may confirm an LMP, ultrasound or own EDD event) wins.
2. Else latest unconfirmed event, labelled "Unconfirmed".
3. Later patient entries never supersede a confirmed event; they create a discrepancy for staff.
4. Clinician re-dating creates a new confirmed event that supersedes the old; history kept.
Which method should be preferred when LMP and ultrasound disagree is a **clinical decision (D-02)**; the system does not auto-redate.
Trimesters (provisional): T1 0w0d–13w6d, T2 14w0d–27w6d, T3 ≥28w0d. Past EDD: neutral message, no state change. Implausible dates: prompt, not rejection.

## 9. Acceptance tests (additions to Revision 2 §10)
| Area | Case | Expected | Layer |
|---|---|---|---|
| PoC | User B reads A's poc row via server fn | 0 rows | SF, DB |
| PoC | Server fn without bearer | 401 | SF |
| PoC | Same on Workers preview build | Same results | Integration |
| Views | Patient B selects dating/consent view for A | 0 rows | DB |
| Views | Unassigned staff selects view | 0 rows | DB |
| Functions | anon executes any definer function | permission denied | DB |
| Functions | authenticated patient calls rule-transition fn | raises | DB |
| Roles | admin inserts user_roles | denied | DB, SF |
| Roles | security_admin grants self | denied | SF |
| Roles | single security_admin grants security_admin | pending until 2nd approval | SF |
| Rules | Update definition of submitted/approved version | trigger rejects | DB |
| Rules | Delete any rule version | denied | DB |
| Gate | Activate any rule version (any role, incl. security_admin) | rejected | DB, SF |
| Gate | `create_rule_alert` called directly via RPC | raises | DB |
| Gate | Search schema for any function/flag that enables automation | none exists | DB (catalog query) |
| Gate | Setting any env var then calling evaluator | still raises | Integration |
| Helpers | Patient calls helper with another user's id | no such callable signature | DB |
| Helpers | Patient selects others' user_roles / care_assignments | 0 rows | DB |
| Helpers | Patient calls each privileged fn directly via RPC | raises not_authorized | DB |
| Bootstrap | Re-run bootstrap after completion | fails / not found | DB |
| Bootstrap | Seeded roles present; protocol/content approvers ×2 | as stated | DB |
| PoC | After cleanup, poc table/fn/users exist | none | DB |
| Approval | Content author approves own item | rejected | DB, SF |
| Approval | Set approval_kind='clinical' | rejected | DB |
| Approval | Simulated-approval label shown on every fixture | present | B |
| AI page | Copy never calls it an assistant that answers | verified | B |
| Dating | Ultrasound 8w0d on 2026-03-01 | EDD = 2026-03-01 + 224 d = 2026-10-11 | U |
| Dating | Confirmed ultrasound then patient LMP | Current = ultrasound; discrepancy flagged | U, SF |
| Dating | Clinician re-dates | New confirmed current; old superseded, retained | SF, DB |
| Dating | Day boundary 23:30 vs 00:30 IST | GA uses IST date | U |
| Symptoms | Second submit same IST day | Same row updated; 1 revision with prior note | SF, DB |
| Symptoms | Admin/auditor reads revisions | 0 rows | DB |
| Symptoms | Future entry_date / >7 days back | rejected | U, SF, DB |
| Content | Patient reads draft content | 0 rows | DB |
| Care plan | Patient reads unapproved item | 0 rows | DB |
| Care plan | Author approves own item | rejected | DB |
| Appointments | Every appointment UI shows "Synthetic" label | present | B |
| Appointments | Reschedule shows "Requested — not confirmed" until staff action | as stated | B, SF |
| Assistant | /assistant makes no model network call | none | B |

## 9a. Seed and cleanup criteria (M-PoC, M1+)
- Seed refuses unless `APP_ENV` ∈ {prototype, test} **and** `system_flags.synthetic_only = true`; refusal is a tested case.
- Every seeded row has `is_synthetic = true`; seeded accounts use `@synthetic.invalid`; names are obviously fictional ("Synthetic Patient 01").
- Seed is idempotent (re-run creates no duplicates) and records a `seed_batch_id` on every row.
- Cleanup removes by `seed_batch_id` in dependency order, including auth users; append-only audit rows are retained but reference only ids.
- Post-cleanup verification query returns zero rows for the batch across all tables and `auth.users`; output stored as evidence.
- A production-tagged environment rejects any insert with `is_synthetic = true` (trigger) — prevents synthetic data leaking into a real environment later.

## 10. Unresolved decision register
Remaining blockers: **D-01** (revised documents) and **D-16** (your scope approval) block M1+. M0 and M-PoC can proceed once you approve them.

| ID | Decision / dependency | Owner | Status | Blocks | Evidence |
|---|---|---|---|---|---|
| D-01 | Upload PRD v3.0 + Workflow v1.0 | You | **Open — blocking** | M1 start (re-trace) | PDFs |
| D-16 | Approve Option A reduced prototype scope + formal deferrals in §1 | You | **Open — explicit approval required** | M1 | Written approval |
| D-02 | Clinical: dating method precedence, trimester bounds, severity labels, thresholds, severe-days rule, care-plan approval roles | Clinical lead | Open | R14, R15, R27, M4b sign-off | Signed protocol |
| D-03 | DPDP: notices, purposes, defaults, retention, deletion, DSR, audit access | Legal/DPO | Open | Pilot | Legal memo |
| D-04 | SMS OTP provider | IT | Open | R02 | Contract + sandbox |
| D-05 | Notification/emergency delivery channel | IT + Clinical | Open | R18, R24c | Tested channel |
| D-06 | Local emergency numbers + instructions | Clinical | Open | R20, R27 | Approved copy |
| D-07 | EHR/ABDM/booking specs + sandbox | IT | Open | R03, booking | Spec + creds |
| D-08 | Content authoring/approval workflow + first items | Clinical + Content | Open | R07 text | Process doc |
| D-09 | AI provider, disclosure, scope, safety routing | Product + Clinical | Open | R16b | Approved spec |
| D-10 | Caregiver access model | Security | Open | R26 | Design review |
| D-11 | Session inactivity enforcement capability | Engineering | To verify in M-PoC | R28 | Config test |
| D-12 | Hindi translation | Content | Open | R29 | Reviewed strings |
| D-13 | One entry/day, update-in-place, 7-day backdating | You + Clinical | Proposed | M3 | Approval |
| D-14 | Timezone: patient setting, default Asia/Kolkata | You | Proposed | M2 | Approval |
| D-15 | Care-team coverage hours | Operations | Open | Availability copy | Staffing plan |
| D-17 | Two-person rule for security_admin; genesis pair bootstrap | You + Security | Proposed | M1 | Approval |
| D-18 | Future live clinical-automation release criteria | Clinical, Ops, Security/DPO, IT | Open (not needed for prototype) | Any live automation | Signed release authorization |

## 11. Assumptions awaiting your approval
1. Work proceeds to M0 and M-PoC only until D-01 is resolved; M1+ re-traced against v3.0 first.
2. Option A minimum for appointments, content, care plan and AI page (§1).
3. Email + password, no public sign-up, synthetic seeded accounts.
4. Role set in §5, including separate security_admin, protocol_approver, content_approver.
5. Clinical automation has no enable path in the prototype; manual simulated alerts only.
8. All approvals in the prototype are simulated and labelled.
6. Symptom policy §7 and dating method §8 used provisionally, labelled.
7. Patients see no alert status in the foundation.


## Appendix A. Complete database schema (M-PoC → M5, proposed, not created)
Conventions: every table has `id uuid primary key default gen_random_uuid()` (unless stated), `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()` (except append-only tables). RLS enabled on all; GRANTs exactly as listed; `anon` granted nothing on any table. FKs `on delete restrict` unless stated. Patient-data tables carry `is_synthetic boolean not null default true` and `seed_batch_id uuid null`.

### A.1 Enums
`app_role`: patient, coordinator, clinician, admin, protocol_approver, content_approver, auditor, security_admin
`approval_kind`: simulated, clinical (clinical rejected in prototype by check `approval_kind = 'simulated'`)
`rule_status`: draft, submitted, approved, retired
`alert_status`: open, acknowledged, in_review, resolved, dismissed
`content_status` / `care_item_status`: draft, submitted, approved, published, retired
`dating_method`: lmp, patient_edd, ultrasound, clinician_edd
`dating_confirmation`: unconfirmed, clinician_confirmed, superseded
`consent_event_type`: acknowledged, granted, withdrawn
`adapter_state`: simulated, not_configured, configured_unverified, connected, degraded, failed
`delivery_state`: not_configured, queued, sent, delivered, failed

### A.2 Identity and access
| Table | Columns (constraints) | Grants | Policies |
|---|---|---|---|
| system_flags | key text pk, value jsonb not null, updated_by uuid | SELECT authenticated | select all; no write grants (definer fns only) |
| profiles | user_id uuid pk → auth.users on delete cascade, display_name text not null check len 1–100, preferred_language text not null default 'en', timezone text not null default 'Asia/Kolkata' | S/U authenticated | own row select/update |
| user_roles | user_id → auth.users, role app_role, origin text not null check in ('bootstrap','grant'), granted_by uuid null → auth.users, bootstrap_batch_id uuid null, granted_at; unique(user_id, role); check ((origin='bootstrap' and granted_by is null and bootstrap_batch_id is not null) or (origin='grant' and granted_by is not null and granted_by <> user_id)) | SELECT authenticated | own rows; security_admin & auditor all |
| role_grant_requests | target_user_id, role, requested_by not null, approved_by null, status check in (pending, approved, rejected), check (approved_by is null or approved_by <> requested_by), check (status <> 'approved' or approved_by is not null) | SELECT authenticated | security_admin only |
| care_assignments | patient_id → patients, staff_user_id → auth.users, assignment_role app_role check in (coordinator, clinician), active bool, starts_at, ends_at null check (ends_at is null or ends_at > starts_at), assigned_by not null; unique partial (patient_id, staff_user_id) where active | SELECT authenticated | patient own; staff own rows; admin, auditor all; writes via fn (admin) |

### A.3 Patient record
| Table | Columns | Policies |
|---|---|---|
| patients | user_id unique → auth.users, synthetic_mrn text unique not null check like 'SYN-%', dob date not null check (dob < current_date), blood_type text null, ehr_source_state text not null default 'simulated' | patient own; assigned staff select |
| emergency_contacts | patient_id, name 1–100, relationship 1–50, phone_e164 check '^\+[1-9][0-9]{7,14}$'; trigger max 3 per patient | patient CRUD own; assigned staff select |
| notification_preferences | patient_id pk, daily_reminder, weekly_update, appointment_reminder bool not null default false | patient own |
| delivery_capabilities | channel text pk, state delivery_state not null default 'not_configured' | select authenticated; no write grants |

### A.4 Pregnancy dating
| Table | Columns | Policies |
|---|---|---|
| pregnancies | patient_id, status check in (active, ended), created_by; unique partial (patient_id) where active | patient own; assigned staff |
| pregnancy_dating_events (append-only) | pregnancy_id, method dating_method, lmp_date, edd_date, scan_date, ga_at_scan_days int check 0–300, anchor_edd date not null (computed in insert fn), entered_by not null, source text check in (patient, staff, simulated_ehr), confirmation dating_confirmation, confirmed_by null, confirmed_at null, supersedes_id null → self, reason text; check method-specific inputs present (lmp→lmp_date; ultrasound→scan_date+ga; *_edd→edd_date); check (confirmation <> 'clinician_confirmed' or (confirmed_by is not null and confirmed_at is not null)); no UPDATE/DELETE grant; status changes by insert of a superseding event | patient insert unconfirmed own + select; assigned clinician insert/confirm via fn |
| view dating_current (security_invoker) | patient_id, pregnancy_id, anchor_edd, method, confirmation | inherits base RLS |

### A.5 Consent
| Table | Columns | Policies |
|---|---|---|
| consent_notices | code text, version int, language text, text_hash text not null, published_at; unique(code, version, language) | select authenticated |
| consent_events (append-only) | patient_id, notice_id, purpose text check in (terms, privacy_notice, research, marketing, data_sharing), event consent_event_type, actor uuid not null, channel text, at | patient insert own/select own; assigned staff select; auditor select |
| view consent_current (security_invoker) | latest event per patient+purpose | inherits base RLS |

### A.6 Symptoms
| Table | Columns | Policies |
|---|---|---|
| symptom_entries | patient_id, pregnancy_id, entry_date date not null, nausea smallint null check 1–3, fatigue smallint null check 1–3, note varchar(500) null, entered_by not null, source text check in (patient, staff_proxy, simulated), client_request_id uuid unique not null, version int not null default 1; check (nausea is not null or fatigue is not null); unique(patient_id, entry_date); trigger: entry_date ≤ patient-local today and ≥ today − 7 | patient insert/update own via fn; assigned clinician/coordinator select |
| symptom_entry_revisions (append-only) | entry_id, version, nausea, fatigue, note, changed_by not null, changed_at, reason; unique(entry_id, version) | patient own select; assigned clinician select; nobody else |

### A.7 Content, care plan, appointments
| Table | Columns | Policies |
|---|---|---|
| content_items | slug unique, title, body_md, audience text, gestational_week_from/to int null, status content_status, authored_by not null, approved_by null, approved_at null, approval_kind not null default 'simulated' | patient select where status='published'; admin draft CRUD; content_approver approve via fn |
| care_plan_items | patient_id, category text check in (nutrition, activity, checkups, wellness), title, detail, status care_item_status, authored_by not null (clinician), approved_by null, approved_at null, approval_kind default 'simulated' | patient own where approved/published; assigned clinician author; approve via fn |
| appointments | patient_id, kind text, clinician_name text, starts_at timestamptz, location text, notes, is_synthetic true **check (is_synthetic)** in prototype, created_by not null | patient own select; assigned coordinator CRUD |
| reschedule_requests | appointment_id, requested_by not null, preferred_window tstzrange, status check in (requested, accepted_internal, declined, withdrawn), handled_by null, check (status = 'requested' or status='withdrawn' or handled_by is not null) | patient own insert/select/withdraw; assigned coordinator handle |

**Approval constraints (NULL-safe), applied to content_items, care_plan_items, clinical_rule_versions, role_grant_requests:**
- `check (status not in ('approved','published') or (approved_by is not null and approved_at is not null))`
- `check (approved_by is null or approved_by <> authored_by)` — with `authored_by not null`, so `<>` can never evaluate to NULL when an approver is set.
- `check (status in ('approved','published') or (approved_by is null and approved_at is null))` — no stray approver on unapproved rows.
- Approval functions additionally verify `current_user_has_role(required role)`, approver ≠ author, and write an audit row; direct UPDATE of approval columns is not granted.

### A.8 Rules, alerts, audit, integrations
| Table | Columns | Policies |
|---|---|---|
| clinical_rules | key unique, title, description | staff select |
| clinical_rule_versions | rule_id, version int, definition jsonb not null, protocol_source text not null, population text, site text, status rule_status, effective_from/to date null, validation_evidence_url text, authored_by (=submitter) not null, approved_by null, approved_at null, approval_kind default 'simulated'; unique(rule_id, version); approval checks A.7; immutability trigger once status ≥ submitted; no DELETE grant | staff select; transitions via fn |
| alerts | patient_id, origin text check (origin = 'manual_simulation') in prototype, rule_version_id null, simulation bool not null check (simulation), operational_priority text check in (routine, priority), clinical_severity text not null default 'unassessed', status alert_status, assigned_to null, disposition null, closure_reason null, created_by not null; check (status not in ('resolved','dismissed') or closure_reason is not null) | assigned staff select; transitions via fn; patient none |
| alert_events (append-only) | alert_id, from_status, to_status, actor not null, actor_role app_role, note, at | assigned staff, auditor select |
| alert_deliveries | alert_id, channel, state delivery_state default 'not_configured', evidence_ref null, check (state not in ('sent','delivered') or evidence_ref is not null) | assigned staff select; no write grants |
| audit_log (append-only) | actor uuid, actor_role, entity text, entity_id uuid, action text, changed_fields text[], request_id uuid, at; no value/note columns | auditor, security_admin select; inserts only by definer triggers; no UPDATE/DELETE grant to any role |
| integration_adapters | key text pk check in (ehr, abdm, sms_otp, push, booking, ai, paging), state adapter_state default 'not_configured', last_check_at null, last_check_result jsonb null, checked_by null; check (state <> 'connected' or (last_check_at is not null and last_check_result is not null)) | select staff; update admin via fn only |

### A.9 M-PoC only (removed at close)
`poc_notes(id, owner_id → auth.users, body text check len ≤ 200, seed_batch_id)` — GRANT S/I to authenticated; policy owner_id = auth.uid(). Cleanup: drop policies, table, server fn and the two PoC users; verification query against `pg_tables`, `pg_policies`, `auth.users` for the batch returns 0; evidence retained in `docs/evidence/poc/`.

### A.10 Function privilege summary
| Function | Security | Callable by | Internal checks |
|---|---|---|---|
| current_user_has_role(role), current_user_assigned_to(patient) | definer, stable, search_path='' | authenticated | binds auth.uid() |
| grant_role / request_security_admin / approve_role_request | definer | authenticated | security_admin; not self; approver ≠ requester |
| assign_care_team | definer | authenticated | admin |
| record_dating_event / confirm_dating | definer | authenticated | patient own (unconfirmed) / assigned clinician |
| record_consent_event | definer | authenticated | patient own |
| upsert_symptom_entry | definer | authenticated | patient own; idempotency; version check; writes revision |
| submit/approve/retire rule version | definer | authenticated | role, approver ≠ author; `active` unreachable |
| create_rule_alert, evaluate_rules | stub | none (EXECUTE revoked) | always raises |
| create_simulated_alert / transition_alert | definer | authenticated | assigned staff; allowed transition table |
| approve_content / approve_care_item | definer | authenticated | content_approver / clinician+content_approver; ≠ author |
| bootstrap_security_admins | definer, dropped after use | service role only, once | env + synthetic_only + not complete |
All: `REVOKE ALL ... FROM PUBLIC, anon`; `SET search_path = ''`.

### A.11 Additional tests from this revision
| Case | Expected | Layer |
|---|---|---|
| Insert approved content with approved_by NULL | rejected | DB |
| Approve with approved_by = authored_by | rejected | DB |
| Unapproved row with approved_by set | rejected | DB |
| user_roles insert origin='grant', granted_by NULL | rejected | DB |
| Second bootstrap insert after completion | rejected | DB |
| Seed in env without synthetic_only flag | refuses | Integration |
| Cleanup leaves rows for batch | 0 rows verified | DB |
| alert_deliveries 'sent' without evidence | rejected | DB |
| Adapter 'connected' without check result | rejected | DB |
| M0 pages axe scan 375/1280px | 0 serious/critical | B |
| M0 pages make backend/AI requests | none | B |
