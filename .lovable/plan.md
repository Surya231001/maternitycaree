# Manipal Maternity CARE Companion — Foundation Plan (Revision 9, consolidated)

Revision 9 is made of three files that together replace Revisions 1–8: this plan, `.lovable/plan-schema-appendix.md` (Appendix A) and `.lovable/plan-test-matrix.md` (Appendix B). It is the only governing plan. Planning only: nothing is clinically approved, compliant, production-ready or fit for live patient use.

## 0. Status and change log
| Milestone | Status |
|---|---|
| M0 | **Authorized, UI-only.** Frontend code only. No backend, migrations, Cloud enablement, data or deployment |
| M-PoC | **Not authorized.** Needs your explicit approval plus agreement on D-19 |
| M1–M5 | **Blocked** by the entry gates in §7 |

Change log: R1 initial plan · R2 traceability, roles, rule governance · R3 PoC, definer functions, automation gate, dating · R4 Option A labels, no enable path, genesis pair · R5 schema appendix, NULL-safe approvals, seed/cleanup, M0 accessibility · R6 PRD v3.0 ingestion · **R7** one traceability row per ID, §15 regression reconciliation, alert lifecycle separated from delivery, explicit approval constraints, AUTH-04c kept as an open exception, per-milestone gates, consolidated document · **R8** AAL matrix per role and operation, helpers moved to a private schema, safety review as a separate record, test for every one of the 105 IDs (Appendix B), accessibility checks repeated each milestone, scope wording corrected · **R9** AAL enforced per action (removes the blanket AAL2 rule for state-changing functions), server-verified TOTP step-up for security_admin, service role limited to provisioning and seed only, companion files reconciled.

## 1. Sources
| Document | Available | Use |
|---|---|---|
| PRD Revised v3.0 (18 pp, "Draft for cross-functional review; not approved for clinical deployment") | Yes, all 18 pages read | Requirements baseline |
| Workflow Revised baseline v1.0 (dated 15 Oct 2026, 23 pp) | **No** — only the original unversioned workflow (25 pp) is present | Workflow stage mapping uses PRD §5 instead → **D-01 open** |
| PRD v2.0 | Yes | Superseded; history only |

105 requirement IDs: AUTH-01–05, ID-01–03, ONB-01–04, CONS-01–02, DASH-01–04, CARE-01–02, SYM-01–08, MON-01–04, AI-01–10, APPT-01–05, TASK-01, RES-01–02, REF-01, OPS-01–06, HAND-01–06, MAT-01–05, NEW-01–05, PED-01–05, GOV-01–05, INT-01–05, PRIV-01–05, NFR-01–12.

## 2. Scope
**A. Full product:** all 105 IDs across Foundation, Release 1 (delivery and fourth trimester), Release 2 (early pediatrics) and the optional controlled modules.

**B. Proposed prototype scope: Option A, awaiting your explicit written approval under D-16.** M0 is separately authorized for UI-only work. Synthetic data only. It includes:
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
- **Layers:** `src/domain/` holds pure logic (dating, transitions, consent status); `src/server/*.functions.ts` holds server functions using `requireSupabaseAuth` with role, AAL (per the matrix), assignment and zod checks; `src/routes/` holds UI only; `src/integrations/adapters/` holds controlled-state adapters.
- **URLs:** pathless layouts add no URL segment.
```text
/  /login                                   public
routes/_authenticated/route.tsx             managed session gate (ssr:false)
  _patient/  /onboarding /home /symptoms /profile /care-plan /appointments /learn /assistant   role=patient
  staff/     /staff /staff/patients/$id /staff/alerts/$id /staff/tasks /staff/content
             /staff/rules /staff/integrations /staff/audit /staff/roles                       staff roles
```
  Route guards are UX only. Every server function and table enforces access independently.
