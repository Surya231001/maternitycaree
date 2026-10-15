# Manipal Maternity CARE Companion — Foundation Plan (Revision 6)

## Status (unambiguous)
| Milestone | Status |
|---|---|
| M0 | **Authorized: UI-only.** Frontend code allowed. No backend, migrations, Cloud enablement, data or deployment |
| M-PoC | **Not authorized.** Needs your separate explicit approval |
| M1+ | **Blocked** by D-01 (workflow v1.0 missing), D-16 (Option A not approved), and the decisions in §6 |

Nothing in this plan is clinically approved, compliant, production-ready or fit for live patient use. Each requirement below is tracked as documented / designed / implemented / tested / approved — today every row is at most **designed**.

## 1. Document ingestion receipt
| Field | Value |
|---|---|
| File | `Manipal_Maternity_CARE_PRD_Revised_v3.pdf` |
| Title | Maternity CARE Companion Product Requirements Document |
| Version | 3.0, "revised workflow-aligned baseline"; supersedes PRD v2.0 (April 2026) |
| Pages | 18 of 18 read (cover, control, §1–§17 and references) |
| Status | "Draft for cross-functional review; not approved for clinical deployment". v2.0 "Approved for Development" label is withdrawn |
| Source of truth | "Digital Maternity and Pediatric Care Workflow – Revised baseline v1.0, dated 15 October 2026" (23 pages) |
| Requirement IDs found (105) | AUTH-01–05, ID-01–03, ONB-01–04, CONS-01–02, DASH-01–04, CARE-01–02, SYM-01–08, MON-01–04, AI-01–10, APPT-01–05, TASK-01, RES-01–02, REF-01, OPS-01–06, HAND-01–06, MAT-01–05, NEW-01–05, PED-01–05, GOV-01–05, INT-01–05, PRIV-01–05, NFR-01–12 |
| Priorities | P0 (incl. "P0 for Release 1", "P0 for result module", "Conditional P0"), P1, "P1 for Release 2" |
| Release phases | Foundation/MVP pilot; Release 1 (delivery & fourth trimester); Release 2 (early pediatrics); Optional controlled modules |
| Other content captured | §2 v2.0 reassessment (17 issues), non-goals, personas, safety-rule registry fields, care-plan completion rule, metrics & analytics rules, §15 prototype gap tests, §16 risks and 8 go-live sign-off owners, example Priya opening (pending review) |
| Unreliable parts | Page-break splits in tables were re-joined; no content judged unreadable. Reference list (§17) only partially parsed; references do not create requirements |
| **Workflow v1.0** | **Not attached.** Only the original, unversioned workflow (25 pages) is available. Workflow-stage mapping below uses the PRD's own §5 traceability table, not the workflow text → **D-01 stays open** |

## 2. What changed from Revision 5
1. PRD v3.0 traced in full; v2.0 references replaced by v3.0 IDs.
2. **Prototype ≠ Foundation pilot.** PRD Foundation exit needs staffed escalation, signed rules and proved downtime/rollback. The prototype can't meet that, so it is named "Foundation prototype (Option A)". The gap is listed in §4.
3. The v2.0 "2 severe days" rule is **removed from the seed**. SYM-08 says it is not carried forward. The rule registry starts empty.
4. Symptom model now follows SYM-01/03: symptom types and scales come from a catalog (simulated approval in the prototype), with onset time and timezone stored. **The one-entry-per-day policy is replaced by timestamped entries** (conflict X-05 needs your approval).
5. Dating follows ID-02. **Gestational week is shown only from a clinician-confirmed source.** Otherwise the screen says "Needs confirmation".
6. Care-plan model: `care_plans` → immutable `care_plan_versions` → `care_plan_actions`, plus `care_tasks` for TASK-01 / DASH-04.
7. Content model: `content_items` → immutable `content_versions` with GOV-01 fields. Editorial and clinical roles are separated. Publish, retire and rollback are separate events.
8. Alert lifecycle widened to the OPS-02 states plus structured OPS-05 disposition.
9. Approval constraints rewritten per table. They are NULL-safe, `role_grant_requests` uses `requested_by`, and retirement keeps approver identity.
10. Synthetic-data isolation no longer relies on an env var or flag. It uses a separate backend project plus pattern constraints in the production baseline (D-19).
11. Staff MFA (NFR-05) is required for privileged roles and checked in M-PoC. The accessibility target is now WCAG **2.2** AA (NFR-07).
12. Release 1, Release 2 and the controlled modules are fully traced as deferred, each with its gate.

## 3. Traceability matrix (PRD v3.0 → workflow stage → plan)
Status: COV covered by design · PART partial · MISS missing · CONF conflict · BLK blocked · DEF deliberately deferred. "Proto" shows what the prototype builds. WF stage comes from PRD §5 (workflow v1.0 not seen). Evidence: U unit, DB policy, SF server fn, B browser, I integration, SO sign-off.

### 3.1 Access and identity — WF: Onboarding/identity/consent (Foundation)
| ID | Pri | Requirement (summary) | Plan / Proto | Work | Evidence | Status |
|---|---|---|---|---|---|---|
| AUTH-01 | P0 | Auth route first; direct URL **and API** denied unauthenticated | M1 gate + RLS + SF auth | FE, BE, DB | DB, SF, B | COV |
| AUTH-02 | P0 | OTP with expiry, rate/resend limits, enumeration-resistant errors, no OTP in logs; security-approved thresholds | Email+password in proto; OTP adapter "Not configured" | Sec, Int | SO security | BLK D-04 |
| AUTH-03 | P0 | Logout invalidates server session/refresh token, clears in-memory data; re-auth on new device/expiry | M1 signOut(scope global) + cache clear + replace nav | FE, BE | SF, B | COV |
| AUTH-04a | P0 | Server-side RBAC for patient, coordinator, clinician, admin, auditor | M1 roles + RLS | DB, BE | DB, SF | COV |
| AUTH-04b | P0 | Caregiver role | `caregiver` enum reserved, no grants | — | — | DEF → R1/R2 (PRIV-04) |
| AUTH-04c | P0 | Denied access is **audited** | M1 `access_denials` log from SF layer (RLS returns 0 rows silently, so SF logs not-found-or-forbidden on by-id fetches) | BE | SF | PART: RLS-level denials can't be logged |
| AUTH-05 | P1 | Biometric/PIN re-entry | Not planned | — | — | DEF (native app) |
| ID-01 | P0 | EHR matching with approved identifiers; ambiguous → reconciliation task; no name-only merge | Synthetic MRN only; `reconciliation_items` table designed, unused | Int | — | BLK D-07 |
| ID-02 | P0 | One approved dating service from clinician-approved source; consistent on all screens; unresolved shows "needs confirmation" | M2 `dating_current_for()`; week shown only when confirmed | DB, U | U, B | COV (conventions BLK D-02) |
| ID-03 | P0 | EHR fields show source/last sync; locked; conflict → reconciliation | M4 "Simulated EHR source, no sync"; locked fields | FE, DB | B, DB | PART (no real sync) |

