# Manipal Maternity CARE Companion — Foundation Plan (Revision 7, consolidated)

This document replaces Revisions 1–6. It is the only governing plan. Planning only: nothing is clinically approved, compliant, production-ready or fit for live patient use.

## 0. Status and change log
| Milestone | Status |
|---|---|
| M0 | **Authorized, UI-only.** Frontend code only. No backend, migrations, Cloud enablement, data or deployment |
| M-PoC | **Not authorized.** Needs your explicit approval plus agreement on D-19 |
| M1–M5 | **Blocked** by the entry gates in §7 |

Change log: R1 initial plan · R2 traceability, roles, rule governance · R3 PoC, definer functions, automation gate, dating · R4 Option A labels, no enable path, genesis pair · R5 schema appendix, NULL-safe approvals, seed/cleanup, M0 accessibility · R6 PRD v3.0 ingestion · **R7** one traceability row per ID, §15 regression reconciliation, alert lifecycle separated from delivery, explicit approval constraints, AUTH-04c kept as an open exception, per-milestone gates, consolidated document.

## 1. Sources
| Document | Available | Use |
|---|---|---|
| PRD Revised v3.0 (18 pp, "Draft for cross-functional review; not approved for clinical deployment") | Yes, all 18 pages read | Requirements baseline |
| Workflow Revised baseline v1.0 (dated 15 Oct 2026, 23 pp) | **No** — only the original unversioned workflow (25 pp) is present | Workflow stage mapping uses PRD §5 instead → **D-01 open** |
| PRD v2.0 | Yes | Superseded; history only |

105 requirement IDs: AUTH-01–05, ID-01–03, ONB-01–04, CONS-01–02, DASH-01–04, CARE-01–02, SYM-01–08, MON-01–04, AI-01–10, APPT-01–05, TASK-01, RES-01–02, REF-01, OPS-01–06, HAND-01–06, MAT-01–05, NEW-01–05, PED-01–05, GOV-01–05, INT-01–05, PRIV-01–05, NFR-01–12.

## 2. Scope
**A. Full product:** all 105 IDs across Foundation, Release 1 (delivery and fourth trimester), Release 2 (early pediatrics) and the optional controlled modules.

**B. Authorized prototype = Option A (D-16 open):** synthetic data only. It includes:
- email/password sign-in with no public sign-up
- consent and onboarding
- dating (week shown only after clinician confirmation)
- symptom logging from a synthetic catalog
- content registry and versioned care plan, both with **simulated** approval
- tasks
- synthetic appointments and change requests (never confirmed)
- an AI disclosure/explainer page with no model calls (**not an assistant**)
- an empty rule registry with no activation path
- staff queue with manually created simulated alerts
- audit log

PRD Foundation pilot gates (signed rules, staffed escalation, proven downtime/rollback) **cannot be met by the prototype**. They stay as pilot gates.

## 3. Architecture (consolidated)
- **Stack (verified in repo):** TanStack Start 1.168 and Router 1.170 (file-based routing), React 19, Vite 7, Tailwind v4, shadcn/Radix, react-query, zod, date-fns. Runs on Cloudflare Workers. Vitest + jsdom for unit tests; Playwright for browser tests. Lovable Cloud (database, auth, row-level security) is enabled at M-PoC. No framework change.
- **Layers:** `src/domain/` holds pure logic (dating, transitions, consent status); `src/server/*.functions.ts` holds server functions using `requireSupabaseAuth` with role, AAL2, assignment and zod checks; `src/routes/` holds UI only; `src/integrations/adapters/` holds controlled-state adapters.
- **URLs:** pathless layouts add no URL segment.
```text
/  /login                                   public
routes/_authenticated/route.tsx             managed session gate (ssr:false)
  _patient/  /onboarding /home /symptoms /profile /care-plan /appointments /learn /assistant   role=patient
  staff/     /staff /staff/patients/$id /staff/alerts/$id /staff/tasks /staff/content
             /staff/rules /staff/integrations /staff/audit /staff/roles                       staff roles
```
  Route guards are UX only. Every server function and table enforces access independently.
- **Roles:** patient, coordinator, clinician, admin (operations), content_editor, clinical_content_approver, content_publisher, protocol_approver, auditor, security_admin, caregiver (reserved; never granted in the prototype). Product and engineering accounts can never hold an approver role. Every non-patient role requires an MFA session (`aal2`), checked inside the helper functions.
- **Identity:** public sign-up is disabled. Synthetic accounts use `@synthetic.invalid`. Staff are provisioned by a security_admin through `grant_role()`. Nobody can grant themselves a role. Granting security_admin needs approval from a second security_admin. The last security_admin cannot be removed.
- **Genesis pair:** two synthetic security_admins are seeded once by the seed script (service role) only when the backend's project ID equals the registered prototype ID. The bootstrap function inserts both rows in one transaction (`origin='bootstrap'`), writes audit rows, sets `bootstrap_complete`, and is dropped by the same migration. A trigger rejects any later bootstrap row. Their passwords are kept only as Cloud secrets.
- **Sessions:** logout uses global sign-out (the refresh token is revoked), clears the query cache and replaces the navigation history. Inactivity timeout is configured in the auth provider; M-PoC verifies the actual behaviour (D-11).
- **Database functions:**
  - Read helpers `current_user_has_role(role)` and `current_user_assigned_to(patient)` take no user argument, use `SECURITY DEFINER STABLE SET search_path=''`, and are executable by `authenticated` only.
  - Every state-changing function is `SECURITY DEFINER SET search_path=''`. It re-checks `auth.uid()`, role, AAL2 and assignment, validates input, and writes an audit row.
  - `REVOKE ALL FROM PUBLIC, anon` on everything. No dynamic SQL. Other functions are `SECURITY INVOKER`.
  - Views use `security_invoker = true`.
  - The service role is used only by the seed script and adapter checks.
- **Clinical automation (prototype):**
  - No enable flag, function, API or UI exists.
  - `evaluate_rules` and `create_rule_alert` are stubs that always raise, with EXECUTE revoked.
  - Rule versions cannot become active.
  - The registry ships empty; the v2.0 "2 severe days" rule is not seeded (SYM-08).
  - Live activation in the future needs a separate reviewed release with clinical, operations, security/privacy, integration and regulatory sign-off (D-18). An environment variable never counts as authorization.
