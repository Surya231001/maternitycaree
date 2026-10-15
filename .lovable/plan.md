# Manipal Maternity CARE Companion — Foundation Plan (Revision 2)

Status: PLANNING ONLY. Synthetic-data prototype. Not clinically approved, not production-ready, not claimed to satisfy any full PRD.

## 0. Blocking finding — governing documents missing
Attached: **PRD v2.0** ("Refined & Audited", April 2026) and the **unrevised Workflow blueprint** (no version). **Not attached:** Workflow Revised v1.0, PRD Revised v3.0.
- Traceability below cites PRD v2.0 / Workflow (orig). Every row is "unverified against v3.0 / v1.0".
- No milestone may be marked aligned with v3.0/v1.0 until those files are provided and this matrix is re-run. **D-01 blocks sign-off of M2 onward.**

## 1. Source and scope matrix
Status key: INC included, DEF deferred by scope decision, BLK blocked by dependency, EXC excluded.

| ID | Requirement (source) | Milestone | Acceptance criteria | Status | Deviation / approval |
|---|---|---|---|---|---|
| R01 | Login is first screen; no protected route without auth (PRD F1) | M1 | Signed-out request to any app URL redirects to /login; server functions return 401 | INC | — |
| R02 | Mobile + SMS OTP, 3 tries → 10 min lock (PRD F1) | — | — | BLK | No SMS provider (D-04). Prototype uses email+password; OTP shown "Not configured" |
| R03 | EHR-linked account creation (PRD F1, Workflow 1.2) | R6 | — | BLK | No EHR spec/env (D-07). Synthetic MRN only |
| R04 | 5-step onboarding (PRD audit #12) | M2 | Week/EDD, care-team intro (synthetic), notification prefs, consent, tour; resumable | INC (4 steps; tour DEF) | Product owner |
| R05 | Comprehensive assessment: history, PHQ-9/GAD-7, SDoH (Workflow 1.2) | R4 | — | DEF | Licensed tools + clinical cut-offs (D-02) |
| R06 | Single source for gestational week (PRD audit #3) | M2 | Identical week/trimester on every screen from one function | INC | Conventions need clinical sign-off (D-02) |
| R07 | Weekly baby development content (PRD F2) | R2 | — | DEF | Needs approved-content registry + approved text (D-08). Shown "Not available in prototype" |
| R08 | Personalised care plan + % completion (PRD F5, audit #11) | R2 | — | DEF | Clinician-approved plan source (D-02). No hard-coded plan shown |
| R09 | Nausea/fatigue 1–3 tap logging (PRD F3) | M3 | Tap selects instantly; stored as integer 1–3; DB check constraint | INC | Severity **labels** unconfigured (D-02) |
| R10 | Notes ≤500 chars (PRD F3) | M3 | Rejected >500 at UI, server and DB | INC | — |
| R11 | Submit enabled once one rated; toast; appears in history (PRD F3, audit #8) | M3 | As stated; no duplicate on double-submit | INC | — |
| R12 | History reverse-chronological, paginated (PRD F3) | M3 | Paginated; corrections visible | INC | — |
| R13 | 7–14 day trend chart (PRD F3) | M3 | Missing days are gaps, never 0 | INC | — |
| R14 | Contextual tips + "When to seek help" thresholds (PRD F3) | — | — | BLK | Clinical thresholds (D-02). Panel shows "Awaiting approved guidance" |
| R15 | 2+ consecutive Severe → alert coordinator (PRD F3) | M5 | Rule seeded inactive; server refuses activation without approved version | INC as governed-inactive | Clinical approver (D-02) |
| R16 | Priya AI chat, context-aware, no "AI" wording (PRD F4) | R2 | — | DEF + EXC (wording) | AI disclosure is mandatory; "no AI wording" excluded. Needs D-09 |
| R17 | Profile details; EHR fields locked (PRD F5) | M4 | Locked fields labelled "Simulated EHR source", not editable by patient | INC | — |
| R18 | Notification preferences persist; emergency locked on (PRD F5) | M4 | Prefs persist; emergency shown "Delivery not configured" — never "enabled" | INC (modified) | D-05 |
| R19 | Privacy toggles; marketing on by default (PRD F5) | M2/M4 | Purpose consents opt-in, off by default | INC (modified) | Legal/DPDP (D-03) |
| R20 | Up to 3 emergency contacts; tel: links (PRD F5) | M4 | Add/edit/delete; max 3 enforced in DB; dialer opens | INC | Hospital emergency instructions BLK (D-06) |
| R21 | Password change / 2FA (PRD F5) | M4 (password) | Password change works; 2FA DEF | INC/DEF | — |
| R22 | Data export (PRD F5, P2) | R2 | — | DEF | D-03 |
| R23 | Care-plan PDF download (PRD F5, P1) | R2 | — | DEF | Depends on R08 |
| R24 | Appointment list/detail/reminders/reschedule (PRD F6) | R2 | — | DEF | Booking/HIS integration (D-07). Route not built; nav shows "Coming later" |
| R25 | Coordinator dashboard of assigned patients (PRD 5.2) | M5 | Lists only active assignments; enforced by RLS | INC | — |
| R26 | Caregiver view-only without account (PRD 5.3) | — | — | BLK | Security design (D-10) |
| R27 | Triage engine L1–L3, emergency scripts (Workflow 5.2) | R3 | — | BLK | Local protocol + India numbers (D-02, D-06). "911" excluded |
| R28 | Session expiry after 24h inactivity (PRD 7.2) | M1 | See §5 | INC (partial) | Provider capability (D-11) |
| R29 | English + Hindi (PRD 7.3) | R2 | — | DEF | D-12 |
| R30 | WCAG 2.1 AA, ≥16px body, 4.5:1 contrast (PRD 7.3) | M0+ | Automated axe check per page, manual keyboard pass | INC | — |
| R31 | Data persisted server-side, user-scoped (PRD audit #7, 7.2) | M1+ | No health data in browser storage | INC (localStorage advice EXC) | — |
| R32 | Third trimester, postpartum, newborn, pediatric to 24 months (Workflow §2–4) | R3–R5 | — | DEF | Approved schedules/content |

**Statement:** M0–M5 deliver R01, R04, R06, R09–R13, R15 (inactive), R17–R21, R25, R28, R30, R31 only. Appointments, care plans, content, AI and triage are deferred and the app will say so.

## 2. Repository as inspected
- Framework: TanStack Start v1.168 + TanStack Router 1.170 (file-based), React 19, Vite 7, Tailwind v4, shadcn/Radix UI, react-query, react-hook-form, zod, date-fns.
- Target: Cloudflare Workers edge runtime.
- Backend/auth: **none connected yet.** Lovable Cloud will be enabled in M1 (database, auth, row-level security). No existing backend is replaced.
- Tests: Vitest + jsdom (`src/test`). Playwright available for browser tests. Database policy tests run as SQL under distinct test user identities.
- Deployment: not published; no custom domain.
- Conclusion: proposed architecture matches; no framework change.

## 3. Architecture and URL map
Layers: `src/domain/` pure logic (dating, rule evaluation, alert transitions, consent status); `src/server/*.functions.ts` server functions with auth middleware + role/assignment checks + zod validation; `src/routes/` UI only; `src/integrations/adapters/` controlled-state adapters.

Underscore folders are **pathless layouts** — they add no URL segment. Real URLs:
```text
File                                    URL                       Guard
routes/index.tsx                        /                         public
routes/login.tsx                        /login                    public
routes/_authenticated/route.tsx         (layout)                  session required (managed gate)
routes/_authenticated/_patient.tsx      (layout)                  role = patient, server-checked
  _patient/onboarding.tsx               /onboarding
  _patient/home.tsx                     /home
  _patient/symptoms.tsx                 /symptoms
  _patient/profile.tsx                  /profile
routes/_authenticated/staff.tsx         /staff (layout)           role in coordinator|clinician|admin|protocol_approver
  staff/index.tsx                       /staff                    work queue
  staff/patients.$patientId.tsx         /staff/patients/:id       + active assignment
  staff/alerts.$alertId.tsx             /staff/alerts/:id         + active assignment
  staff/rules.tsx                       /staff/rules              view: staff; approve: protocol_approver
  staff/integrations.tsx                /staff/integrations       admin
  staff/audit.tsx                       /staff/audit              auditor|admin
```
Staff use a literal `/staff` prefix so patient and staff URLs cannot collide. Layout guards are UX only; every server function and table enforces access independently.

## 4. Schema (M1–M5)
All tables: `id uuid pk`, `created_at`, `updated_at`, explicit GRANTs, RLS on. `is_synthetic boolean not null default true` on all patient-data tables.

```text
user_roles(user_id→auth.users, role app_role, granted_by, granted_at)  unique(user_id,role)
  app_role = patient | coordinator | clinician | admin | protocol_approver | auditor
profiles(user_id pk, display_name, preferred_language)
patients(user_id unique, synthetic_mrn unique, dob, blood_type, ehr_source_state='simulated')
care_assignments(patient_id, staff_user_id, assignment_role, active, starts_at, ends_at, assigned_by)
pregnancies(patient_id, status: active|ended, created_by)
pregnancy_dating_events(pregnancy_id, method: lmp|patient_edd|ultrasound|clinician_edd,
   lmp_date?, edd_date?, scan_date?, ga_at_scan_days?, entered_by, source: patient|staff|simulated_ehr,
   confirmation: unconfirmed|clinician_confirmed|superseded, confirmed_by?, confirmed_at?,
   effective_from, supersedes_id?, reason)          -- append-only
pregnancy_dating_current (view): latest clinician_confirmed event, else latest unconfirmed
symptom_entries(patient_id, pregnancy_id, entry_date date, nausea smallint check 1..3 null,
   fatigue smallint check 1..3 null, note varchar(500), entered_by, source: patient|staff_proxy|simulated,
   client_request_id uuid unique, version int)
   check (nausea is not null or fatigue is not null); unique(patient_id, entry_date)  -- policy D-13
symptom_entry_revisions(entry_id, version, nausea, fatigue, note_changed bool, changed_by, changed_at, reason)
consent_notices(code: terms|privacy_notice|research|marketing|data_sharing, version, language, text_hash, published_at)
consent_events(patient_id, notice_id, purpose, event: acknowledged|granted|withdrawn, actor, channel, at)  -- append-only
consent_current (view): latest event per patient+purpose
notification_preferences(patient_id pk, daily_reminder, weekly_update, appointment_reminder)
delivery_capabilities(channel: push|sms|email|in_app, state)            -- separate from preferences
emergency_contacts(patient_id, name, relationship, phone_e164)  -- trigger enforces ≤3
clinical_rules(key, title, description)
clinical_rule_versions(rule_id, version, definition jsonb (schema-validated), protocol_source,
   population, site, status: draft|submitted|approved|active|retired,
   effective_from?, effective_to?, validation_evidence_url?, submitted_by, approved_by?, approved_at?,
   activated_by?)  unique(rule_id,version); approved_by <> submitted_by
alerts(patient_id, origin: manual_simulation|rule, rule_version_id?, simulation boolean not null,
   operational_priority: routine|priority, clinical_severity: unassessed|<approved scale>,
   status, assigned_to?, disposition?, closure_reason?)
alert_events(alert_id, from_status, to_status, actor, actor_role, note, at)  -- append-only
alert_deliveries(alert_id, channel, state: not_configured|queued|sent|delivered|failed, evidence_ref?, at)
audit_log(actor, actor_role, entity, entity_id, action, changed_fields text[], request_id, at) -- append-only, no note/clinical values
integration_adapters(key: ehr|abdm|sms_otp|push|booking|ai|paging,
   state: simulated|not_configured|configured_unverified|connected|degraded|failed,
   last_check_at?, last_check_result?, checked_by?)
```
Deferred tables (not created in M0–M5): care_plans, care_plan_items, appointments, content_registry.

### Policy matrix (RLS + server function, both required)
| Table | Patient | Assigned coordinator/clinician | Admin | Protocol approver | Auditor |
|---|---|---|---|---|---|
| user_roles | read own | read own | insert/delete via server fn only (not self) | read own | read |
| patients, profiles | read own; update non-locked profile fields | read | read (no clinical) | — | — |
| care_assignments | read own | read own | manage | — | read |
| pregnancy_dating_events | insert unconfirmed; read own | read; clinician: insert/confirm | — | — | — |
| symptom_entries / revisions | insert/update own (revision row) | read | — | — | — |
| consent_events | insert own; read own | read current status | — | — | read |
| notification_prefs, contacts | CRUD own | read contacts | — | — | — |
| clinical_rule_versions | — | read | create draft | approve/activate/retire | read |
| alerts / alert_events | none in M5 | read; transitions per §6 | read | — | read |
| audit_log | — | — | read | — | read |
No UPDATE/DELETE grants on any append-only table for any role; writes via `security definer` functions/triggers. `has_role()` security-definer helper. No service-role use for ordinary user operations.

## 5. Identity, auth and sessions
- Registration: **public sign-up disabled.** Accounts are seeded demo identities (2 patients, 2 coordinators, 1 clinician, 1 admin, 1 protocol approver) created by a seed script that refuses to run when `APP_ENV=production`.
- Staff provisioning: admin invites via a server function; role grant recorded with `granted_by`; an admin cannot grant roles to self; last-admin removal blocked.
- Role spoofing: roles only read from `user_roles` server-side; never from token claims edited client-side or from browser storage.
- Session expiry: configure the auth provider's inactivity/session timeout server-side (D-11). If the provider cannot enforce 24h inactivity exactly, document the actual behaviour; a frontend timer is supplementary only.

## 6. Clinical-rule and alert governance
Rule version lifecycle (server-enforced by a `security definer` function, not UI):
```text
draft --submit(admin)--> submitted --approve(protocol_approver ≠ submitter, evidence required)--> approved
approved --activate(protocol_approver, effective_from set, definition valid)--> active
any --retire(protocol_approver)--> retired   (terminal)
```
Evaluator runs only `active` versions within effective dates. "2+ consecutive Severe" is seeded as **draft**, with no severity mapping configured — it cannot evaluate even if activated, because "Severe" is undefined until D-02.

Alert states and actors:
```text
open --acknowledge(assigned coordinator|clinician)--> acknowledged
acknowledged --start_review(clinician)--> in_review
in_review --resolve(clinician, disposition+closure_reason)--> resolved
open|acknowledged --dismiss(coordinator|clinician, reason)--> dismissed
resolved|dismissed --reopen(clinician, reason)--> open
```
Any other transition is rejected server-side. "Acknowledged" means acknowledged **in this app by a named user**, never that a patient/clinician was notified. Every alert shows: SIMULATION badge, operational priority, clinical severity ("Unassessed"), and each delivery channel as "Not configured". Patients see no alert status in M5.

## 7. Pregnancy dating conventions (proposed, need D-02 approval)
- Gestational age = days since LMP (or EDD − 280 days), displayed as completed weeks + days ("12w 3d").
- Authoritative value: latest clinician-confirmed dating event; otherwise latest patient entry, labelled "Unconfirmed". New patient entries never supersede a confirmed value; they appear as a pending discrepancy for staff.
- Trimesters (proposed): T1 0w0d–13w6d, T2 14w0d–27w6d, T3 28w0d+. Configurable, labelled provisional.
- Dates stored as `date` (no time); "today" computed in the patient's timezone (default Asia/Kolkata, D-14).
- Past EDD: show "Past estimated due date — please contact your care team" (copy needs approval); no automatic state change. Future LMP or EDD > ~44 weeks out flagged as "Please check this date" — a data-entry prompt, not a clinical rejection.

## 8. Patient experience rules
- Every page: "Prototype – synthetic data, not for clinical use" banner.
- AI assistant: not present; nav item absent. No AI consent asked.
- Emergency guidance: "Emergency instructions awaiting approval" plus patient's own contacts only.
- Save states: idle → saving → saved | error (input retained, retry) | queued-offline (not supported in M3; shows "You're offline, not saved").
- Notification screen shows preference and, separately, "Delivery: not configured".

## 9. Milestones
| M | Scope | Exit criteria |
|---|---|---|
| M0 | Design system, landing, /login shell, banner, a11y baseline | axe clean; banner everywhere; head tags |
| M1 | Enable Cloud, roles, user_roles, seed (non-prod guarded), auth gate, /staff + patient layouts, audit_log, integration_adapters | Signed-out & wrong-role tests pass at DB + server fn layer |
| M2 | Consent notices/events, onboarding, dating events + current view | Dating & consent tests pass; one dating source |
| M3 | Symptom entries, revisions, history, chart | Idempotency, constraint, gap-plot tests pass |
| M4 | Profile, contacts, prefs, delivery capability, password change | Limits enforced in DB; emergency never shown "enabled" |
| M5 | Care assignments UI, queue, simulated alerts, rule registry & governance, audit viewer | Forbidden transitions & activation attempts rejected server-side |

## 10. Acceptance-test matrix (layer: U unit, DB policy, SF server fn, B browser)
| Area | Case | Expected | Layer |
|---|---|---|---|
| Dating | LMP only | GA from LMP, "Unconfirmed" | U |
| Dating | LMP and EDD conflict | Both stored; discrepancy flagged; no overwrite | U, SF |
| Dating | Patient edit after clinician confirm | Confirmed value unchanged; pending discrepancy | SF, DB |
| Dating | Patient tries to confirm | Rejected | DB |
| Dating | Past EDD / far-future date | Prompt shown, saved | U, B |
| Access | Patient A reads B's symptoms | 0 rows | DB |
| Access | Unassigned coordinator reads patient | 0 rows / 403 | DB, SF |
| Access | Assignment revoked mid-session | Next request denied | DB, SF |
| Access | Patient inserts own user_roles row | Denied | DB |
| Access | Admin grants self role | Denied | SF |
| Access | Patient opens /staff | Redirect + server fn 403 | B, SF |
| Consent | Grant, withdraw, re-grant | 3 events; current = granted; history readable | DB, SF |
| Consent | Withdraw research | Excluded from research processing flag | U |
| Symptoms | Double submit same client_request_id | One row | SF, DB |
| Symptoms | Second entry same day | Updates (revision row) per D-13 | SF |
| Symptoms | Value 0 or 4; note 501 chars; none rated | Rejected at UI, SF, DB | U, SF, DB |
| Symptoms | Missing days in chart | Gaps, not zero | U |
| Symptoms | Save fails (simulated 500) | Error shown, input kept, retry works | B |
| Alerts | open → resolved directly | Rejected | SF, DB |
| Alerts | Patient changes alert | Denied | DB |
| Alerts | Delivery view | "Not configured", no sent/delivered | U, B |
| Rules | Activate draft/submitted/retired | Rejected | SF, DB |
| Rules | Approver = submitter | Rejected | DB |
| Rules | Malformed definition | Rejected by schema validation | U, SF |
| Rules | Severe-days rule evaluated | No alert produced | U |
| Audit | Update/delete audit_log row (any role) | Denied | DB |
| Audit | Audit payload | No note text / clinical values | U |
| Session | Expired token calls server fn | 401; UI to /login | SF, B |
| Concurrency | Two edits same entry (stale version) | Second gets conflict, no silent overwrite | SF |
| Network | Offline submit | "Not saved" state; no false success | B |
| Seed | Seed script with APP_ENV=production | Refuses | U |
| Integrations | Status page without real check | Never shows "connected" | U |

## 11. Dependency and decision register
| ID | Item | Owner | Status | Blocks | Evidence needed |
|---|---|---|---|---|---|
| D-01 | Provide PRD v3.0 + Workflow v1.0 | Product | Open | M2 sign-off | Documents |
| D-02 | Clinical approvals: dating conventions, trimester bounds, severity labels, thresholds, severe-days rule | Clinical lead | Open | R14, R15 activation, R27 | Signed protocol |
| D-03 | DPDP: notice text, purposes, defaults, retention, deletion, data-subject requests, audit access | Legal/DPO | Open | Pilot | Legal memo |
| D-04 | SMS OTP provider | IT | Open | R02 | Contract + test env |
| D-05 | Emergency/notification delivery channel | IT + Clinical | Open | R18 | Tested channel |
| D-06 | Local emergency numbers and instructions | Clinical | Open | R20 text, R27 | Approved copy |
| D-07 | EHR/ABDM/booking interface specs + sandbox | IT | Open | R03, R24 | Spec + credentials |
| D-08 | Content approval workflow | Clinical + Content | Open | R07 | Process doc |
| D-09 | AI provider, disclosure wording, scope, safety routing | Product + Clinical | Open | R16 | Approved spec |
| D-10 | Caregiver access model | Security | Open | R26 | Design review |
| D-11 | Session inactivity enforcement capability | Engineering | Open | R28 | Config test |
| D-12 | Hindi translation and review | Content | Open | R29 | Reviewed strings |
| D-13 | Daily-entry policy (one per day, edit vs multiple) | Product + Clinical | Proposed: one/day, editable | M3 | Decision |
| D-14 | Timezone policy | Product | Proposed: Asia/Kolkata default | M2 | Decision |
| D-15 | Care-team coverage hours | Operations | Open | Any availability copy | Staffing plan |

## 12. Assumptions needing your approval
1. Proceed on PRD v2.0 / original Workflow until D-01, with the "unverified" label on every requirement.
2. Appointments, care plans, weekly content and AI deferred to R2 (not foundation).
3. Email + password sign-in with public sign-up disabled; seeded demo accounts only.
4. Staff URLs under literal `/staff`; patient URLs at top level.
5. `protocol_approver` and `auditor` are roles separate from `admin`.
6. One symptom entry per day, editable with revision history (D-13).
7. Proposed trimester boundaries and GA display used provisionally, labelled as such.
8. Marketing and research consent off by default.
9. Patients see no alert status in the foundation.
10. Lovable Cloud enabled in M1 as the backend.