### 3.2 Onboarding and consent
| ID | Pri | Requirement | Plan / Proto | Evidence | Status |
|---|---|---|---|---|---|
| ONB-01a | P0 | Confirm details, team, pregnancy context, language, accessibility/contact prefs | M2 | B, SF | COV |
| ONB-01b | P0 | Urgent contact instructions | Placeholder "Awaiting approved instructions" | — | BLK D-06 |
| ONB-01c | P0 | Late presenters onboard at current stage; overdue items labelled for clinician review | M2: no self-directed catch-up copy; "for review" label on tasks | U, B | COV (design) |
| ONB-02 | P0 | Save-and-resume, completion per section, approved fields only, skip/decline | M2 `onboarding_sections` | SF, B | COV (field list BLK D-02) |
| ONB-03 | P0 | Screening tools only after approved version/translation/scoring/threshold/follow-up | Not built | — | DEF → R1 (MAT-03), BLK D-02 |
| ONB-04 | P1 | Assisted/non-app onboarding | Staff-assisted entry `source=staff_proxy` designed | — | DEF (ops D-15) |
| CONS-01 | P0 | Records notice version, time, channel, purpose, status; optional purposes unbundled, not preselected | M2 `consent_events` | DB, B | COV |
| CONS-02 | P0 | Changes propagate downstream and to caregiver access; completion/errors logged; support route | `consent_propagation` rows per downstream target; all targets "not_configured" | DB | PART (no downstream) |

### 3.3 Dashboard, care plan, tasks
| ID | Pri | Requirement | Plan / Proto | Evidence | Status |
|---|---|---|---|---|---|
| DASH-01 | P0 | Authoritative context, next action, next appointment, task states; stale shows last sync | M4b. Proto uses synthetic sources labelled "Synthetic / no sync" | B | PART |
| DASH-02 | P0 | No hard-coded week/EDD/progress/appointment/insight; tests for due-date update, uncertain dating, delivery, loss, transfer | M2/M4b; pregnancy `status` includes delivered, loss, transferred (display only) | U | COV |
| DASH-03 | P1 | Trends only from real data with documented formula/minimum data | M3 chart only (SYM-06); no "insights" | U | COV (insights DEF) |
| DASH-04 | P1 | Completion source: patient-marked / coordinator-confirmed / EHR-confirmed / N/A; dismissing a reminder ≠ completion | M4b `care_tasks.completion_source` | DB, U | COV |
| CARE-01 | P0 | Plan shows version, clinical owner, created/approved time, next review, actions, due dates, task owner, completion source; drafts labelled | M4b, simulated approval labelled | DB, B | COV (proto: simulated) |
| CARE-02 | P0 | Approved change = new version, history kept; only authorized clinicians approve cadence/monitoring/referral | M4b immutable versions | DB | COV |
| TASK-01 | P0 | Stable task ID, patient/child link, owner/queue, due, priority, status, source, audit; distinct N/A/declined/unreachable/completed/cancelled | M4b/M5 `care_tasks` | DB | COV |
| — | rule | No opaque adherence score (§7 completion rule) | No % shown in prototype | B | COV |

### 3.4 Symptoms
| ID | Pri | Requirement | Plan / Proto | Evidence | Status |
|---|---|---|---|---|---|
| SYM-01 | P0 | Approved symptom types, severity options, onset/time, context; wording clinically approved | M3 `symptom_catalog_versions` (simulated approval); nausea/fatigue 1–3 as **synthetic fixture** | DB, B | COV design / CONF X-04 |
| SYM-02 | P0 | "Saving" until server confirms; history shows timestamp+source; failure → unsaved/pending + retry; no false success | M3 | B, SF | COV |
| SYM-03 | P0 | Patient-scoped; entered_by, timestamp **with timezone**, edits/corrections; "self-reported" label | M3 revisions | DB, B | COV |
| SYM-04 | P0 | Approved high-risk rules evaluated independently of AI; instruction first | Evaluator absent in proto | — | BLK D-02, D-06; gate §5.4 |
| SYM-05 | P0 | Safety event not closed by save, chat end or notification | Alert close requires disposition (M5) | DB | COV |
| SYM-06 | P1 | Charts: recorded data only, units/scale/window labelled, minimum N, no interpretation | M3, min N = D-20 | U | COV |
| SYM-07 | P1 | Tips from approved content tags; else safe no-content + contact route | M4a content tags; no-content state | DB, B | COV (contact route BLK D-06) |
| SYM-08 | P1 | Repeated-severity alerts only via approved protocol; v2.0 rule **not carried forward** | Removed from seed | DB | COV |

### 3.5 Monitoring (controlled module)
| ID | Pri | Requirement | Plan | Status |
|---|---|---|---|---|
| MON-01–04 | Conditional P0 | Protocol-gated device readings; invalid/stale flags; versioned threshold sets; truthful schedule copy | Not built; no schema | DEF → Optional module; BLK D-02, device validation, regulatory D-21 |

### 3.6 AI (Priya)
| ID | Pri | Requirement | Plan / Proto | Status |
|---|---|---|---|---|
| AI-01 | P0 | AI identity disclosed in onboarding and chat; not a clinician; no fake human typing | M4a explainer + onboarding disclosure. **No chat exists** | PART — explainer is not an assistant |
| AI-02 | P0 | Answers grounded in approved versioned content; says so when missing | — | DEF D-16; BLK D-08, D-09 |
| AI-03 | P0 | Minimum-necessary context; no mental-health data without review | — | DEF; BLK D-03, D-09 |
| AI-04 | P0 | Deterministic rules override generative output | — | DEF; BLK D-02 |
| AI-05 | P0 | No diagnosis, dosing, cadence change; creates clinician task | — | DEF |
| AI-06 | P0 | Never claims "team notified" or "clinician reviewed" without evidence | Enforced app-wide in copy (OPS-04) | COV (copy rule) |
| AI-07 | P0 | Safe fallback with approved contact routes on failure | — | DEF; BLK D-06 |
| AI-08 | P0 | Safety evaluation suite + clinical sign-off | — | DEF; BLK D-09 |
| AI-09 | P1 | History review/clear per retention | — | DEF; D-03 |
| AI-10 | P1 | Adaptive depth; action-first safety copy | — | DEF |
**Conflict X-01:** PRD Foundation includes "transparent AI education/navigation", but Option A gives an explainer only. Needs your decision (D-16).