- **Synthetic isolation (D-19):**
  - Separate prototype backend project, never promoted to production.
  - Prototype schema *requires* `is_synthetic`, the `SYN-` MRN prefix and `@synthetic.invalid` emails.
  - The future production baseline is a new migration set whose constraints *reject* those same patterns.
  - No export/import path between projects. Seed scripts bind to the prototype project ID.
- **Dating (one function `dating_current_for(patient)`):**
  - Anchor EDD by method:

    | Method | Anchor EDD |
    |---|---|
    | LMP | LMP + 280 days |
    | Patient-entered EDD | that EDD |
    | Ultrasound | scan date + (280 − gestational age at scan in days) |
    | Clinician EDD | that EDD |

  - The latest clinician-confirmed event is authoritative. Without one, return `needs_confirmation` and no week or trimester (ID-02).
  - A patient entry never overrides a confirmed value; it creates a discrepancy task.
  - Re-dating inserts a superseding event; history is append-only.
  - Gestational age = 280 − (EDD − today), using the patient's timezone (IANA; default Asia/Kolkata).
  - Trimester bounds are provisional (0–13w6d / 14–27w6d / 28w+) pending D-02.
  - Past-EDD or implausible dates show a prompt, never a rejection.
- **Symptoms (X-05 proposed):**
  - Multiple timestamped entries, each with onset time, recorded time and timezone.
  - Severity comes from the catalog (synthetic nausea/fatigue 1–3 fixture with simulated approval). Note ≤ 500 characters.
  - Idempotency key on every write; version field for optimistic concurrency.
  - Every edit writes an append-only revision with the previous values. Revisions are visible to the patient and assigned clinicians only.
  - The audit log stores field names, never values.
  - Charts show recorded data only, with gaps for missing days, and need at least D-20 entries.
- **Consent:**
  - Notices are versioned per language.
  - Events (acknowledged, granted, withdrawn) are append-only, with actor and channel.
  - Current status = latest event per purpose, via a security-invoker view.
  - Terms and privacy notice are acknowledged separately from optional research and marketing consent, which default to off.
  - Withdrawal sets the purpose flag that processing checks.
  - Each change creates propagation rows; all downstream targets are `not_configured`.
  - No AI consent is asked while AI is disabled.
- **UX states:** prototype banner on every page. Saving / saved / error-with-retry / offline-"not saved" states. Input is kept after a failure. Emergency and urgent copy shows "Awaiting approved instructions". Notification preferences are shown separately from delivery capability ("Delivery: not configured").

## 4. Traceability matrix (one row per ID)
Codes:
- **Release (Rel):** F = prototype/Foundation (milestone shown), P = pilot, R1, R2, OM = optional module, L = later.
- **Status:** COV covered by design · PART partial · BLK blocked · DEF deferred · EXC excluded.
- **Authority (Auth):** PO product owner · OB obstetrics/MFM/triage · PED pediatrics/neonatology · MH perinatal mental health · OPS clinical operations · CG clinical governance · IT integration · SEC security · PRV privacy/legal · REG regulatory.
- **Evidence layer (Ev):** U unit · DB policy · SF server function · B browser · I integration · SO sign-off.
- **Unique test:** each row's test ID is `T-<ID>` (e.g. T-AUTH-01). §9 details the tests that run in the prototype. Deferred tests are specified at their release, with the expected outcome stated in that row.

