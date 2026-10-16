# Foundation Plan Revision 9 — Appendix A: Database schema
Part of Revision 9. Read with `.lovable/plan.md` and `.lovable/plan-test-matrix.md`. **Status: designed only — not validated, migrated or security-tested.**

Consistency reconciliation against the main plan (R8, R9). This is a **manual review, not an automated validation**:
- Helpers are moved to the `private` schema (§3); `check_patient_access` is the only public access check.
- The AAL matrix (§3) is applied per function: each definer function states its required AAL (column added to A.11). Patient self-service accepts AAL1; staff requires AAL2; security_admin requires AAL2 plus `private.recent_totp_stepup()`.
- Service role is only for bootstrap, seed and cleanup scripts; adapter results are written via `record_adapter_check()` (admin, AAL2).
- Safety review is the separate `alert_safety_reviews` table plus `alerts.safety_review_status`. `safety_reviewed` is removed from the lifecycle states.
- `access_denials` is written by `check_patient_access`.
- Single-role-type rule: a user cannot hold both patient and staff roles.

## Appendix A. Database schema (proposed; nothing created)
**Conventions:**
- `id uuid pk default gen_random_uuid()`, `created_at`, `updated_at` (mutable tables only).
- RLS on every table. GRANTs exactly as listed; `anon` gets nothing.
- FKs `on delete restrict`.
- Patient-data tables carry `is_synthetic boolean not null` (prototype check: true) and `seed_batch_id`.
- Append-only tables: INSERT via definer functions or triggers only; no UPDATE/DELETE grant.
- Approval and status columns have no column-level UPDATE grant; only transition functions change them.
- Status columns use `text` with a per-table `CHECK (status IN (...))`, so a state that isn't listed can't be stored and approval rules can't be bypassed.

### A.1 Enum-like value sets
- **provenance:** ehr_confirmed, clinician_entered, patient_reported, caregiver_reported, device_generated, model_derived, synthetic
- **task_status:** open, in_progress, completed, not_applicable, declined, unreachable, cancelled
- **completion_source:** patient_marked, coordinator_confirmed, ehr_confirmed, not_applicable
- **pregnancy_status:** active, delivered, loss, transferred, ended_other
- **dating_method:** lmp, patient_edd, ultrasound, clinician_edd
- **dating_confirmation:** unconfirmed, clinician_confirmed, superseded
- **consent_event:** acknowledged, granted, withdrawn
- **adapter_state:** simulated, not_configured, configured_unverified, connected, degraded, failed
- **app_role:** as in §3
- **safety_review_status:** not_required, required, completed

### A.2 Identity and access
- **system_flags**(key pk, value jsonb): SELECT authenticated; written only by migrations.
- **profiles**(user_id pk→auth.users, display_name 1–100, locale default 'en', timezone default 'Asia/Kolkata'): own row S/U.
- **user_roles**(user_id, role, origin, granted_by, bootstrap_batch_id, granted_at), unique(user_id, role). A trigger rejects mixing `patient` with any staff role for the same user.
  - CHECK `(origin='bootstrap' AND granted_by IS NULL AND bootstrap_batch_id IS NOT NULL) OR (origin='grant' AND granted_by IS NOT NULL AND granted_by <> user_id AND bootstrap_batch_id IS NULL)`.
  - SELECT: own rows; security_admin and auditor see all.
- **role_grant_requests**(target_user_id, role, requested_by NOT NULL, status CHECK IN ('pending','approved','rejected'), decided_by, decided_at, decision_reason). CHECKs:
  - `status <> 'pending' OR (decided_by IS NULL AND decided_at IS NULL AND decision_reason IS NULL)`
  - `status NOT IN ('approved','rejected') OR (decided_by IS NOT NULL AND decided_at IS NOT NULL)`
  - `status <> 'rejected' OR decision_reason IS NOT NULL`
  - `requested_by <> target_user_id`
  - `decided_by IS NULL OR (decided_by <> requested_by AND decided_by <> target_user_id)`
  - Transitions: pending → approved | rejected only (trigger).
  - SELECT: security_admin only.
- **care_assignments**(patient_id, staff_user_id, assignment_role CHECK IN (coordinator, clinician), active, starts_at, ends_at CHECK > starts_at, assigned_by NOT NULL), partial unique on active rows. Patient sees own; staff see own; admin/auditor see all; writes via `assign_care_team()` (admin).
- **access_denials**(actor, actor_role, patient_id, entity_type, request_id, at): append-only; auditor and security_admin read.