### 3.7 Appointments, results, referrals, queue
| ID | Pri | Requirement | Plan / Proto | Status |
|---|---|---|---|---|
| APPT-01 | P0 | Lists with type, clinician, date/time, location, **booking state, authoritative source**; stale labelled | M4b synthetic, source "Synthetic — not a booking" | PART |
| APPT-02 | P0 | Approved prep material, verified contact, validated location; no lock-screen previews | Prep from published content only; contact/location BLK D-06/D-07 | PART |
| APPT-03 | P0 | Reschedule/cancel = request; pending/confirmed/rejected/failed distinct; unchanged until scheduler confirms | M4b request states; "confirmed" **unreachable** in proto (no scheduler) | PART |
| APPT-04 | P0 | Configurable reminders; failures logged; alternative route | — | BLK D-05 |
| APPT-05 | P1 | Opt-in minimal calendar export | — | DEF |
| RES-01/02 | P0 (result module) | Results from authorized systems; named owner; integration ≠ closure | No schema | DEF → result module; BLK D-07 |
| REF-01 | P1 | Referral states, owner, attempts, closure | — | DEF → R1 |
| OPS-01 | P0 | Filters: priority, site, stage, owner, due, status; sensitive-field permissions | M5 | COV |
| OPS-02 | P0 | Explicit states: detected, classified, presented, routed, delivery-confirmed/failed, acknowledged, disposition recorded, closed/handed off, safety-reviewed; each audited | M5 §5.5 | COV (delivery states never reach "confirmed" in proto) |
| OPS-03 | P0 | Retry/backup path; overdue/failed visible; priority never auto-lowered | Overdue indicator only; retry/backup DEF | PART; BLK D-05, D-15 |
| OPS-04 | P0 | Patient told actual contact option and service hours; sent/delivered/acknowledged/resolved distinct | Distinct states; hours copy BLK D-15 | PART |
| OPS-05 | P0 | Structured disposition: contact attempted, reached, outcome type, next owner, next due | M5 `alert_dispositions` | COV |
| OPS-06 | P1 | Workload/alert-fatigue dashboards | — | DEF |

### 3.8 Release 1 / Release 2 (all deferred)
| ID | Pri | Gate before build | Status |
|---|---|---|---|
| HAND-01–05 | P0 for R1 | Mother–child identity rules, pending-result ownership, discharge process, receiving-team acceptance (D-07, D-22) | DEF → R1 |
| HAND-06 | P1 | Loss/stillbirth/preterm/NICU/transfer/multiples pathways (D-02 neonatal) | DEF → R1. Foundation stores pregnancy `status` so incompatible routine content can be suppressed |
| MAT-01–05 | P0/P1 R1 | Postnatal plan, warning-sign rules, mental-health tool + staffing, lactation pathway | DEF → R1 |
| NEW-01–05 | P0/P1 R1 | Signed neonatal rule set, high-risk pathway, source-tracked screening/immunization | DEF → R1 |
| PED-01–05 | P1 R2 | Approved Indian/site schedule (UIP vs IAP), growth provenance, non-diagnostic milestones, child-specific caregiver access | DEF → R2 |

### 3.9 Governance, data, privacy
| ID | Pri | Requirement | Plan / Proto | Status |
|---|---|---|---|---|
| GOV-01 | P0 | Content owner, source, version, language, population, exclusions, approval time, review/expiry; expired high-risk not served | M4a `content_versions`; serving query excludes expired | COV (proto: simulated approvals) |
| GOV-02 | P0 | Rule changes: clinical approval, engineering verification, regression, staged release, rollback; active version on alert | M5 registry fields; activation unreachable in proto | COV design |
| GOV-03 | P0 | No threshold from model/web/copy; missing/malformed blocks activation | Schema validation + no activation path | COV |
| GOV-04 | P1 | Clinical translation review | `content_versions.language` + translation review fields | DEF D-12 |
| GOV-05 | P1 | Personalization from approved content/plan/permitted fields only | Stage-based content filter only | PART |
| INT-01 | P0 | One system of record per data type with mapping contract | `data_source_registry` (designed) all "synthetic" | PART; BLK D-07 |
| INT-02 | P0 | Timeout/retry/idempotency/duplicate/reconciliation; failed write never shows success | Idempotency keys on symptom, request, alert writes; integrations BLK | PART |
| INT-03 | P0 | Provenance labels: EHR-confirmed, clinician-entered, patient/caregiver-reported, device, model-derived | `provenance` enum on clinical tables | COV |
| INT-04 | P0 | Last sync, stale marking, offline actions pending | No offline queue in proto: shows "Not saved — offline" | PART |
| INT-05 | P1 | Interop standards where agreed | — | DEF D-07 |
| PRIV-01 | P0 | Privacy/legal assessment (DPDP Act/Rules etc.) | Not an engineering deliverable | BLK D-03 |
| PRIV-02 | P0 | Research/marketing separate, not preselected | M2 | COV |
| PRIV-03 | P0 | No sensitive data in localStorage, URLs, push previews, analytics; caches cleared | Ids only in URLs; no analytics; query cache cleared on logout. **Auth session token in localStorage is managed by the auth client — no health data** | COV (note X-07) |
| PRIV-04 | P0 | Caregiver access explicit per category, expiring, audited; emergency contact ≠ access | Emergency contacts have no access rights (DB) | PART (caregiver DEF) |
| PRIV-05 | P1 | Secure scoped export | — | DEF |