| ID | Pri | Requirement / acceptance (abridged) | Rel | Deps | Status | Auth | Ev |
|---|---|---|---|---|---|---|---|
| AUTH-01 | P0 | Auth route first; direct URLs and APIs return no data unauthenticated | F M1 | — | COV | SEC | B SF DB |
| AUTH-02 | P0 | OTP with expiry, rate/resend limits, enumeration-resistant errors, no OTP logged; security-approved thresholds | P | D-04 | BLK | SEC | I SO |
| AUTH-03 | P0 | Logout invalidates server session/refresh token, clears memory; re-auth on new device/expiry | F M1 | D-11 | COV | SEC | SF B |
| AUTH-04 | P0 | Server-side RBAC for all roles; unauthorized access denied **and audited** | F M1 | D-17, X-08 | PART (caregiver DEF; list-denial audit exception) | SEC PO | DB SF |
| AUTH-05 | P1 | Biometric/PIN re-entry with fallback | L | native app | DEF | SEC | I |
| ID-01 | P0 | EHR match on approved identifiers; ambiguous → reconciliation task; no name-only merge | P | D-07 | BLK (table designed) | IT | I |
| ID-02 | P0 | One approved dating service from clinician source; consistent everywhere; else "needs confirmation" | F M2 | D-02, D-14b | COV (conventions provisional) | OB | U B |
| ID-03 | P0 | EHR fields show source/last sync, locked, conflict → reconciliation | F M4a (simulated) / P | D-07 | PART | IT | B DB |
| ONB-01 | P0 | Confirm details, team, pregnancy context, language, access/contact prefs, urgent instructions; late presenters; overdue items for clinician review | F M2 | D-06 | PART (urgent instructions BLK) | OB OPS | B SF |
| ONB-02 | P0 | Save-and-resume, per-section state, approved fields, skip/decline | F M2 | D-02 | COV (field list provisional) | OB PRV | B SF |
| ONB-03 | P0 | Screening tools only after approved tool/translation/scoring/threshold/follow-up | R1 | D-02, MH | DEF | MH | SO |
| ONB-04 | P1 | Assisted/non-app onboarding; app not required for care | P | D-15 | DEF (`staff_proxy` provenance designed) | OPS | B |
| CONS-01 | P0 | Notice version, time, channel, purpose, status; care unbundled from marketing/research; not preselected | F M2 | D-03 | COV (legal text BLK) | PRV | DB B |
| CONS-02 | P0 | Changes propagate downstream/caregiver; completion/errors recorded; support route | F M2 / P | D-07, D-10 | PART | PRV | DB |
| DASH-01 | P0 | Authoritative context, next action, next appointment, task states; stale shows last sync | F M4b | D-07 | PART (synthetic sources) | PO | B |
| DASH-02 | P0 | Nothing hard-coded; tests for due-date change, uncertain dating, delivery, loss, transfer | F M2/M4b | — | COV | PO OB | U |
| DASH-03 | P1 | Trends only from real data, documented formula, minimum data; truthful empty | F M3 | D-20 | COV (chart only) | PO | U |
| DASH-04 | P1 | Completion source patient/coordinator/EHR/N-A; dismissing a reminder ≠ completion | F M4b | — | COV | PO | DB U |
| CARE-01 | P0 | Plan shows version, owner, created/approved time, review date, actions, due, owner, completion source; drafts labelled | F M4b | D-02 | COV (simulated approval) | OB CG | DB B |
| CARE-02 | P0 | New version on approved change; history kept; only clinicians approve cadence/monitoring/referral | F M4b | — | COV | OB | DB |
| SYM-01 | P0 | Approved types, severities, onset/time, context; clinically approved wording | F M3 | D-02, X-04 | PART (synthetic catalog) | OB CG | DB B |
| SYM-02 | P0 | "Saving" until server confirms; history with time and source; failure → pending + retry; no false success | F M3 | — | COV | PO | B SF |
| SYM-03 | P0 | Patient-scoped, entered_by, time + timezone, corrections; "self-reported" label | F M3 | X-05 | COV | PO | DB B |
| SYM-04 | P0 | Approved high-risk rules evaluated independently of AI; instruction first; routed | P | D-02, D-06, D-18 | BLK | OB CG | I SO |
| SYM-05 | P0 | Safety event not closed by save, chat end or notification | F M5 | — | COV | OPS | DB |
| SYM-06 | P1 | Charts: recorded data, units/window labels, minimum N, no interpretation | F M3 | D-20 | COV | PO | U |
| SYM-07 | P1 | Tips from approved content tags; else safe no-content state + contact route | F M4a | D-06, D-08 | PART | CG | DB B |
| SYM-08 | P1 | Repeated-severity alerts only via approved protocol; v2.0 rule not carried forward | P | D-02 | COV (not seeded) / activation BLK | OB CG | DB |
| MON-01 | Cond P0 | Monitoring only with active approved protocol and documented device; store value, unit, time, source, protocol version | OM | D-02, D-21, device validation | DEF | OB REG | I |
| MON-02 | Cond P0 | Invalid/stale/duplicate/missing/implausible readings flagged, never "normal"; technical failure separate | OM | MON-01 | DEF | OB | U |
| MON-03 | Cond P0 | Thresholds, repeats, combos, level, script, routing, ack target, fallback in versioned rule set; malformed blocks activation | OM | D-02 | DEF | OB CG | U |
| MON-04 | Cond P0 | Copy states schedule and what to do if a reading is impossible; no implied continuous monitoring | OM | D-15 | DEF | OPS | B |
| AI-01 | P0 | Priya disclosed as AI in onboarding and chat; not a clinician; no human imitation | F M4a | D-09 | PART (explainer only; no chat) | PO PRV | B |
| AI-02 | P0 | Grounded in approved versioned content; states when missing and routes | P | D-08, D-09 | DEF | CG | I |
| AI-03 | P0 | Minimum-necessary context; no mental-health data without review | P | D-03, D-09 | DEF | PRV | I |
| AI-04 | P0 | Deterministic rules override generative output | P | D-02 | DEF | OB | I |
| AI-05 | P0 | No diagnosis, dosing, cadence changes; creates clinician task | P | D-09 | DEF | OB | I |
| AI-06 | P0 | Never claims "notified" or "reviewed" without confirmed event | F all | — | COV (app-wide copy rule) | OPS | U |
| AI-07 | P0 | Safe fallback with approved contacts on model/network failure | P | D-06 | DEF | OB OPS | I |
| AI-08 | P0 | Safety evaluation suite (negation, multilingual, injection, outage…); clinical sign-off | P | D-09 | DEF | CG REG | SO |
| AI-09 | P1 | Conversation history per retention policy | P | D-03 | DEF | PRV | DB |
| AI-10 | P1 | Adaptive depth; action-first safety copy | P | D-09 | DEF | CG | I |
| APPT-01 | P0 | Upcoming/past with type, clinician, time, location, booking state, source; stale labelled | F M4b | D-07 | PART (synthetic source) | OPS | B |
| APPT-02 | P0 | Approved prep, verified contact, validated location; no lock-screen previews | F M4b / P | D-06, D-07 | PART | OPS | B |
| APPT-03 | P0 | Change/cancel = request or API; pending/confirmed/rejected/failed distinct; unchanged until scheduler confirms | F M4b / P | D-07 | PART (confirm unreachable) | OPS IT | SF DB B |
| APPT-04 | P0 | Configurable reminders; failures logged; alternative route | P | D-05 | BLK | OPS | I |
| APPT-05 | P1 | Opt-in minimal calendar export | L | — | DEF | PRV | B |
| TASK-01 | P0 | Stable ID, link, owner/queue, due, priority, status, source, audit; distinct N/A/declined/unreachable/completed/cancelled | F M4b | — | COV | OPS | DB |
| RES-01 | P0 (module) | Results only from authorized systems with source/status; uploads labelled; open until authorized action | OM/R1 | D-07 | DEF | OB IT | I |
| RES-02 | P0 | Pending results/referrals have named owner and due target; integration ≠ closure | OM/R1 | D-07, D-15 | DEF | OPS | DB |
| REF-01 | P1 | Referral offered/accepted/declined, destination, owner, attempts, closure; click ≠ completion | R1 | D-15 | DEF | OPS | DB |
| OPS-01 | P0 | Filter by priority, site, stage, owner, due, status; sensitive-field permissions | F M5 | — | COV | OPS SEC | DB B |
| OPS-02 | P0 | Explicit audited lifecycle detected→…→safety-reviewed | F M5 | — | COV (§5) | OPS | DB |
| OPS-03 | P0 | Retry/backup path; overdue/failed visible; priority never auto-lowered | F M5 / P | D-05, D-15 | PART (no retry/backup) | OPS | DB |
| OPS-04 | P0 | Patient told real contact option and hours; sent/delivered/acknowledged/resolved distinct | F M5 / P | D-15 | PART (hours BLK) | OPS | U B |
| OPS-05 | P0 | Structured disposition: attempt, reached, outcome, next owner, next due | F M5 | — | COV | OPS | DB |
| OPS-06 | P1 | Workload/alert-fatigue dashboards | P | D-25 | DEF | OPS | B |
| HAND-01 | P0 R1 | Delivery event with time, facility, outcome, source; manual entry → reconciliation | R1 | D-07 | DEF | OB IT | I |
| HAND-02 | P0 R1 | One child record per child; twins, unnamed infant, NICU, duplicates tested; no name-only linkage | R1 | D-22 | DEF | PED IT | DB |
| HAND-03 | P0 R1 | Separate maternal/child tasks; consent does not cross-grant | R1 | D-10 | DEF | PRV | DB |
| HAND-04 | P0 R1 | Discharge plan: follow-up, team, instructions, feeding, pending results, referral owners | R1 | D-02 | DEF | OB PED | DB |
| HAND-05 | P0 R1 | Handoff closes only on receiving acceptance or approved exception; escalation if none | R1 | D-15 | DEF | OPS | DB |
| HAND-06 | P1 | Loss/stillbirth, preterm/NICU, transfer, multiples → dedicated pathways; suppress routine notices | R1 | D-02 | DEF (pregnancy status stored in F) | OB PED | U |
| MAT-01 | P0 R1 | Maternal contacts from approved postnatal plan; missed → task; no single 6-week default | R1 | D-02 | DEF | OB | DB |
| MAT-02 | P0 R1 | Bleeding/pain/wound entries labelled; warning signs → approved instruction; no clearance implied | R1 | D-02, D-06 | DEF | OB | I |
| MAT-03 | P0 R1 | Mental-health screening only with signed tool, language, scoring, coverage, threshold, response; self-harm pathway | R1 | MH, D-15 | DEF | MH | SO |
| MAT-04 | P1 R1 | Lactation support via validated pathway; click ≠ consultation | R1 | — | DEF | OPS | DB |
| MAT-05 | P1 R1 | 12-week review shows completed/outstanding/declined/unreachable/handed-off; no time-based closure | R1 | — | DEF | OB | DB |
| NEW-01 | P0 R1 | Child record shows authorized follow-up, discharge instructions, screening/immunization tasks with source | R1 | D-07 | DEF | PED | B |
| NEW-02 | P0 R1 | Feeding/diaper/sleep logs caregiver-reported; never declared normal | R1 | — | DEF | PED | U |
| NEW-03 | P0 R1 | Danger-sign logic from signed neonatal rule set | R1 | D-02 PED | DEF | PED CG | SO |
| NEW-04 | P0 R1 | Preterm/NICU/LBW high-risk pathway; generic reminders don't override | R1 | PED | DEF | PED | U |
| NEW-05 | P1 R1 | Immunization/screening record actual date/source/status; never inferred | R1 | D-07 | DEF | PED | DB |
| PED-01 | P1 R2 | Reminders from approved Indian/local schedule with version/effective date | R2 | PED schedule | DEF | PED CG | DB |
| PED-02 | P1 R2 | UIP vs IAP/hospital vs administered; due/overdue/administered distinct | R2 | PED | DEF | PED | U |
| PED-03 | P1 R2 | Growth data with source/unit/date; no inference or diagnosis | R2 | — | DEF | PED | U |
| PED-04 | P1 R2 | Milestones non-diagnostic; concern → approved pediatric protocol | R2 | PED | DEF | PED | B |
| PED-05 | P1 R2 | Caregiver access per child, revocable, audited; no stale access | R2 | D-10 | DEF | PRV | DB |
| GOV-01 | P0 | Content owner, source, version, language, population, exclusions, approval time, review/expiry; expired high-risk not served | F M4a | D-08 | COV (simulated approvals) | CG | DB |
| GOV-02 | P0 | Rule change: clinical approval, verification, regression, staged release, rollback; active version on alert | F M5 (schema) / P | D-18 | PART (no activation) | CG | DB |
| GOV-03 | P0 | No threshold from model/web/copy; missing/malformed blocks activation | F M5 | — | COV | CG | DB U |
| GOV-04 | P1 | Clinical translation review; meaning/urgency preserved | P | D-12 | DEF | CG | SO |
| GOV-05 | P1 | Personalization only from approved content/plan/permitted fields | F M4a | — | PART (stage filter only) | CG | DB |
| INT-01 | P0 | One system of record per data type with contract | F M1 (registry) / P | D-07 | PART | IT | DB |
| INT-02 | P0 | Timeout/retry/idempotency/duplicate/reconciliation; failure never shown as success | F M3+ / P | D-07 | PART (idempotency only) | IT | SF DB |
| INT-03 | P0 | Provenance labels EHR/clinician/patient/caregiver/device/model | F M1 | — | COV | IT | DB B |
| INT-04 | P0 | Last sync, stale marking, offline actions pending | F M3 | — | PART (no offline queue; shows "not saved") | IT | B |
| INT-05 | P1 | Interop standards as agreed | P | D-07 | DEF | IT | I |
| PRIV-01 | P0 | Privacy/legal assessment (DPDP etc.) | P | D-03 | BLK | PRV | SO |
| PRIV-02 | P0 | Optional research/marketing separate, not preselected | F M2 | D-03 | COV | PRV | B DB |
| PRIV-03 | P0 | No sensitive data in localStorage, URLs, push previews, analytics; caches cleared | F all | X-07 | COV (auth token only, under review) | SEC | B |
| PRIV-04 | P0 | Caregiver access explicit, expiring, audited; emergency contact ≠ access | F M4a (contacts have no rights) / R1 | D-10 | PART | PRV | DB |
| PRIV-05 | P1 | Secure scoped expiring export | L | D-03 | DEF | PRV | SF |
| NFR-01 | — | Availability per component; emergency info survives failures | P | D-06, D-24 | PART (adapter health) | IT | I |
| NFR-02 | — | 2.5 s p95 on reference device (to ratify) | F M0+ | D-23 | PART (measured, not gated) | PO | B |
| NFR-03 | — | AI latency monitored; truthful fallback | P | D-09 | DEF | IT | I |
| NFR-04 | — | Retries, idempotency, DLQ, RTO/RPO | P | D-24 | PART | IT | I |
| NFR-05 | — | Encryption, secrets, least privilege, staff MFA, scans, pentest, backup test | F M1 / P | D-11 | PART | SEC | DB SO |
| NFR-06 | — | Minimal vendor/AI data, retention | F (no vendor flows) | D-03 | COV (prototype) | PRV | B |
| NFR-07 | — | WCAG 2.2 AA with assistive-tech testing | F M0+ | — | COV (design) | PO | B |
| NFR-08 | — | English/Hindi candidates; locale per user | F (en) / P | D-12 | PART | PO CG | B |
| NFR-09 | — | Published tested platform matrix | F | — | PART (proto matrix §8) | PO | B |
| NFR-10 | — | Observability without sensitive payloads; trace IDs; scoped audit | F M1 | — | COV | SEC | U DB |
| NFR-11 | — | Restore, reconciliation, runbook, kill-switch tested | P | D-24 | BLK | IT SEC | SO |
| NFR-12 | — | Clinical SLAs from governance | P | D-15 | BLK | OPS | SO |