### A.3 Patient, dating, consent, onboarding
- **patients**(user_id unique, synthetic_mrn unique CHECK LIKE 'SYN-%', dob CHECK < current_date, blood_type, timezone): own; assigned staff read.
- **emergency_contacts**(patient_id, name 1–100, relationship 1–50, phone_e164 CHECK E.164): trigger enforces ≤ 3. Patient CRUD own; assigned staff read; grants no access rights.
- **notification_preferences**(patient_id pk, daily, weekly, appointment; all default false).
- **delivery_capabilities**(channel pk, state default 'not_configured'): SELECT only.
- **pregnancies**(patient_id, status, status_source provenance, status_changed_at), partial unique active.
- **pregnancy_dating_events** (append-only): pregnancy_id, method, lmp_date, edd_date, scan_date, ga_at_scan_days 0–300, anchor_edd NOT NULL, entered_by, provenance, confirmation, confirmed_by, confirmed_at, supersedes_id, reason. CHECKs:
  - method-specific inputs are present
  - `confirmation <> 'clinician_confirmed' OR (confirmed_by IS NOT NULL AND confirmed_at IS NOT NULL)`
  - Patients insert unconfirmed rows only; assigned clinicians confirm via function.
- **dating_current** (view, security_invoker): returns `needs_confirmation` when no confirmed event exists.
- **consent_notices**(code, version, language, text_hash, published_at), unique(code, version, language).
- **consent_events** (append-only): patient_id, notice_id, purpose CHECK IN (terms, privacy_notice, research, marketing, data_sharing), event, actor, channel, at.
- **consent_current** (view, security_invoker).
- **consent_propagation**(consent_event_id, target, state CHECK IN (not_configured, pending, done, failed), error, at).
- **onboarding_sections**(patient_id, section_key, state CHECK IN (not_started, in_progress, completed, skipped, declined)), unique(patient_id, section_key).
- **reconciliation_items**(patient_id, kind, ref, status, owner): designed, unused until D-07.

### A.4 Symptoms
- **symptom_catalog_versions**: versioned (A.8).
- **symptom_types**(catalog_version_id, code, label, scale jsonb, schema-validated).
- **symptom_entries**(patient_id, pregnancy_id, symptom_type_id, severity_code, onset_at ≤ now(), recorded_at, recorded_tz NOT NULL, note varchar(500), entered_by, provenance, idempotency_key unique, version).
  - Trigger: severity_code must be valid for the type, and the type's catalog version must be approved.
  - Patient writes own via `upsert_symptom_entry()`; assigned staff read.
- **symptom_entry_revisions** (append-only): entry_id, version, previous values incl. note, changed_by, changed_at, reason; unique(entry_id, version). Readable by the patient and assigned clinicians only.

### A.5 Content
- **content_items**(slug unique, owner_role, risk_level CHECK IN (standard, high)).
- **content_versions**(item_id, version, language, title, body_md, source_ref NOT NULL, target_population, stage_from/to, exclusions, approved_surfaces text[], authored_by NOT NULL, submitted_at, approved_by, approved_at, rejected_by, rejected_at, rejection_reason, published_by, published_at, review_due, expires_at, retired_by, retired_at, retire_reason, status, approval_kind CHECK = 'simulated'), unique(item_id, version, language).
- Content is immutable once status leaves draft. High-risk items require `expires_at`.
- Patients see `status='published' AND (expires_at IS NULL OR expires_at > current_date)` only.
- Role duties: content_editor authors, submits and withdraws. clinical_content_approver approves or rejects (≠ author) and may retire high-risk content. content_publisher publishes approved versions, retires and rolls back.

### A.6 Care plan and tasks
- **care_plans**(patient_id, pregnancy_id, clinical_owner_id NOT NULL).
- **care_plan_versions**(care_plan_id, version, authored_by NOT NULL, submitted_at, approved_by, approved_at, rejected_by, rejected_at, rejection_reason, retired_by, retired_at, next_review_date, supersedes_version_id, status, approval_kind = 'simulated'), unique(care_plan_id, version). Approver must be an assigned clinician ≠ author.
- **care_plan_actions**(version_id, category, title, detail, due_date, task_owner_role, task_owner_id): immutable with the version.
- **care_tasks**(patient_id, child_id NULL reserved, plan_action_id, owner_queue, owner_id, due_at, priority, status, completion_source, provenance, idempotency_key unique).
- **task_events** (append-only).
- Patient reads own approved plan and own tasks, and may set `completion_source='patient_marked'` only. Assigned staff manage.

