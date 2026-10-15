# Manipal Maternity CARE Companion — Foundation Plan (Revision 4)

Status: PLANNING ONLY. Synthetic-data prototype. Not clinically approved, not production-ready. No code, migrations or deployment until you approve M0.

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
| M0 | Design system, landing, /login shell, prototype banner, a11y baseline | axe clean; banner everywhere |
| **M-PoC** | Enable Cloud; one table `poc_notes` with owner RLS; two seeded users; one `requireSupabaseAuth` server fn reading it; deploy-shaped build on Workers runtime | User A reads own row via server fn; user B gets 0 rows; unauthenticated call 401; works after publish preview, not just dev server |
| M-PoC close | Cleanup + evidence | Evidence pack retained (test output, RLS policy text, request/response logs with tokens redacted, build hash) in `docs/evidence/poc/`; `poc_notes` table, policies, server fn and PoC users removed; verification query confirms none remain; sign-off before M1 |
| M1 | Roles, seed (non-prod guard), gates, audit_log, adapters, **clinical automation gate** | Role/escalation tests pass at DB+SF |
| M2 | Consent, onboarding, dating | §6, §8 tests |
| M3 | Symptoms + revisions + chart | §7 tests |
| M4a | Profile, contacts, prefs, content registry, /learn, /assistant (disabled) | Only published content visible |
| M4b | Synthetic appointments, reschedule requests, care-plan display | Labels present; approval gating tests |
| M5 | Assignments, queue, simulated alerts, rule governance, audit viewer | §6 tests |

## 5. Security model
**Roles:** patient, coordinator, clinician, admin (ops: assignments, content drafts, adapters), protocol_approver, content_approver, auditor, **security_admin**.
- Only `security_admin` can grant/revoke roles, via one function; cannot self-grant; two security_admins required to grant security_admin (second approves pending grant); last security_admin cannot be removed. `admin` cannot touch `user_roles`.
- Public sign-up disabled; seeded synthetic accounts; seed refuses when `APP_ENV=production`.
- **Bootstrap (one-time, non-production only):** a migration-time bootstrap seeds exactly **two** synthetic security_admins as a recorded genesis pair (`role_grants.origin = 'bootstrap'`, both listed, audit row). The bootstrap function then permanently disables itself (`system_flags.bootstrap_complete = true`, function dropped). All later roles — protocol_approver (×2, so self-approval can be tested), content_approver (×2), auditor, admin, clinicians, coordinators — are granted **through the normal security_admin grant function**, and any security_admin grant goes through the two-person pending/approve flow. Test confirms bootstrap cannot be re-run.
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
