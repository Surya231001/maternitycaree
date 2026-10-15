# Manipal Maternity CARE Companion — Foundation Milestone Plan

Prototype only. Synthetic data only. Not clinically approved, not production-ready.

## 0. Source documents — please confirm first
The uploads are **PRD v2.0** and the **original Workflow blueprint**, not the "Revised PRD v3.0" / "Revised Workflow v1.0" named in the brief. This plan is based on what was uploaded. Conflicts found between the documents and the project's safety rules:

| # | Document says | Plan does instead |
|---|---|---|
| C1 | Priya must never mention "AI"/"bot" (PRD F4, audit #4) | Name "Priya" kept, but an AI label is always shown |
| C2 | "Available 24/7" (PRD vision, Workflow 1.2) | No 24/7 claim until staffing is approved |
| C3 | Use localStorage for toggles (audit #6) | All data stored in Lovable Cloud database |
| C4 | Emergency script says "call 911" (Workflow 5.2) | No emergency script; India numbers need approval |
| C5 | Marketing consent on by default (PRD F5) | Off by default (DPDP opt-in), awaiting legal |
| C6 | Caregiver access "without own account" (5.3) | Deferred; needs a security design |
| C7 | Claude API named (audit #5) | Lovable AI, in a later milestone |
| C8 | PRD status "Approved for development" | Not treated as clinical approval |

## 1. Scope split

**Foundation (M0–M5):** sign-in and route protection; synthetic patient + staff roles; consent records; onboarding (week/due date confirmation, care team intro, notification setup); one pregnancy dating source; dashboard; nausea/fatigue 1–3 logging with notes, history and 14-day chart; profile with editable vs "EHR-sourced (simulated)" fields; notification toggles that save; emergency contacts with call links; staff work queue with simulated alerts; audit log; integration status panel; clinical rule registry (all inactive).

**Later releases (architecture only):**
- R2 Antenatal+: AI assistant (Priya), appointments + reschedule requests, care plan with progress, weekly content (needs approved content), Hindi.
- R3 Third trimester: kick counter, contraction timer, birth plan, triage escalation (all need approved rules).
- R4 Postpartum: recovery pathways, EPDS/PHQ-9/GAD-7 (licensed tools, approved cut-offs).
- R5 Newborn & pediatric to 24 months: child profiles, milestones, immunization schedule (approved source only).
- R6 Integrations: EHR/ABDM, SMS OTP, push, booking, clinician paging — each behind an adapter, starting "Simulated".

## 2. Architecture
- Existing stack: TanStack Start, Lovable Cloud (database, auth, row-level security), server functions for all writes.
- Layers: `domain/` (pure logic: dating, rule evaluation, status transitions — unit tested), `server/` (server functions with role checks), `routes/` (UI only).
- Adapters: `integrations/{ehr,sms,notify,booking}` each with `status: "simulated" | "not_configured"`. No fake success.
- Visual direction: calm, warm healthcare look; separate patient (mobile-first) and staff (desktop dashboard) shells.

## 3. Routes
```text
/                 public landing + "Prototype – synthetic data" banner
/login            sign in (email + password for prototype; SMS OTP shown "Not configured")
/_patient/*       role = patient
  /onboarding     4-step setup (consent, dating, care team, notifications)
  /home           dashboard
  /symptoms       log + history + chart
  /profile        details, contacts, notifications, privacy/consent
/_staff/*         role = coordinator | clinician | admin
  /queue          work queue
  /patients/$id   assigned patient summary (read-only clinical data)
  /alerts/$id     alert detail + lifecycle actions
  /admin/rules    clinical rule registry (admin)
  /admin/integrations  integration status
```

## 4. Data model (first milestone)
```text
profiles(id=auth uid, display_name, created_at)
user_roles(user_id, role: patient|coordinator|clinician|admin)         -- separate table
patients(id, user_id, synthetic=true, mrn_simulated, dob, blood_type, ehr_locked_fields jsonb)
care_assignments(patient_id, staff_user_id, role, active)
pregnancies(id, patient_id, lmp_date, edd, dating_method: lmp|ultrasound|clinician, confirmed_by, status)
consents(id, patient_id, type: data_sharing|research|marketing|terms|ai_disclosure, granted, version, at)
symptom_logs(id, patient_id, pregnancy_id, logged_for date, nausea 1-3?, fatigue 1-3?, notes ≤500, created_at)
notification_prefs(patient_id, daily, weekly, appointment, emergency=true locked)
emergency_contacts(id, patient_id, name, relation, phone)  -- max 3
clinical_rules(id, key, description, source_ref, status: draft|awaiting_approval|approved|retired, approved_by, approved_at)
alerts(id, patient_id, rule_id, simulated=true, status, severity_label, assigned_to, created_at)
alert_events(id, alert_id, from_status, to_status, actor, note, at)
audit_log(id, actor, entity, entity_id, action, before jsonb, after jsonb, at)
integration_status(key, state, last_checked, notes)
```
Relationships: patient 1–n pregnancies, symptom_logs, consents, contacts; staff n–n patients via care_assignments; alert 1–n alert_events.

## 5. Auth, roles, consent, access control
- Every page except `/` and `/login` requires a session; role guard on the server, not just UI.
- Row-level security: patients read/write only their own rows; staff read only patients in active `care_assignments`; staff cannot edit symptom logs; only admins change rules/roles. Role checks via a `has_role` function.
- Consent: terms + AI disclosure + data sharing required before onboarding finishes; every change is a new row (history kept) plus audit entry.
- Patient identity: synthetic records seeded with a "SYNTHETIC" flag; no real IDs.
- Session expiry after inactivity (PRD 24h) — confirm.

## 6. Patient flows
- **Onboarding:** consent → enter LMP (or EDD) → shows calculated week for confirmation, marked "Awaiting clinician confirmation" → care team intro (synthetic) → notification toggles. Resumable.
- **Dashboard:** week & trimester from the single dating source, today's log status, recent symptoms, "Prototype" label. Weekly baby content shows "Content awaiting clinical approval".
- **Symptoms:** tap 1–3 for nausea and fatigue (instant highlight), optional note, submit enabled once one is rated, saved toast, appears in history at once; 14-day chart. One entry per day (edit allowed, audited). "When to seek help" panel shows "Awaiting approved guidance — contact your care team" with hospital number placeholder flagged.

## 7. Care-team queue and simulated alert lifecycle
Queue lists assigned patients, latest logs, and alerts, filterable by status.
```text
simulated_created -> open -> acknowledged -> in_review -> resolved
                         \-> dismissed (reason required)
```
- Alerts only created by (a) staff "Create simulated alert" button, or (b) an approved rule. The PRD's "2+ consecutive Severe days" rule is seeded as **awaiting approval and inactive**; the evaluator code exists and is tested but does not fire.
- Every transition writes `alert_events` + audit. Patient sees nothing claiming the team was notified; delivery state shows "No notification channel configured".

## 8. Dating, persistence, audit, errors, integrations
- Dating: one `domain/pregnancy-dating.ts` used everywhere (EDD = LMP + 280 days, standard Naegele; method & override rules need clinical sign-off). Stored on `pregnancies`, never hardcoded.
- Persistence: database only; no health data in browser storage.
- Audit: database triggers on consents, pregnancies, alerts, rules, care_assignments.
- States: every screen has loading, empty, error (with retry) and offline banner; failed saves keep the user's input.
- Integration status page lists EHR, ABDM, SMS OTP, push, booking, AI, paging — all "Not configured" or "Simulated".

## 9. Test plan
- Unit: dating (leap years, future LMP rejected, >44 weeks rejected), rating range 1–3, notes ≤500, contact limit 3, alert transition rules, inactive rule never fires.
- Access: patient A cannot read patient B; unassigned staff blocked; patient cannot open `/staff`; non-admin cannot approve rules — tested at the database, not just UI.
- Journeys: sign up → onboarding → log → history; staff sign in → queue → acknowledge → resolve.
- Failures: server error on save (input kept, error shown), offline, expired session redirect.

## 10. Milestones
| M | Deliverable | Done when |
|---|---|---|
| M0 | Design system, shells, landing, prototype banner | Banner on every page; head tags set |
| M1 | Cloud, auth, roles, synthetic seed, route guards | Signed-out users redirected; role tests pass |
| M2 | Consent + onboarding + dating | Week identical on every screen; consent history auditable |
| M3 | Symptom logging, history, chart | Log saves, persists on refresh, isolation tests pass |
| M4 | Profile, contacts, notification prefs | Toggles persist; emergency toggle locked with reason |
| M5 | Staff queue, simulated alerts, audit, rule registry, integration page | Full lifecycle audited; no unapproved rule fires |

## 11. Open questions / dependencies
1. Provide Revised PRD v3.0 and Workflow v1.0, or confirm v2.0 is current.
2. Clinical owner to approve rules, dating method, symptom guidance, emergency numbers.
3. Legal/DPDP review: consent wording, default toggles, retention.
4. SMS OTP provider (needed before patient pilot); prototype uses email.
5. Coverage hours for care team (blocks any "24/7" or response-time copy).
6. Hindi content source and translation review.
7. EHR/ABDM interface specs and test environment.