### 3.10 Non-functional
| ID | Requirement | Plan | Status |
|---|---|---|---|
| NFR-01 | Availability per component; emergency info under failure | Health status per adapter; emergency copy BLK D-06 | PART |
| NFR-02 | 2.5 s p95 on reference device (to ratify) | M0/M3 Lighthouse on Moto G-class emulation; ratify D-23 | PART |
| NFR-03 | AI latency | — | DEF |
| NFR-04 | Retries, idempotency, DLQ, RTO/RPO | Idempotency only; RTO/RPO D-24 | PART |
| NFR-05 | Encryption, secrets, least privilege, **MFA for privileged users**, dep scanning, pentest, backup test | Platform encryption; staff AAL2 required in RLS; security scan per milestone; pentest/backup BLK | PART |
| NFR-06 | Minimize vendor context, retention | No vendor data flow in proto | COV (proto) |
| NFR-07 | **WCAG 2.2 AA**, AT testing | M0 §4.1 | COV design |
| NFR-08 | English/Hindi candidates; locale per user | `profiles.locale`; English only | PART D-12 |
| NFR-09 | Tested platform matrix | Proto matrix: latest Chrome, Safari iOS, Firefox, Android Chrome | PART |
| NFR-10 | Observability without sensitive payloads; trace IDs; role-scoped audit | `request_id` on audit; no payloads | COV |
| NFR-11 | Restore, reconciliation, runbook, kill-switch tested | Kill-switch = automation absent; rest BLK | BLK D-24 |
| NFR-12 | Clinical SLAs from governance | No SLA copy | BLK D-15 |

### 3.11 Metrics (§14), prototype gaps (§15), regressions
- Metrics: no targets are set. The analytics event dictionary is DEF until a baseline exists (D-25). The prototype sends no product analytics.
- §15 gap tests: all included in §8. §15 regressions (back button, deep links, token expiry, duplicate taps, no false delivery claims, rule rollback retains version) are included where in scope. Twins and child-record confusion are DEF → R1.

## 4. Two views of scope
**A. Full product (PRD v3.0):** all 105 IDs above across Foundation, R1, R2 and the optional modules.

**B. Authorized prototype (Option A, D-16 still open):**
| PRD Foundation item | Prototype delivers | Gap to the PRD Foundation pilot |
|---|---|---|
| Auth, identity match | Email+password, synthetic MRN | OTP, EHR match (D-04, D-07) |
| Consent | Full event model | Downstream propagation, legal text (D-03) |
| Profile, dating | Full model; week shown only when confirmed | Approved conventions (D-02) |
| Clinician-approved plan display | Versioned plan, **simulated** approval | Real clinical approval |
| Approved content | Registry, **simulated** approval | Real content (D-08) |
| Symptom logging | Full persistence/revisions; synthetic catalog | Approved catalog (D-02) |
| Appointments | Synthetic list/detail + requests | Scheduler integration, reminders (D-05, D-07) |
| Transparent AI | Disclosure + explainer only | AI-02–08 (D-09) |
| Safety rules | Registry, no rules, no activation | Signed rules (D-02, D-06) |
| Work queue | Simulated alerts, full lifecycle | Delivery, retry, staffing (D-05, D-15) |
| Audit, basic reporting | Audit log; reporting DEF | Reporting (D-25) |
PRD Foundation entry/exit gates ("rules signed off; escalation staffed; downtime and rollback proved") **cannot be met by the prototype**. They stay as pilot gates.

## 5. Architecture and security (changes only; Revision 5 otherwise retained)
### 5.1 Stack and URL map
Unchanged: TanStack Start / Router file-based on Cloudflare Workers, Lovable Cloud from M-PoC, Vitest, Playwright. Patient URLs: `/onboarding /home /symptoms /profile /care-plan /appointments /learn /assistant`. Staff URLs: `/staff/*` (adds `/staff/tasks`, `/staff/content`). The pathless `_authenticated` layout is managed by the platform.

### 5.2 Roles
patient · coordinator · clinician · admin (operations) · content_editor · clinical_content_approver · content_publisher · protocol_approver · auditor · security_admin · caregiver (reserved, no grants).
- Product/engineering accounts never hold approver roles (PRD §8 "cannot self-approve").
- Privileged roles (all except patient) require MFA (AAL2). RLS helpers return false unless `auth.jwt()->>'aal' = 'aal2'`. M-PoC verifies the platform supports this (D-11).

### 5.3 Synthetic-data isolation (D-19)
1. **Physical:** the prototype runs on its own backend project, and that project is never promoted. Any future pilot or production backend is a new project with a newly authored schema baseline.
2. **Schema, in the production baseline:** immutable check constraints reject `synthetic_mrn LIKE 'SYN-%'`, emails ending `@synthetic.invalid`, and `is_synthetic = true`. These are constraints in migration code, not flags.
3. **Prototype schema:** the reverse. It requires `is_synthetic = true` and the `SYN-` pattern, so real-looking records can't be inserted here either.
4. **Process:** no export or import path exists between the projects. Seed/cleanup scripts are tied to the prototype project ID and refuse to run elsewhere.

### 5.4 Clinical automation
Retained from Revision 5: there is no enable path in the prototype, evaluator stubs always raise, and the `active` state is unreachable. Additions: the rule registry ships **empty**, and no repeated-severity rule is seeded (SYM-08).

### 5.5 Alert lifecycle (OPS-02)
```text
detected -> classified -> presented -> routed -> delivery_confirmed | delivery_failed
  -> acknowledged -> disposition_recorded -> closed | handed_off -> safety_reviewed (optional)
```
- Prototype: alerts are only `origin = manual_simulation`. Staff enter detected/classified/presented. `routed` records the target queue. Delivery stays `delivery_not_configured` (a terminal technical state), so `delivery_confirmed` is unreachable. Acknowledgement is an **in-app named event**. Disposition uses OPS-05 structured fields. Closure requires a disposition.
- Actors: coordinator (classify for operational priority only, route, acknowledge, disposition non-clinical), clinician (clinical classification, disposition, close), protocol_approver/quality (safety_reviewed). Every transition goes through `transition_alert()`, which writes `alert_events`.
- Priority can't be lowered by notification-open or by the patient's risk profile (OPS-03). A trigger blocks any decrease unless done by a clinician with a reason.