## 5. Alert lifecycle and delivery (separated)
**Alert lifecycle** (`alerts.state`). Every transition goes through `transition_alert()`, which writes `alert_events`.
```text
detected -> classified -> presented -> routed -> acknowledged -> disposition_recorded -> closed
                                                                                     \-> handed_off
closed|handed_off -> safety_reviewed (optional)        any non-terminal -> closed only via disposition_recorded
```
| Transition | Actor | Preconditions |
|---|---|---|
| create (detected) | coordinator, clinician | prototype: `origin='manual_simulation'`, `simulation=true` |
| classified | coordinator sets operational priority; clinician sets clinical severity | reason required |
| presented | system, on queue insert | — |
| routed | coordinator, clinician | target queue set |
| acknowledged | assigned staff | **`ack_channel='in_app_queue'`**: a named user acknowledged it inside the staff queue. Allowed whatever the delivery state. `ack_channel='external'` needs a delivery attempt in `delivered` with evidence, so it is **unreachable in the prototype** |
| disposition_recorded | coordinator (non-clinical outcomes), clinician (any) | `alert_dispositions` row |
| closed / handed_off | clinician; coordinator only for non-clinical outcomes | disposition exists; handed_off needs a receiving owner |
| safety_reviewed | protocol_approver | review note |
Not allowed: skipping states, reopening without a clinician reason, and lowering priority except by a clinician with a reason (OPS-03).