- **Roles:** patient, coordinator, clinician, admin (operations), content_editor, clinical_content_approver, content_publisher, protocol_approver, auditor, security_admin, caregiver (reserved; never granted in the prototype). Product and engineering accounts can never hold an approver role. Assurance levels follow the AAL matrix below.
- **AAL matrix** (AAL1 = password; AAL2 = password + TOTP). Checked by `private.current_aal()` inside the policies and definer functions:

  | Role | Read | Write / transition | Notes |
  |---|---|---|---|
  | patient | AAL1 | AAL1 (own symptoms, consent, contacts, prefs, requests, unconfirmed dating) | AAL2 optional, never required |
  | coordinator, clinician | AAL2 | AAL2 | AAL1 session gets 0 rows; staff writes raise `aal2_required` |
  | admin, content roles, protocol_approver, auditor | AAL2 | AAL2 | — |
  | security_admin | AAL2 | AAL2 **and** a server-verified TOTP step-up within the last 15 minutes for grant, revoke and decide | see step-up below; D-27 open |

  **Enforcement rule:** each function declares its required AAL from this matrix. Patient-scoped functions (`upsert_symptom_entry`, `record_consent_event`, unconfirmed `record_dating_event`, `create_appointment_request`/withdraw, contact and preference writes) accept AAL1. Staff-scoped functions require AAL2. Security-admin functions additionally require a step-up. Tests: T-MFA-01–10.

  **Security-admin step-up (D-27, open pending Security approval):**
  1. The client runs the platform's own MFA challenge and verify for the user's enrolled TOTP factor. It does this immediately before the privileged action, even if the session is already AAL2.
  2. The privileged function (e.g. `grant_role`) calls `private.recent_totp_stepup()`. That function reads the **server-side auth record** of MFA verifications for the caller's current session id (`auth.mfa_amr_claims`, where `session_id` matches the JWT `session_id`, `authentication_method='totp'`, and `created_at > now() - interval '15 minutes'`). It also confirms the session row still exists and is not revoked. JWT `iat`/`amr` values are never used as the proof.
  3. **Failure:** raise `reauth_required`, write nothing (no partial grant), audit the failed attempt (actor, action, reason; no payload). The UI then prompts for a TOTP challenge and lets the user retry.
  4. **Freshness:** 15 minutes from the verification time, checked at execution time. A step-up is per session, never shared across sessions.
  5. **Platform dependency:** read access to the MFA verification record from a definer function must be confirmed in M-PoC (T-POC-07). If it isn't available, D-27 needs an alternative (a dedicated short-lived step-up record written by a server function after server-side factor verification) before M1.
  Tests: T-MFA-07a–f.

  A user holding both patient and staff roles is not allowed in the prototype (seed and grant both refuse), which avoids ambiguous assurance levels.