## 6. Gap, conflict, assumption and decision register
### 6.1 Conflicts
| ID | Conflict | Sources | Proposed resolution | Approval |
|---|---|---|---|---|
| X-01 | Foundation needs transparent AI education/navigation; Option A has an explainer only | PRD §5, AI-01–08 vs Rev 5 §1 | Keep the explainer; formally defer AI-02–08 | **You (D-16)** + Clinical (D-09) |
| X-02 | Foundation needs approved content and an approved plan; the prototype can only simulate approval | GOV-01, CARE-01 | Simulated-approval labels; real approval at pilot | You (D-16) |
| X-03 | Foundation needs appointments from an authoritative scheduler | APPT-01–04 | Synthetic source labelled; confirm state unreachable | You (D-16) |
| X-04 | v2.0 nausea/fatigue 1–3 scale is not clinically approved (SYM-01) | SYM-01 vs Rev 5 §7 | Keep as a synthetic catalog fixture with simulated approval | You + Clinical (D-02) |
| X-05 | Rev 5 one-entry-per-day vs SYM-01 onset/time + SYM-03 timestamp/timezone | SYM-01/03 | **Multiple timestamped entries**, each correctable with revisions; daily summary in the chart | **You (replaces D-13)** |
| X-06 | Rev 5 showed an unconfirmed calculated week; ID-02 says "needs confirmation" | ID-02 | Store the patient's date; show "Needs confirmation", no week, until a clinician confirms | You (D-14b) |
| X-07 | PRIV-03 forbids sensitive data in localStorage; the auth client keeps a session token there | PRIV-03, platform | Token only, no health data. Security review of session storage | Security (D-11) |
| X-08 | AUTH-04 denial auditing vs RLS silently returning 0 rows | AUTH-04 | Log at the server-function layer for by-id access; accept the gap for list queries | Security |
| X-09 | Workflow v1.0 referenced but not available | PRD control table | D-01 open | You |

### 6.2 Decision register (owner type · status · blocks · evidence)
| ID | Decision | Authority | Status | Blocks |
|---|---|---|---|---|
| D-01 | Attach Workflow Revised v1.0 (PRD v3.0 received 15 Oct 2026) | You | **Open — partial** | M1+ |
| D-16 | Approve Option A + X-01–X-04 deferrals | You (written) | **Open** | M1+ |
| D-13/X-05 | Multiple timestamped symptom entries | You + Clinical | Proposed | M3 |
| D-14 | Timezone: per-user setting, default Asia/Kolkata; entries store an IANA tz | You | Proposed | M2 |
| D-14b | Hide week until clinician confirmation (X-06) | You + Obstetrics | Proposed | M2 |
| D-02 | Clinical: dating conventions, symptom catalog, severities, thresholds, onboarding fields, plan approval roles | Obstetrics/MFM/nursing triage | Open | Pilot; proto uses simulated |
| D-03 | Privacy/legal assessment (PRIV-01), notices, retention, DSR, export | Privacy/legal | Open | Pilot |
| D-04 | OTP provider + security thresholds | IT + Security | Open | AUTH-02 |
| D-05 | Delivery channels, retries, backup | IT + Clinical ops | Open | APPT-04, OPS-03 |
| D-06 | Local emergency/urgent contacts + instructions | Obstetrics + Clinical ops | Open | ONB-01b, SYM-04/07, AI-07 |
| D-07 | EHR/MPI/scheduler/LIS/RIS contracts | IT/integration | Open | ID-01/03, APPT, RES, INT |
| D-08 | Content authoring/approval process + first items | Clinical governance | Open | GOV-01 real |
| D-09 | AI provider, scope, evaluation, sign-off | Product + Clinical safety + Privacy | Open | AI-02–08 |
| D-10 | Caregiver access model | Privacy/security | Open | PRIV-04, PED-05 |
| D-11 | Session controls, MFA (AAL2), token storage review | Security | To verify in M-PoC | M1 |
| D-12 | Localization (Hindi) + clinical translation | Content + Clinical | Open | GOV-04 |
| D-15 | Service hours, staffing, acknowledgement targets | Clinical operations | Open | OPS-03/04, NFR-12 |
| D-17 | Two-person security_admin; genesis pair | You + Security | Proposed | M1 |
| D-18 | Live automation release criteria | All go-live owners | Open (not needed for proto) | Live rules |
| D-19 | Synthetic isolation approach §5.3 | Security + IT | Proposed | M-PoC |
| D-20 | Minimum entries for chart (SYM-06) | Product + Clinical | Proposed: 3 | M3 |
| D-21 | Medical-device / CDS classification | Regulatory | Open | Pilot |
| D-22 | Mother–child identity rules | IT + Neonatology | Open | R1 |
| D-23 | Performance reference device/network | Product + Eng | Proposed | M3 |
| D-24 | RTO/RPO, restore test, runbook | IT/security | Open | Pilot |
| D-25 | Metrics dictionary + baseline | Product/analytics | Open | Reporting |

### 6.3 Assumptions awaiting your approval
1. Option A is the prototype boundary (D-16).
2. X-05 multiple entries, X-06 week hidden until confirmed.
3. Role set §5.2, including MFA for all staff.
4. Synthetic isolation §5.3.
5. Empty rule registry; no seeded rule.
6. Prototype analytics: none.

## 7. Milestones (entry → exit)
| M | Entry | Scope | Exit evidence |
|---|---|---|---|
| M0 | Authorized | Design system, landing, /login shell (non-functional, labelled), banner, a11y | §4.1 criteria; screenshots + axe JSON in `docs/evidence/m0/` |
| M-PoC | Your approval; D-19 agreed | Cloud enabled; `poc_notes`; 2 users; one auth server fn; Workers build; **AAL2 check**; logout invalidation | A reads own row; B gets 0; anon 401; AAL1 staff denied; refresh token rejected after logout; then cleanup + evidence (App. A.9) |
| M1 | D-01, D-16 closed; PoC signed | Roles, bootstrap, audit, access-denial log, adapters, provenance, isolation constraints | §8 security tests pass |
| M2 | M1 | Consent, onboarding sections, dating | ID-02, CONS-01, ONB tests |
| M3 | M2; X-05 decided | Symptom catalog (synthetic), entries, revisions, chart | SYM tests |
| M4a | M3 | Profile, contacts, prefs, content registry, /learn, /assistant explainer | GOV, AI-01 tests |
| M4b | M4a | Care plans/versions/actions, tasks, synthetic appointments + requests, dashboard | CARE, TASK, APPT, DASH tests |
| M5 | M4b | Assignments, queue, simulated alerts (OPS-02), dispositions, rule registry, audit viewer | OPS, GOV-02/03 tests |

### 4.1 M0 acceptance (updated to WCAG 2.2 AA)
Retained from Revision 5 §4a, plus: touch targets ≥ 24×24 CSS px (2.5.8); focused element never fully hidden by sticky header or banner (2.4.11); no drag-only actions (2.5.7); help/contact link in a consistent place on every page (3.2.6); login shell has no cognitive-test-only auth (3.3.8); all icon-only buttons have accessible names.