**Delivery attempts** (`alert_delivery_attempts`, one row per channel and attempt), separate from the lifecycle:
`not_configured` (terminal; written at routing for every channel in the prototype) · `queued → sent → delivered | failed`. `sent` and `delivered` require `evidence_ref`, and the prototype check `state='not_configured'` blocks every other state.

UI shows the lifecycle state and each channel's delivery state side by side, e.g. "Acknowledged in queue by A. Rao · SMS: not configured". Patient-facing copy never shows alert state (AI-06, OPS-04).

## 6. Decisions, conflicts, exceptions
### 6.1 Conflicts
| ID | Conflict | Resolution proposed | Approval |
|---|---|---|---|
| X-01 | Foundation needs transparent AI education/navigation; Option A has an explainer only | Defer AI-02–10 | PO (D-16) |
| X-02 | Approved content/plan needed; prototype can only simulate approval | Simulated labels | PO (D-16) |
| X-03 | Appointments need an authoritative scheduler | Synthetic source; confirm unreachable | PO (D-16) |
| X-04 | v2.0 1–3 scale not clinically approved | Synthetic catalog fixture | PO + OB |
| X-05 | One entry/day vs SYM-01/03 timestamps | Multiple timestamped entries with revisions | PO + OB |
| X-06 | Unconfirmed week display vs ID-02 | Hide week until clinician confirmation | PO + OB |
| X-07 | Auth token in browser storage vs PRIV-03 | Token only, no health data; security review | SEC |
| X-08 | AUTH-04 "denials audited" vs RLS returning 0 rows silently | See 6.2 | SEC + PO |

### 6.2 AUTH-04c exception (open, not covered)
- **Proposed privacy-safe design:**
  - All patient-record reads go through server functions; the client never queries patient tables directly.
  - Each server function calls `authorize_patient_access(patient_id, entity_type)` (definer). It returns allow/deny and, on deny, writes `access_denials(actor, actor_role, patient_id, entity_type, request_id, at)` with no record content.
  - List endpoints are always scoped to the caller (own or assigned), so they can't "deny". A list filtered by an explicit patient_id goes through the same check.
- **Remaining gap:** a signed-in user can still call the database API directly with their token. RLS correctly returns 0 rows, but that is not logged.
  - Option (a): revoke direct SELECT on patient tables and expose reads only through definer read functions that authorize and log. This moves part of the protection from RLS into function code (RLS stays as a second layer).
  - Option (b): accept and document the gap.
- **Decision D-26** (SEC + PO), required before the pilot. Prototype default: design above plus option (b), recorded as an exception. **AUTH-04 stays PART.**

### 6.3 Decision register
| ID | Decision | Authority | Status | Gates |
|---|---|---|---|---|
| D-01 | Upload Workflow Revised v1.0; rerun workflow→PRD→plan trace | PO | **Open** (PRD received) | M1 |
| D-16 | Approve Option A and X-01–X-03 deferrals in writing | PO | **Open** | M1 |
| D-17 | Two-person security_admin; genesis pair | PO + SEC | Proposed | M1 |
| D-19 | Synthetic isolation (§3) | SEC + IT | Proposed | M-PoC |
| D-11 | Session timeout, global logout, AAL2 support, token storage | SEC | Verify in M-PoC | M1 |
| D-26 | AUTH-04c option (a) or (b) | SEC + PO | Open | Pilot (exception recorded for M1) |
| D-14 | Timezone per user, default Asia/Kolkata | PO | Proposed | M2 |
| D-14b | Week hidden until clinician confirmation (X-06) | PO + OB | Proposed | M2 |
| D-13 | Multiple timestamped symptom entries (X-05) | PO + OB | Proposed | M3 |
| D-20 | Minimum chart entries (proposed 3) | PO + OB | Proposed | M3 |
| D-02 | Clinical conventions, catalog, thresholds, onboarding fields, plan approval roles | OB (+PED, MH) | Open | Pilot |
| D-03 | Privacy/legal assessment, notices, retention, DSR, export | PRV | Open | Pilot |
| D-04 | OTP provider/thresholds | IT + SEC | Open | Pilot |
| D-05 | Delivery channels, retry, backup | IT + OPS | Open | Pilot |
| D-06 | Local emergency/urgent contacts and instructions | OB + OPS | Open | Pilot |
| D-07 | EHR/MPI/scheduler/LIS/RIS contracts | IT | Open | Pilot |
| D-08 | Content process and first approved items | CG | Open | Pilot |
| D-09 | AI provider, scope, evaluation, sign-off | PO + CG + PRV | Open | Pilot |
| D-10 | Caregiver access model | PRV + SEC | Open | R1 |
| D-12 | Localization and clinical translation | CG | Open | Pilot |
| D-15 | Service hours, staffing, acknowledgement targets | OPS | Open | Pilot |
| D-18 | Live automation release criteria | All go-live owners | Open | Live rules |
| D-21 | Medical-device/CDS classification | REG | Open | Pilot |
| D-22 | Mother–child identity rules | IT + PED | Open | R1 |
| D-23 | Performance reference device/network | PO | Proposed | Pilot |
| D-24 | RTO/RPO, restore test, runbook | IT + SEC | Open | Pilot |
| D-25 | Metrics dictionary and baseline | PO | Open | Pilot |