- **Identity:** public sign-up is disabled. Synthetic accounts use `@synthetic.invalid`. Staff are provisioned by a security_admin through `grant_role()`. Nobody can grant themselves a role. Granting security_admin needs approval from a second security_admin. The last security_admin cannot be removed.
- **Genesis pair:** two synthetic security_admins are seeded once by the seed script (service role) only when the backend's project ID equals the registered prototype ID. The bootstrap function inserts both rows in one transaction (`origin='bootstrap'`), writes audit rows, sets `bootstrap_complete`, and is dropped by the same migration. A trigger rejects any later bootstrap row. Their passwords are kept only as Cloud secrets.
- **Sessions:** logout uses global sign-out (the refresh token is revoked), clears the query cache and replaces the navigation history. Inactivity timeout is configured in the auth provider; M-PoC verifies the actual behaviour (D-11).
- **Database functions:**
  - Authorization helpers live in a **`private` schema that the Data API does not expose**: `private.has_role(role)`, `private.is_assigned(patient)`, `private.current_aal()`. They take no user argument (always bound to `auth.uid()`), use `SECURITY DEFINER STABLE SET search_path=''`, return only a boolean, and have EXECUTE granted to `authenticated` only so RLS policies can call them. They cannot be called over RPC because their schema is not exposed. Public definer functions call them internally.
  - The only client-callable access check is `public.check_patient_access(patient_id, entity_type)`. It returns true only when the caller is that patient, or is an assigned staff member at AAL2, and logs denials. For any patient ID other than the caller's own, a patient always gets false, so it reveals nothing about anyone else's assignments.
  - Every state-changing function is `SECURITY DEFINER SET search_path=''`. It re-checks `auth.uid()`, role, **the AAL required for that action by the matrix** (AAL1 for patient self-service, AAL2 for staff, AAL2 + step-up for security_admin) and assignment, validates input, and writes an audit row.
  - `REVOKE ALL FROM PUBLIC, anon` on everything. No dynamic SQL. Other functions are `SECURITY INVOKER`.
  - Views use `security_invoker = true`.
  - **Service role:** used only by operator-run provisioning scripts (bootstrap, seed, cleanup) bound to the prototype project ID. It never appears in app runtime code: no server function or route imports the admin client (enforced by T-SEC-10, a lint/grep check in CI).
  - **Adapter health checks:** in the prototype no adapter has an endpoint, so no check runs and state stays `not_configured`/`simulated`. When a real adapter exists (pilot), an admin at AAL2 triggers the check through a server function. It calls the external endpoint and writes the result only through `record_adapter_check(key, state, result)`, which is definer, AAL2 admin only, and updates `integration_adapters` alone. No patient-record access and no RLS bypass. Scheduled checks are designed at the pilot under D-24.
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
- **Unique test:** every ID has full acceptance tests (precondition, action, expected result, layer, release, sign-off) in **Appendix B** (`.lovable/plan-test-matrix.md`), including the deferred Release 1, Release 2 and optional-module rows. §9 below is a summary of the prototype tests.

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
closed and handed_off are terminal lifecycle states. Closure is reached only through disposition_recorded.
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
**Safety review is separate from the lifecycle.** It is not a lifecycle state.
- `alerts.safety_review_status` takes one of three values: `not_required` (default), `required` or `completed`.
- A clinician or protocol_approver sets it to `required` at any time, including after closure. This does not change `state`.
- A protocol_approver who is neither the closer nor the disposition author completes it by inserting an append-only `alert_safety_reviews` row with findings and actions. That sets the status to `completed`.
- Review never reopens or alters a closed alert. A reopen is a separate clinician transition with a reason.
- Tests: T-OPS-02d (review on a closed alert keeps `state`), T-OPS-02e (reviewer = closer is rejected), T-OPS-02f (`completed` without a review row is rejected).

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
| D-27 | security_admin TOTP step-up mechanism (server-verified, 15 min), fallback design, single-role-type rule | SEC (+PO) | **Open — pending Security approval** | M1 |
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
| M-PoC | Your approval; D-19 agreed | Enable Cloud; `poc_notes` + owner RLS; 2 synthetic users; one auth server fn; Workers build; AAL2 check; **step-up verification check (T-POC-07)**; global logout | A reads own row; B 0 rows; anon 401; AAL1 staff denied; revoked refresh token rejected; D-11 findings recorded; cleanup verified (App. A.10) |
| M1 | PoC signed off; **D-01, D-16, D-17** closed; **D-27** decided; D-11 verified (incl. AAL2); T-POC-07 result recorded; D-26 exception recorded | Roles, bootstrap, helpers, audit, access_denials, adapters, data_source_registry, isolation constraints, gates/layouts | T-AUTH-*, T-SEC-* pass |
| M2 | M1 exit; **D-14, D-14b** decided | Consent, onboarding sections, pregnancies, dating | T-ID-02, T-CONS-*, T-ONB-* |
| M3 | M2 exit; **D-13, D-20** decided | Symptom catalog (synthetic), entries, revisions, chart | T-SYM-*, T-INT-02/04 |
| M4a | M3 exit | Profile, contacts, prefs, delivery capability, content registry, /learn, /assistant explainer | T-GOV-01, T-AI-01, T-PRIV-04 |
| M4b | M4a exit | Care plans/versions/actions, tasks, synthetic appointments + requests, dashboard | T-CARE-*, T-TASK-01, T-APPT-*, T-DASH-* |
| M5 | M4b exit | Assignments, queue, simulated alerts, dispositions, rule registry, audit viewer | T-OPS-*, T-GOV-02/03, T-SYM-05 |

## 8. M0 and operational criteria (consolidated from R5)
- **Accessibility applies to every milestone.** Each milestone's exit repeats the full WCAG 2.2 AA set below on **every route that exists at that point**, plus the §9.1 regressions for those routes. M0 covers the routes M0 actually builds: `/`, `/login` (shell), the 404 page and the error page. Later milestones add their own routes to the list.
- **WCAG 2.2 AA criteria:**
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
| M1 | **Blocked** | PoC exit; D-01; D-16; D-17; D-27; D-11 verification; D-26 exception recorded |
| M2 | Blocked | M1; D-14; D-14b |
| M3 | Blocked | M2; D-13; D-20 |
| M4a | Blocked | M3 |
| M4b | Blocked | M4a |
| M5 | Blocked | M4b |
| Pilot | Not in scope | All pilot gates in §10 |

---

## Appendix A. Database schema
Appendix A (`.lovable/plan-schema-appendix.md`) and Appendix B (`.lovable/plan-test-matrix.md`) are part of Revision 9 and binding. It is kept in the companion file `.lovable/plan-schema-appendix.md` because together they exceed the size limit for a single plan file. All three files together form one consolidated Revision 9.

## Remaining exceptions and approvals
- **Exceptions:** X-07 (auth token in browser storage), X-08/D-26 (direct-API denials not logged), AUTH-04 PART, all PART/BLK rows in §4.
- **Unresolved technical issues:** availability of the server-side MFA verification record (T-POC-07 / D-27); platform session inactivity enforcement (D-11); direct-API denial logging (D-26).
- **Open approvals:** D-01, D-16, D-17, D-19, D-27 (yours or joint); D-11 verification; all clinical, ops, privacy, IT and regulatory items in §6.3.
- **Validation status:** the schema, RLS, grants and functions are **designed only**. No schema validation or security test has run; there is no evidence yet.