## 8. Acceptance-test matrix
Format: ID · requirement · precondition → action → expected · layer · evidence. All run with **distinct authenticated identities** where access is involved.

### 8.1 Access, session, roles
| T | Req | Pre → action → expected | Layer |
|---|---|---|---|
| T01 | AUTH-01 | signed out → GET each patient/staff URL → redirect to /login | B |
| T02 | AUTH-01 | no bearer → call every server fn → 401, no data | SF |
| T03 | AUTH-01 | anon key → SELECT every table/view → 0 rows / denied | DB |
| T04 | AUTH-03 | logged in → logout → old refresh token rejected; back button shows /login; query cache empty | SF, B |
| T05 | AUTH-04a | patient B → read A's symptoms, plan, consent, dating views → 0 rows | DB |
| T06 | AUTH-04a | coordinator unassigned → read patient → 0 rows; by-id SF → 404 + access_denials row | DB, SF |
| T07 | AUTH-04a | assignment revoked → next request → denied | DB, SF |
| T08 | NFR-05 | staff with AAL1 session → staff query → 0 rows | DB |
| T09 | Roles | patient/admin → insert user_roles → denied; security_admin self-grant → denied; one security_admin grants security_admin → pending | DB, SF |
| T10 | Roles | product/eng account → granted approver role → denied by policy list (D-17) | SF |
| T11 | Helpers | patient → call any helper/privileged fn directly via RPC → no arbitrary-user signature; privileged fns raise not_authorized | DB |
| T12 | Isolation | prototype DB → insert non-SYN MRN / non-synthetic row → rejected | DB |
| T13 | Isolation | production baseline schema (applied to scratch DB) → insert SYN- MRN / synthetic.invalid / is_synthetic=true → rejected | DB |
| T14 | Isolation | seed/cleanup script with wrong project ID → refuses | I |

### 8.2 Identity, dating, consent, onboarding
| T | Req | Pre → action → expected | Layer |
|---|---|---|---|
| T20 | ID-02 | patient LMP only, unconfirmed → view home/profile/learn → "Needs confirmation" everywhere, no week | U, B |
| T21 | ID-02 | clinician confirms ultrasound 8w0d on 2026-03-01 → EDD 2026-10-11; same week on all screens | U, B |
| T22 | ID-02 | confirmed, then patient enters new LMP → current unchanged; discrepancy task for staff | SF, DB |
| T23 | ID-02 | clinician re-dates → new confirmed current; prior superseded and readable | DB |
| T24 | DASH-02 | pregnancy status delivered / loss / transferred → routine pregnancy content and week hidden | U |
| T25 | ID-03 | profile → locked fields show "Simulated EHR source · no sync"; patient update → rejected | B, DB |
| T26 | CONS-01 | onboarding → marketing/research unticked by default; grant → withdraw → re-grant → 3 events; current = granted; versions recorded | B, DB |
| T27 | CONS-02 | consent change → propagation rows created with state not_configured; UI shows support route | DB, B |
| T28 | ONB-02 | complete 2 of 4 sections, log out, log in → resumes at section 3; skip allowed where flagged | B |
| T29 | ONB-01c | late-stage synthetic patient → no "catch up" self-directed copy; overdue items labelled "for clinician review" | B |

### 8.3 Symptoms
| T | Req | Pre → action → expected | Layer |
|---|---|---|---|
| T30 | SYM-01 | catalog version simulated → UI shows "Simulated approval — not clinically reviewed" | B |
| T31 | SYM-02 | slow network → submit → "Saving…" until server 200; then appears with time + "Self-reported" | B |
| T32 | SYM-02 | server 500 / offline → submit → "Not saved", input kept, retry succeeds once | B |
| T33 | INT-02 | same idempotency key twice / double tap → one row | SF, DB |
| T34 | SYM-03 | edit entry → revision row with previous values, editor, reason; history shows "Corrected" | DB, B |
| T35 | SYM-03 | stale version edit → conflict, no overwrite | SF |
| T36 | SYM-01 | severity outside catalog, note > 500, future onset → rejected UI/SF/DB | U, SF, DB |
| T37 | SYM-06 | fewer than D-20 entries → truthful empty chart; missing days = gaps | U |
| T38 | SYM-08 | inspect rule registry → empty; evaluator RPC → raises | DB |

### 8.4 Content, plan, tasks, appointments
| T | Req | Pre → action → expected | Layer |
|---|---|---|---|
| T40 | GOV-01 | draft/submitted/expired/retired version → patient query → 0 rows | DB |
| T41 | GOV-01 | publish → patient sees newest published; rollback → prior approved republished; both events audited | DB |
| T42 | Approval | approve with approved_by NULL / = author → rejected; edit submitted version body → rejected | DB |
| T43 | Approval | retire previously approved version → approved_by/at preserved | DB |
| T44 | Approval | reject submitted → status rejected, approver null, rejection reason required | DB |
| T45 | Approval | set approval_kind='clinical' in prototype → rejected | DB |
| T46 | CARE-01 | plan view → version, owner, created/approved times, review date, actions, task owner, completion source shown; simulated label | B |
| T47 | CARE-02 | approve new version → prior superseded, still viewable; version immutable after submit | DB |
| T48 | DASH-04 | patient marks task done → completion_source=patient_marked, clinical status unchanged; dismiss reminder → no change | DB |
| T49 | TASK-01 | each of N/A, declined, unreachable, completed, cancelled is a distinct status | DB |
| T50 | APPT-01 | list → every item shows "Synthetic — not a booking" + source | B |
| T51 | APPT-03 | reschedule → "Requested"; coordinator marks → never "Confirmed" (no scheduler); appointment row unchanged | SF, DB, B |
| T52 | AI-01 | onboarding + /assistant → AI disclosure visible; no model network request; copy never offers to answer questions | B |

### 8.5 Queue and alerts
| T | Req | Pre → action → expected | Layer |
|---|---|---|---|
| T60 | OPS-02 | each forbidden transition (e.g. detected→closed, routed→acknowledged without delivery state) → rejected | DB |
| T61 | OPS-02 | delivery state → only not_configured reachable; "delivery_confirmed" rejected without evidence | DB |
| T62 | OPS-05 | close without structured disposition → rejected | DB |
| T63 | OPS-03 | lower priority as coordinator → rejected; clinician with reason → allowed + audited | DB |
| T64 | OPS-04 / AI-06 | scan patient-facing strings → no "notified", "reviewed", "resolved" claims | U |
| T65 | OPS-01 | filters by priority/site/stage/owner/due/status → correct rows, only assigned patients | DB, B |
| T66 | GOV-02 | alert row → rule_version_id null for manual simulation; constraint requires it for origin=rule | DB |