## 7. Milestones and gates
| M | Entry gate (all required) | Scope | Exit evidence |
|---|---|---|---|
| M0 | Authorized | Design system, landing, /login shell (non-functional, labelled "Sign-in not yet connected"), banner | §8 M0 criteria; `docs/evidence/m0/` |
| M-PoC | Your approval; D-19 agreed | Enable Cloud; `poc_notes` + owner RLS; 2 synthetic users; one auth server fn; Workers build; AAL2 check; global logout | A reads own row; B 0 rows; anon 401; AAL1 staff denied; revoked refresh token rejected; D-11 findings recorded; cleanup verified (App. A.10) |
| M1 | PoC signed off; **D-01, D-16, D-17** closed; D-11 verified; D-26 exception recorded | Roles, bootstrap, helpers, audit, access_denials, adapters, data_source_registry, isolation constraints, gates/layouts | T-AUTH-*, T-SEC-* pass |
| M2 | M1 exit; **D-14, D-14b** decided | Consent, onboarding sections, pregnancies, dating | T-ID-02, T-CONS-*, T-ONB-* |
| M3 | M2 exit; **D-13, D-20** decided | Symptom catalog (synthetic), entries, revisions, chart | T-SYM-*, T-INT-02/04 |
| M4a | M3 exit | Profile, contacts, prefs, delivery capability, content registry, /learn, /assistant explainer | T-GOV-01, T-AI-01, T-PRIV-04 |
| M4b | M4a exit | Care plans/versions/actions, tasks, synthetic appointments + requests, dashboard | T-CARE-*, T-TASK-01, T-APPT-*, T-DASH-* |
| M5 | M4b exit | Assignments, queue, simulated alerts, dispositions, rule registry, audit viewer | T-OPS-*, T-GOV-02/03, T-SYM-05 |

## 8. M0 and operational criteria (consolidated from R5)
- **M0 accessibility (WCAG 2.2 AA):**
  - axe (Playwright) shows zero serious/critical issues at 320, 375 and 1280 px.
  - Contrast: text ≥ 4.5:1; large text and UI parts ≥ 3:1, per token pair.
  - Body text ≥ 16px; 200% zoom and 320 px reflow work.
  - Keyboard order, visible focus never hidden by the sticky header or banner (2.4.11), skip link, no traps.
  - Targets ≥ 24×24 px (2.5.8); no drag-only actions (2.5.7); help link in a consistent place (3.2.6); accessible authentication (3.3.8).
  - One h1, landmarks, labelled fields with linked errors, `lang`, unique titles and head metadata.
  - `prefers-reduced-motion` respected.
  - Manual VoiceOver and NVDA/TalkBack pass logged.
  - Banner on every page, announced, not dismissible.
  - Zero network requests to backend, analytics or AI (Playwright request log).
- **Prototype platform matrix:** current Chrome, Firefox, Safari (macOS and iOS), Android Chrome.
- **Seed:**
  - Runs only on the registered prototype project.
  - Idempotent; every row tagged with `seed_batch_id` and `is_synthetic`.
  - Names obviously fictional; emails `@synthetic.invalid`.
- **Cleanup:**
  - Deletes by batch in dependency order, including auth users. Audit rows are kept (ids only).
  - A verification query must return 0, and its output is kept as evidence.
- **M-PoC cleanup:**
  - Drop the `poc_notes` policies and table, the PoC server function and both PoC users.
  - Verify against the database catalog and the auth user list.
  - Keep redacted evidence in `docs/evidence/poc/`.

## 9. Acceptance tests (prototype)
Format: test · precondition → action → expected · layer. Access tests always use distinct signed-in identities.

**Access/security**
- T-AUTH-01a signed out → each app URL → /login (B). T-AUTH-01b no bearer → every server fn → 401 (SF). T-AUTH-01c anon → every table/view → denied (DB).
- T-AUTH-03 logout → old refresh token rejected; Back shows /login; cache empty (SF B). T-AUTH-03b expired token → server fn 401 → /login (SF B).
- T-AUTH-04a patient B → A's records and views → 0 rows (DB). T-AUTH-04b unassigned staff → 0 rows; by-id server fn → 404 + `access_denials` row with no content (DB SF). T-AUTH-04c assignment revoked → next call denied (DB SF).
- T-SEC-01 AAL1 staff → 0 rows (DB).
- T-SEC-02 patient or admin inserts user_roles → denied; self-grant → denied; one security_admin grants security_admin → pending (DB SF).
- T-SEC-03 patient calls each definer function by RPC → `not_authorized`; no helper accepts a user id (DB).
- T-SEC-04 bootstrap re-run → fails (DB).
- T-SEC-05 prototype DB: non-SYN / non-synthetic insert → rejected. T-SEC-06 production-baseline schema on a scratch DB: SYN / `.invalid` / `is_synthetic` insert → rejected (DB). T-SEC-07 seed against another project → refuses (I).
- T-SEC-08 UPDATE/DELETE on any append-only table (audit, events, revisions, consent, dating, denials) by any role → denied (DB).
- T-SEC-09 approver role granted to a product/eng account → denied (SF).
- T-SEC-10 catalog search finds no automation-enable function; evaluator RPC raises (DB).

**Dating/consent/onboarding**
- T-ID-02a LMP only → "Needs confirmation" on every screen, no week (U B).
- T-ID-02b clinician confirms ultrasound 8w0d on 2026-03-01 → EDD 2026-10-11, same everywhere (U B).
- T-ID-02c patient LMP after confirmation → current unchanged; discrepancy task (SF DB).
- T-ID-02d re-date → old version superseded but readable (DB).
- T-ID-02e 23:30 vs 00:30 IST boundary → IST date used (U).
- T-DASH-02 status delivered/loss/transferred → week and routine content hidden (U).
- T-ID-03 locked fields labelled "Simulated EHR source · no sync"; patient update rejected (B DB).
- T-CONS-01 research/marketing off by default; grant→withdraw→re-grant → 3 events; current = granted (B DB).
- T-CONS-02 change creates propagation rows `not_configured`; support route shown (DB B).
- T-ONB-02 resume at the first incomplete section after re-login; skip where allowed (B).
- T-ONB-01 late presenter sees "for clinician review", no catch-up advice (B).