### A.7 Appointments
- **appointments**(patient_id, kind, clinician_or_service, starts_at, location_ref, booking_state, provenance CHECK = 'synthetic' in prototype, last_sync_at, created_by).
- **appointment_requests**(appointment_id, kind CHECK IN (reschedule, cancel), requested_by NOT NULL, preferred_window tstzrange, status CHECK IN (requested, under_review, rejected, failed, withdrawn) in prototype; `confirmed` added only in the pilot schema, handled_by, handled_at, reason, idempotency_key unique). CHECKs:
  - `status IN ('requested','withdrawn') OR (handled_by IS NOT NULL AND handled_at IS NOT NULL)`
  - `status NOT IN ('rejected','failed') OR reason IS NOT NULL`
- Patient: own read, insert, withdraw. Assigned coordinator handles.

### A.8 Versioned tables: statuses, transitions, constraints
Applies to content_versions (C), care_plan_versions (P), symptom_catalog_versions (S), clinical_rule_versions (R).

| Table | Allowed statuses |
|---|---|
| C | draft, submitted, rejected, withdrawn, approved, published, superseded, retired |
| P, S, R | draft, submitted, rejected, withdrawn, approved, superseded, retired (no `published`; R's `active` does not exist in the prototype schema) |

Legal transitions (trigger compares old → new against this list; anything else raises):
`draft→submitted` · `draft|submitted→withdrawn` · `submitted→approved|rejected` · C: `approved→published`, `published→superseded|retired`, `approved→retired`, `superseded→published` (rollback) · P/S/R: `approved→superseded|retired`, `superseded→approved` (rollback, R only after the pilot). `rejected`, `withdrawn` and `retired` are terminal.

NULL-safe CHECKs (`authored_by NOT NULL` on all four tables):
1. `status IN ('draft','submitted','rejected','withdrawn') ⇒ approved_by IS NULL AND approved_at IS NULL`
2. `status IN ('approved','published','superseded','retired') ⇒ approved_by IS NOT NULL AND approved_at IS NOT NULL` (retirement and supersession keep the approver)
3. `approved_by IS NULL OR approved_by <> authored_by`
4. `status = 'rejected' ⇒ rejected_by IS NOT NULL AND rejected_at IS NOT NULL AND rejection_reason IS NOT NULL AND rejected_by <> authored_by`; `status <> 'rejected' ⇒ rejected_by IS NULL`
5. `status = 'retired' ⇒ retired_by IS NOT NULL AND retired_at IS NOT NULL`
6. C only: `status IN ('published','superseded') ⇒ published_by IS NOT NULL AND published_at IS NOT NULL`; `published_by IS NULL OR published_by <> authored_by`
7. `submitted_at IS NOT NULL` for every status except draft
8. `approval_kind = 'simulated'` (prototype)

Each `A ⇒ B` is written as `NOT A OR B`; all operands are NOT NULL-tested, so no clause can evaluate to NULL. The approve, reject, publish and retire functions also verify role, AAL2 (all are staff actions) and assignment (care plans), and write an audit row.

T-APR cases: approve with NULL approver → rejected · approver = author → rejected · unapproved row carrying an approver → rejected · retire keeps approved_by/at · reject without reason → rejected · illegal transition (e.g. draft→approved, rejected→submitted) → rejected · unlisted status value → rejected · role_grant_requests pending with decided_by, approved without decided_at, decider = requester or target → each rejected.

### A.9 Rules, alerts, integrations, audit
- **clinical_rules**(key unique, title, description).
- **clinical_rule_versions**(rule_id, version, definition jsonb schema-validated NOT NULL, protocol_source NOT NULL, population, site, exclusions, units, effective_from/to, prior_version_id, rollback_version_id, patient_action jsonb, ops_response jsonb, validation_evidence_url, test_evidence_ref, next_review, A.8 approval columns), unique(rule_id, version). Content fields are immutable once submitted. No DELETE. Seed is empty.
- **alerts**(safety_review_status default 'not_required', patient_id, origin CHECK = 'manual_simulation' in prototype, rule_version_id, simulation CHECK true, operational_priority CHECK IN (routine, priority), clinical_severity default 'unassessed', state CHECK IN (§5 states), queue, assigned_to, ack_channel CHECK IN (in_app_queue, external), acknowledged_by, acknowledged_at, idempotency_key unique, created_by). CHECKs:
  - `origin <> 'rule' OR rule_version_id IS NOT NULL`
  - `state` at or past acknowledged ⇒ acknowledged_by, acknowledged_at and ack_channel are set
  - prototype: `ack_channel IS NULL OR ack_channel = 'in_app_queue'`
- **alert_events** (append-only): alert_id, from_state, to_state, actor, actor_role, reason, at.
- **alert_safety_reviews** (append-only): alert_id, reviewer, findings, actions, at. Trigger: the reviewer must be a protocol_approver and not `closed_by` or the disposition author; insertion sets `alerts.safety_review_status='completed'`. `completed` without a row is rejected (CHECK via trigger).
- **alert_delivery_attempts**(alert_id, channel, attempt_no, state CHECK IN (not_configured, queued, sent, delivered, failed), evidence_ref, at). CHECKs: `state NOT IN ('sent','delivered') OR evidence_ref IS NOT NULL`; prototype `state = 'not_configured'`.
- **alert_dispositions**(alert_id, contact_attempted, reached, outcome CHECK IN (advice, referral, appointment, emergency_routing, no_action, other), next_owner, next_due_at, note varchar(1000), recorded_by). `closed` / `handed_off` require a row.
- **integration_adapters**(key pk CHECK IN (ehr, abdm, sms_otp, push, booking, ai, paging), state, last_check_at, last_check_result, checked_by). CHECK `state <> 'connected' OR (last_check_at IS NOT NULL AND last_check_result IS NOT NULL)`.
- **data_source_registry**(data_type pk, system_of_record, contract_ref, state): prototype rows are all `synthetic`.
- **audit_log** (append-only): actor, actor_role, entity, entity_id, action, changed_fields text[], request_id, at; no values or notes. Auditor and security_admin read (AAL2).

### A.10 M-PoC
`poc_notes(id, owner_id→auth.users, body ≤ 200, seed_batch_id)`: S/I granted to authenticated; policy `owner_id = auth.uid()`. Removed at PoC close per §8.

### A.11 Function privileges
| Function | Callable by | Internal checks (required AAL) |
|---|---|---|
| private.has_role, private.is_assigned, private.current_aal | authenticated, policies only (schema not exposed; no RPC) | bound to auth.uid() |
| private.recent_totp_stepup() | definer callers only (not exposed) | **Design pending D-27.** Option 1: platform MFA record for the current session_id, but only if T-POC-07b shows a column that reliably refreshes. Option 2 (fallback): `privileged_stepups` (below) |
| public.check_patient_access(patient_id, entity_type) | authenticated | true only for self (AAL1) or assigned staff (AAL2); logs denials (no content) |
| record_adapter_check(key, state, result) | authenticated | admin, AAL2; updates integration_adapters only |
| request_safety_review, record_safety_review | authenticated | clinician/protocol_approver; reviewer ≠ closer/disposition author |
| grant_role, request_role, decide_role_request, revoke_role | authenticated | security_admin; AAL2 + step-up; A.2 separation; failed step-up audited, nothing written |
| assign_care_team | authenticated | admin (AAL2) |
| record_dating_event, confirm_dating | authenticated | patient own unconfirmed (AAL1) / assigned clinician (AAL2) |
| record_consent_event | authenticated | patient own (AAL1) |
| create_appointment_request, withdraw_appointment_request | authenticated | patient own (AAL1); handling by assigned coordinator (AAL2) |
| upsert_contact, set_notification_prefs | authenticated | patient own (AAL1) |
| upsert_symptom_entry | authenticated | patient own (AAL1); idempotency; version; writes revision |
| submit/approve/reject/publish/retire/withdraw_version (C, P, S, R) | authenticated | A.8 roles and transitions (AAL2) |
| create_simulated_alert, transition_alert, record_disposition, request_safety_review | authenticated | assigned staff; §5 table (AAL2) |
| evaluate_rules, create_rule_alert | nobody | stubs that always raise |
| bootstrap_security_admins | service role (operator script), once | registered project ID; dropped after use |

AAL enforcement: every staff-scoped policy and function includes `private.current_aal() = 'aal2'`. Patient self-service policies and functions accept AAL1. security_admin functions also require `private.recent_totp_stepup()`; JWT `iat`/`amr` values are never relied on.

**service_role column below:** the platform grants it by default, but only operator scripts (bootstrap, seed, cleanup) use it. App runtime never does.

### A.11b Grants and RLS summary
| Table group | authenticated grants | service_role | Policies (summary) |
|---|---|---|---|
| profiles, patients, contacts, prefs | S, I, U (own) | ALL | own; assigned staff S at AAL2 |
| dating events, consent events, revisions, audit, denials, alert events/reviews | S only (writes via functions) | ALL | per A.3–A.9 |
| symptom entries, appointment requests | S (writes via functions) | ALL | own; assigned staff S at AAL2 |
| content, care plans, catalogs, rules | S | ALL | patient: approved/published own only; staff at AAL2 |
| alerts, attempts, dispositions, tasks | S (writes via functions) | ALL | assigned staff at AAL2; patient none (tasks: own S) |
| user_roles, role_grant_requests, care_assignments | S | ALL | A.2 |
| system_flags, delivery_capabilities, data_source_registry | S | ALL | read-only |
| privileged_stepups (Option 2 only; append-only) | none (insert via `record_stepup` only) | ALL | security_admin reads own, AAL2 |
| integration_adapters | S | ALL | read staff AAL2; write only via `record_adapter_check` |
| privileged_action_failures (append-only: actor, action, reason, at) | none (insert via functions) | ALL | security_admin and auditor read, AAL2 |
`anon`: no grants anywhere.

All functions: `REVOKE ALL FROM PUBLIC, anon`; `SET search_path = ''`.

### A.12 Migration order
1. value-set checks
2. `private` schema, roles, bootstrap, helpers (`recent_totp_stepup` implemented only after D-27 chooses Option 1 or 2)
3. audit_log, access_denials, adapters, data_source_registry
4. profiles, patients, care_assignments
5. pregnancies, dating, consent, onboarding, reconciliation
6. symptom catalog → entries → revisions
7. content
8. care plans → actions → tasks
9. appointments → requests
10. rules → alerts → events, attempts, dispositions
11. security_invoker views
12. prototype isolation constraints

The production baseline (§3 isolation) is a separate future migration set.

### A.13 Step-up options for D-27 (open, pending Security approval)
**Why the original check is not yet trusted** (documentary analysis only, not executed):
- `auth.mfa_amr_claims` is an internal table of the auth service, not a documented API. Its columns and behaviour can change between platform versions.
- The auth service appears to keep one row per (session, method) and update it when a factor is verified again. If so, `created_at` stays at the **first** verification, and a repeat step-up inside an AAL2 session would not refresh it. The original `created_at` check would then wrongly fail fresh step-ups, and could also treat an old first verification as fresh.
- `updated_at` may refresh on repeat verification, but this is unverified and undocumented.
- A revoked session should invalidate the token and remove the session's claim rows, but this is also unverified.
- Result: freshness **cannot be established** without running T-POC-07a–e, and even a pass rests on internal behaviour.

**Option 1:** use `mfa_amr_claims.updated_at`, only if T-POC-07b–e all pass. It must be pinned to the observed platform version and re-checked by T-POC-07 on every platform upgrade. Residual risk: undocumented internals.

**Option 2 (recommended fallback): server-verified step-up record**
1. The security_admin enters a TOTP code in the step-up dialog. The server function `stepUp()` (requireSupabaseAuth, AAL2) sends it to the auth service's own MFA challenge and verify endpoints, using the caller's token. The server, not the browser, gets the verification result.
2. On success, the server calls `public.record_stepup(nonce, signature)`. The signature is an HMAC over (user_id, session_id, nonce, issued_at), made with a server-only secret (`STEPUP_SIGNING_KEY`, stored as a Cloud secret).
3. The definer function verifies the HMAC using the same key held in the database's encrypted secret store, so a direct client RPC without a valid signature fails. It checks that `session_id` matches the JWT and that the nonce is unused, then inserts `privileged_stepups(user_id, session_id, verified_at=now(), expires_at=now()+15 min, nonce unique, used_at null)`.
4. Each privileged function requires an unexpired, unused row for the caller's current session_id and marks it used. That makes a step-up single-action; whether it should cover one action or a 15-minute window is for D-27.
5. Logout and session revocation make the row unusable, because the session_id no longer matches a valid token.
6. Service role is not used. The signing key is the only new secret. Key rotation is part of D-27.
7. Failure behaviour: invalid code → auth-service error, nothing recorded. Missing, expired or used step-up → `reauth_required`, nothing written, failure audited.
8. Extra tests if chosen: T-STEP-01 direct `record_stepup` with a forged signature → rejected · T-STEP-02 replayed nonce → rejected · T-STEP-03 row used twice → second rejected · T-STEP-04 16-minute-old row → rejected · T-STEP-05 different session → rejected · T-STEP-06 after global logout → rejected.

Until Security chooses, **D-27 stays open and blocks M1**.