### 8.6 Audit and NFR
| T | Req | Pre → action → expected | Layer |
|---|---|---|---|
| T70 | Audit | any role → UPDATE/DELETE audit_log, alert_events, consent_events, dating events, revisions → denied | DB |
| T71 | NFR-10 | audit rows → no note text or clinical values | U |
| T72 | NFR-07 | axe on all pages 320/375/1280 px → 0 serious/critical; manual AT pass logged | B |
| T73 | NFR-02 | Lighthouse mobile on reference profile → record p95 vs 2.5 s (report, not a gate until D-23) | B |
| T74 | PRIV-03 | inspect localStorage, URLs, console → no health data | B |

## 9. Deferred requirements and release gates
| Group | IDs | Target | Gate (must be evidenced first) |
|---|---|---|---|
| OTP | AUTH-02 | Pilot | D-04 |
| EHR identity/sync | ID-01, ID-03 full, INT-01/02/04/05 | Pilot | D-07 contracts, reconciliation tested |
| AI assistant | AI-02–10, NFR-03 | Pilot | D-09, D-08, AI-08 sign-off |
| Safety rules | SYM-04, SYM-08, GOV-02 activation | Pilot | D-02, D-06, D-15, D-18 |
| Appointment integration | APPT-03 confirm, APPT-04, APPT-05 | Pilot | D-05, D-07 |
| Results/referrals | RES-01/02, REF-01 | Result module / R1 | D-07, owners named |
| Screening | ONB-03, MAT-03 | R1 | Validated tool, staffing |
| Delivery/postpartum/newborn | HAND, MAT, NEW | R1 | D-22, neonatal rule set |
| Pediatrics | PED-01–05 | R2 | Approved schedule, D-10 |
| Monitoring | MON-01–04 | Optional module | Device validation, D-21 |
| Ops dashboards, export, biometrics | OPS-06, PRIV-05, AUTH-05 | Later | D-03, D-25 |

## 10. Sign-off checklist (authority type)
- [ ] Product owner: D-01, D-16, X-05, X-06, D-14, D-20, D-23
- [ ] Obstetrics/MFM/nursing triage: D-02, D-06, D-14b, symptom catalog
- [ ] Pediatrics/neonatology: R1/R2 gates, D-22
- [ ] Perinatal mental health: ONB-03, MAT-03
- [ ] Clinical operations: D-15, D-05 response pathway
- [ ] IT/integration: D-07, D-24, D-19
- [ ] Privacy/security/legal: D-03, D-10, D-11, D-17, X-07, X-08
- [ ] Regulatory/clinical safety: D-21, D-18
- [ ] Clinical governance: D-08, rule approval process

## 11. Readiness verdict
| Milestone | Verdict |
|---|---|
| M0 | **Ready** within its UI-only authorization. M0 work is unaffected by the v3.0 changes, apart from the WCAG 2.2 additions |
| M-PoC | **Ready to request approval**, subject to agreeing D-19. Not started |
| M1+ | **Not ready.** Blocked by D-01 (workflow v1.0), D-16 (your Option A approval), and X-05/X-06 decisions. Clinical, legal, ops and security items stay open for the pilot |

---

## Appendix A. Database schema (proposed; nothing created)
Conventions are retained from Revision 5: uuid PKs, timestamps, RLS on every table, explicit GRANTs, no `anon` grants, `is_synthetic` + `seed_batch_id` on patient data, append-only tables have no UPDATE/DELETE grants, and all state changes go through `SECURITY DEFINER` functions with `search_path=''` that re-check `auth.uid()`, role, AAL2 and assignment.

### A.1 Enums (changes)
`app_role` per §5.2 · `provenance`: ehr_confirmed, clinician_entered, patient_reported, caregiver_reported, device_generated, model_derived, synthetic · `version_status`: draft, submitted, rejected, withdrawn, approved, published, superseded, retired · `alert_state`: §5.5 states + delivery_not_configured · `task_status`: open, in_progress, completed, not_applicable, declined, unreachable, cancelled · `completion_source`: patient_marked, coordinator_confirmed, ehr_confirmed, not_applicable · `request_status`: requested, under_review, confirmed, rejected, failed, withdrawn · `pregnancy_status`: active, delivered, loss, transferred, ended_other.

### A.2 Identity and access
- `user_roles(user_id, role, origin bootstrap|grant, granted_by, bootstrap_batch_id, granted_at)`. Check: `(origin='bootstrap' AND granted_by IS NULL AND bootstrap_batch_id IS NOT NULL) OR (origin='grant' AND granted_by IS NOT NULL AND granted_by <> user_id)`.
- `role_grant_requests(target_user_id, role, requested_by NOT NULL, decided_by NULL, decided_at NULL, status pending|approved|rejected, reason)`. Checks: `status='pending' = (decided_by IS NULL AND decided_at IS NULL)`; `decided_by IS NULL OR decided_by <> requested_by`; `decided_by IS NULL OR decided_by <> target_user_id`.
- `care_assignments`: as Revision 5.
- `access_denials(actor, entity, entity_id, at, request_id)`: append-only; read by auditor and security_admin.
- Bootstrap genesis pair: as Revision 5 (controlled, `.invalid` identities, self-dropping function).

### A.3 Patient, dating, consent, onboarding
- `patients`: as Revision 5, plus `locale`, `timezone` (IANA). Prototype check: `is_synthetic AND synthetic_mrn LIKE 'SYN-%'`.
- `pregnancies(patient_id, status pregnancy_status, status_source provenance, status_changed_at)`.
- `pregnancy_dating_events`: as Revision 5, plus `provenance`. `dating_current_for()` returns `needs_confirmation=true` and a null GA when no clinician-confirmed event exists (X-06).
- `consent_notices`, `consent_events`: as Revision 5. Add `consent_propagation(consent_event_id, target, state not_configured|pending|done|failed, error, at)`.
- `onboarding_sections(patient_id, section_key, state not_started|in_progress|completed|skipped|declined, updated_at)` with unique `(patient_id, section_key)`.
- `reconciliation_items(patient_id, kind, detail_ref, status, owner)`: designed and unused until D-07.
- Views `dating_current` and `consent_current` use `security_invoker = true`.