**Symptoms**
- T-SYM-01a simulated-approval label shown (B). T-SYM-01b severity outside catalog, note > 500, future onset → rejected (U SF DB).
- T-SYM-02a slow network → "Saving…" until 200, then listed with time + "Self-reported" (B). T-SYM-02b 500 or offline → "Not saved", input kept, retry saves once (B).
- T-INT-02 same idempotency key / double tap → one row (SF DB).
- T-SYM-03a edit → revision with previous values, editor, reason (DB B). T-SYM-03b stale version → conflict (SF). T-SYM-03c admin/auditor read revisions → 0 rows (DB).
- T-SYM-06 fewer than D-20 entries → truthful empty chart; gaps not zeros (U).
- T-SYM-08 rule registry empty (DB).

**Content/plan/tasks/appointments**
- T-GOV-01a draft/submitted/rejected/withdrawn/expired/retired → patient 0 rows (DB). T-GOV-01b publish, then rollback → prior version republished, events audited (DB).
- T-APR-01..08: Appendix A.8 constraint and transition cases for each versioned table (DB).
- T-CARE-01 plan shows all CARE-01 fields plus simulated label (B). T-CARE-02 new approved version supersedes; old readable; immutable after submit (DB).
- T-DASH-04 patient-marked done → clinical status unchanged; dismissing a reminder changes nothing (DB).
- T-TASK-01 the five terminal statuses are distinct and audited (DB).
- T-APPT-01 every item labelled "Synthetic — not a booking" with source (B).
- T-APPT-03a reschedule or cancel → "Requested"; staff handling → never "Confirmed"; appointment row unchanged (SF DB B). T-APPT-03b `status='confirmed'` insert/update → rejected (DB).
- T-AI-01 disclosure in onboarding and /assistant; no model request; copy never offers to answer (B).
- T-PRIV-04 emergency contacts grant no data access (DB).

**Alerts**
- T-OPS-02a each illegal transition (table in §5) → rejected (DB).
- T-OPS-02b routed → acknowledged with `in_app_queue` while delivery `not_configured` → allowed; with `external` → rejected (DB).
- T-OPS-02c delivery attempt `sent`/`delivered` → rejected in prototype; without evidence → rejected everywhere (DB).
- T-OPS-03 coordinator lowers priority → rejected; clinician with reason → allowed + audited (DB).
- T-OPS-05 close without disposition → rejected (DB).
- T-OPS-01 filters return only assigned patients (DB B).
- T-AI-06 / T-OPS-04 patient-facing string scan finds no notified/reviewed/resolved claims (U).
- T-SYM-05 saving a symptom never changes alert state (DB).
- T-GOV-02 `origin='rule'` without rule_version_id → rejected; `origin='rule'` in prototype → rejected (DB).

**NFR**
- T-NFR-07 axe on all pages + manual assistive-tech log (B).
- T-NFR-02 Lighthouse mobile p95 recorded (B).
- T-NFR-10 audit rows contain no values or notes (U).
- T-PRIV-03 storage, URLs and console contain no health data (B).

### 9.1 PRD §15 reconciliation
| PRD §15 item | Test | Release | Covered in prototype? |
|---|---|---|---|
| No sign-in/protected routes (AUTH-01/02) | T-AUTH-01a–c; OTP T-AUTH-02 | F / P | AUTH-01 yes; **AUTH-02 no (pilot)** |
| Sign-out without sign-in (AUTH-03) | T-AUTH-03 | F | Yes |
| Gestational inconsistency (ID-02/DASH-02) | T-ID-02a–e, T-DASH-02 | F | Yes |
| AI identity hidden (AI-01) | T-AI-01; comprehension test T-AI-01b | F / P | Disclosure yes; **comprehension usability test: pilot** |
| Vague chat (AI-02/05/08) | T-AI-02/05/08 | P | **No** |
| Toggles/call buttons (validated dialer) | T-PROF-01 prefs persist; T-PROF-02 patient's own contacts open `tel:` with stored E.164; T-PROF-03 hospital contact action | F / P | Own contacts yes; **hospital contact no (D-06)** |
| Persistence across sessions (SYM-02, INT-02, PRIV-03) | T-SYM-02a/b, T-INT-02, T-PRIV-03, T-SYM-02c cross-session reload | F | Yes |
| Submit always disabled (SYM-01/02) | T-SYM-01a/b, T-SYM-02a/b | F | Yes |
| Static insights (DASH-03) | T-SYM-06 | F | Yes (chart only; no insights) |
| Reschedule/cancel (APPT-03) | T-APPT-03a/b; failed booking T-APPT-03c, unavailable slot T-APPT-03d, cancellation confirmation T-APPT-03e | F / P | Request states yes; **03c–e no (need scheduler, D-07)** |
| Progress hard-coded (CARE-01/DASH-04) | T-CARE-01, T-DASH-04, T-CARE-03 no % shown | F | Yes |
| Populated dashboard on first run (ONB-01) | T-ONB-01, T-ONB-02 | F | Yes |
| **Regressions:** back button, deep links, logout, token expiry, new device | T-REG-01 back/deep-link, T-AUTH-03/03b, T-REG-02 new browser profile requires sign-in | F | Yes |
| Duplicate tap/retry — symptom / booking / alert | T-INT-02 / T-APPT-03f / T-OPS-07 (manual alert idempotency key) | F / P / F | Symptom and alert yes; **booking pilot** |
| Patient vs child records, twins | T-HAND-02 | R1 | **No** |
| Emergency instruction despite LLM timeout or EHR down | T-SYM-04b | P | **No** (no rules/AI). Prototype proxy T-REG-03: integrations down → no false "OK", contact copy still shown |
| No delivery/ack/resolution claims without event | T-AI-06/T-OPS-04, T-OPS-02b/c | F | Yes |
| Rule rollback keeps triggering version on alert | T-GOV-02b | P | **No** (activation unreachable); prototype covers constraint T-GOV-02 only |

## 10. Deferred-requirement gates (summary)
- Pilot: AUTH-02, ID-01, ID-03 full, ONB-04, CONS-02 full, SYM-04, SYM-08 activation, AI-02–10, APPT-02 full, APPT-03 full, APPT-04, OPS-03/04 full, OPS-06, GOV-02 activation, GOV-04, INT-01/02/04/05 full, PRIV-01, NFR-01/03/04/05/11/12.
- Release 1: ONB-03, RES-01/02, REF-01, HAND-01–06, MAT-01–05, NEW-01–05, PRIV-04 caregiver.
- Release 2: PED-01–05.
- Optional module: MON-01–04.
- Later: AUTH-05, APPT-05, PRIV-05.
The gate for each is in its row's Deps and Auth columns, and each test is defined when its release is planned.

## 11. Sign-off checklist
- [ ] PO: D-01, D-16, D-17, D-14, D-14b, D-13, D-20, D-23, D-25, D-26
- [ ] OB/MFM/triage: D-02, D-06, X-04–X-06
- [ ] PED/neonatology: R1/R2 rows, D-22
- [ ] MH: ONB-03, MAT-03
- [ ] OPS: D-05, D-15
- [ ] IT: D-07, D-19, D-24
- [ ] SEC/PRV: D-03, D-10, D-11, D-17, D-19, D-26, X-07
- [ ] REG: D-21, D-18
- [ ] CG: D-08, rule and content approval processes

## 12. Readiness verdict
| Milestone | Verdict | Outstanding |
|---|---|---|
| M0 | **Ready, authorized** (UI only) | — |
| M-PoC | **Ready to request approval** | Your approval; D-19 |
| M1 | **Blocked** | PoC exit; D-01; D-16; D-17; D-11 verification; D-26 exception recorded |
| M2 | Blocked | M1; D-14; D-14b |
| M3 | Blocked | M2; D-13; D-20 |
| M4a | Blocked | M3 |
| M4b | Blocked | M4a |
| M5 | Blocked | M4b |
| Pilot | Not in scope | All pilot gates in §10 |

---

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

### A.2 Identity and access
- **system_flags**(key pk, value jsonb): SELECT authenticated; written only by migrations.
- **profiles**(user_id pk→auth.users, display_name 1–100, locale default 'en', timezone default 'Asia/Kolkata'): own row S/U.
- **user_roles**(user_id, role, origin, granted_by, bootstrap_batch_id, granted_at), unique(user_id, role).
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

Each `A ⇒ B` is written as `NOT A OR B`; all operands are NOT NULL-tested, so no clause can evaluate to NULL. The approve, reject, publish and retire functions also verify role, AAL2 and assignment (care plans), and write an audit row.

T-APR cases: approve with NULL approver → rejected · approver = author → rejected · unapproved row carrying an approver → rejected · retire keeps approved_by/at · reject without reason → rejected · illegal transition (e.g. draft→approved, rejected→submitted) → rejected · unlisted status value → rejected · role_grant_requests pending with decided_by, approved without decided_at, decider = requester or target → each rejected.

### A.9 Rules, alerts, integrations, audit
- **clinical_rules**(key unique, title, description).
- **clinical_rule_versions**(rule_id, version, definition jsonb schema-validated NOT NULL, protocol_source NOT NULL, population, site, exclusions, units, effective_from/to, prior_version_id, rollback_version_id, patient_action jsonb, ops_response jsonb, validation_evidence_url, test_evidence_ref, next_review, A.8 approval columns), unique(rule_id, version). Content fields are immutable once submitted. No DELETE. Seed is empty.
- **alerts**(patient_id, origin CHECK = 'manual_simulation' in prototype, rule_version_id, simulation CHECK true, operational_priority CHECK IN (routine, priority), clinical_severity default 'unassessed', state CHECK IN (§5 states), queue, assigned_to, ack_channel CHECK IN (in_app_queue, external), acknowledged_by, acknowledged_at, idempotency_key unique, created_by). CHECKs:
  - `origin <> 'rule' OR rule_version_id IS NOT NULL`
  - `state` at or past acknowledged ⇒ acknowledged_by, acknowledged_at and ack_channel are set
  - prototype: `ack_channel IS NULL OR ack_channel = 'in_app_queue'`
- **alert_events** (append-only): alert_id, from_state, to_state, actor, actor_role, reason, at.
- **alert_delivery_attempts**(alert_id, channel, attempt_no, state CHECK IN (not_configured, queued, sent, delivered, failed), evidence_ref, at). CHECKs: `state NOT IN ('sent','delivered') OR evidence_ref IS NOT NULL`; prototype `state = 'not_configured'`.
- **alert_dispositions**(alert_id, contact_attempted, reached, outcome CHECK IN (advice, referral, appointment, emergency_routing, no_action, other), next_owner, next_due_at, note varchar(1000), recorded_by). `closed` / `handed_off` require a row.
- **integration_adapters**(key pk CHECK IN (ehr, abdm, sms_otp, push, booking, ai, paging), state, last_check_at, last_check_result, checked_by). CHECK `state <> 'connected' OR (last_check_at IS NOT NULL AND last_check_result IS NOT NULL)`.
- **data_source_registry**(data_type pk, system_of_record, contract_ref, state): prototype rows are all `synthetic`.
- **audit_log** (append-only): actor, actor_role, entity, entity_id, action, changed_fields text[], request_id, at; no values or notes. Auditor and security_admin read (AAL2).

### A.10 M-PoC
`poc_notes(id, owner_id→auth.users, body ≤ 200, seed_batch_id)`: S/I granted to authenticated; policy `owner_id = auth.uid()`. Removed at PoC close per §8.

### A.11 Function privileges
| Function | Callable by | Internal checks |
|---|---|---|
| current_user_has_role, current_user_assigned_to | authenticated | bound to auth.uid(); AAL2 for staff roles |
| authorize_patient_access | authenticated | logs denials (no content) |
| grant_role, request_role, decide_role_request | authenticated | security_admin; A.2 separation |
| assign_care_team | authenticated | admin |
| record_dating_event, confirm_dating | authenticated | patient own (unconfirmed) / assigned clinician |
| record_consent_event | authenticated | patient own |
| upsert_symptom_entry | authenticated | patient own; idempotency; version; writes revision |
| submit/approve/reject/publish/retire/withdraw_version (C, P, S, R) | authenticated | A.8 roles and transitions |
| create_simulated_alert, transition_alert, record_disposition | authenticated | assigned staff; §5 table |
| evaluate_rules, create_rule_alert | nobody | stubs that always raise |
| bootstrap_security_admins | service role, once | registered project ID; dropped after use |

All functions: `REVOKE ALL FROM PUBLIC, anon`; `SET search_path = ''`.

### A.12 Migration order
1. value-set checks
2. roles, bootstrap, helpers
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