### A.4 Symptoms (X-05)
- `symptom_catalog_versions(version, status version_status, authored_by, approved_by, approved_at, approval_kind)` → `symptom_types(catalog_version_id, code, label, scale jsonb)` (validated schema).
- `symptom_entries(patient_id, pregnancy_id, symptom_type_id, severity_code, onset_at timestamptz, recorded_at, recorded_tz text NOT NULL, note varchar(500), entered_by, provenance, idempotency_key UNIQUE, version)`. Checks: `severity_code` must be valid for the type (trigger), and `onset_at <= now()`. No per-day unique.
- `symptom_entry_revisions`: append-only, as Revision 5 (stores previous values incl. note; patient and assigned clinician only).

### A.5 Content (GOV-01)
- `content_items(slug UNIQUE, owner_role, risk_level standard|high)`.
- `content_versions(item_id, version, language, title, body_md, source_ref NOT NULL, target_population, stage_from/to, exclusions, approved_surfaces text[], authored_by NOT NULL, submitted_at, approved_by, approved_at, rejected_by, rejection_reason, published_by, published_at, review_due date, expires_at date, retired_by, retired_at, retire_reason, status, approval_kind)`. Unique `(item_id, version, language)`. Body and metadata are immutable once status ≠ draft (trigger).
- Roles: content_editor authors/submits/withdraws. clinical_content_approver approves or rejects, and must not be the author. content_publisher publishes only approved versions and retires/rolls back. clinical_content_approver may also retire high-risk content immediately.
- Rollback = publish a prior approved version. That sets the current published version to `superseded`; history is kept.
- Serving rule: `status='published' AND (expires_at IS NULL OR expires_at > today)`; `risk_level='high'` must have `expires_at`.

### A.6 Care plan (CARE-01/02) and tasks
- `care_plans(patient_id, pregnancy_id, clinical_owner_id NOT NULL)`.
- `care_plan_versions(care_plan_id, version, status, authored_by NOT NULL, created_at, submitted_at, approved_by, approved_at, next_review_date, supersedes_version_id, approval_kind)`. Unique `(care_plan_id, version)`. Immutable after submit. Approving version n sets the previous published version to `superseded`. Approver must be a clinician ≠ author, assigned to the patient.
- `care_plan_actions(version_id, category, title, detail, due_date, task_owner_role, task_owner_id NULL)`: immutable with the version.
- `care_tasks(patient_id, child_id NULL reserved, plan_action_id NULL, owner_queue, owner_id, due_at, priority, status task_status, completion_source, source provenance, idempotency_key)`. `task_events` is append-only.

### A.7 Appointments
- `appointments(patient_id, kind, clinician_or_service, starts_at, location_ref NULL, booking_state, source provenance, last_sync_at NULL)`. Prototype check: `source='synthetic'`.
- `appointment_requests(appointment_id, kind reschedule|cancel, requested_by, preferred_window, status request_status, handled_by, handled_at, idempotency_key)`. Check: `status IN ('requested','withdrawn') OR handled_by IS NOT NULL`. Prototype check: `status <> 'confirmed'`, because no scheduler exists.

### A.8 Rules and alerts
- `clinical_rules` / `clinical_rule_versions`: as Revision 5, plus PRD §8 registry fields: `prior_version_id`, `rollback_version_id`, `exclusions`, `units`, `next_review`, `patient_action jsonb`, `ops_response jsonb`, `test_evidence_ref`. Seed is **empty**.
- `alerts(patient_id, origin manual_simulation|rule, rule_version_id, simulation, operational_priority, clinical_severity, state, queue, assigned_to, idempotency_key)`. Checks: `origin='rule' ⇒ rule_version_id NOT NULL`; prototype `origin='manual_simulation' AND simulation`.
- `alert_events`: append-only, as Revision 5.
- `alert_deliveries`: prototype check `state='not_configured'`.
- `alert_dispositions(alert_id, contact_attempted bool, reached bool, outcome advice|referral|appointment|emergency_routing|no_action|other, next_owner, next_due_at, note varchar(1000), recorded_by)`. Closing requires one row.

### A.9 Approval constraints — table-specific, NULL-safe
| Table | Approver column | Constraint |
|---|---|---|
| content_versions | approved_by vs authored_by | `status IN ('approved','published','superseded','retired') ⇒ approved_by IS NOT NULL AND approved_at IS NOT NULL`; `status IN ('draft','submitted','rejected','withdrawn') ⇒ approved_by IS NULL AND approved_at IS NULL`; `approved_by IS NULL OR approved_by <> authored_by`; `status='rejected' ⇒ rejected_by IS NOT NULL AND rejection_reason IS NOT NULL AND rejected_by <> authored_by`; `status='retired' ⇒ retired_by IS NOT NULL AND retired_at IS NOT NULL` |
| care_plan_versions | approved_by vs authored_by | Same pattern (no `published`) |
| symptom_catalog_versions | approved_by vs authored_by | Same pattern |
| clinical_rule_versions | approved_by vs authored_by | Same pattern. `retired` keeps approver. A never-approved version can only go to `withdrawn` |
| role_grant_requests | decided_by vs requested_by | A.2 checks |
Because `authored_by` / `requested_by` are `NOT NULL`, `<>` can't evaluate to NULL when an approver is present. Approval columns are never directly updatable (column-level UPDATE not granted); only the transition functions set them.

### A.10 Integrations, audit, M-PoC
- `integration_adapters`: as Revision 5. Add `data_source_registry(data_type, system_of_record, contract_ref NULL, state)`, all rows `synthetic` in the prototype.
- `audit_log`: as Revision 5, plus `request_id`. Read by auditor and security_admin, both requiring AAL2.
- M-PoC table and cleanup: as Revision 5 A.9.

### A.11 Migration dependencies (order)
1. enums → 2. roles, bootstrap, helpers (AAL2-aware) → 3. audit_log, access_denials, integration_adapters, data_source_registry → 4. patients, profiles, care_assignments → 5. pregnancies, dating, consent, onboarding, reconciliation → 6. symptom catalog → entries → revisions → 7. content items/versions → 8. care plans/versions/actions → tasks → 9. appointments → requests → 10. rules → alerts → events, deliveries, dispositions → 11. security_invoker views → 12. prototype isolation constraints. The production baseline (§5.3) is a separate future migration set.
