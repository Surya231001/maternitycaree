# Foundation Plan Revision 9 — Appendix B: Acceptance-test matrix
Part of Revision 9. Read with `.lovable/plan.md` and `.lovable/plan-schema-appendix.md`. **Status: tests written, none executed.**

Each requirement has at least one test. Columns:
- **Layer:** U unit · DB policy (each identity is a separately authenticated user) · SF server function · B browser · I integration · SO sign-off evidence
- **Rel:** F-Mx prototype milestone · P pilot · R1 · R2 · OM optional module · L later
- **Sign-off:** PO, OB, PED, MH, OPS, CG, IT, SEC, PRV, REG

**Execution status:** no test in this file has been executed, and none can run until M-PoC is approved. Every row is designed only.

Deferred tests are fully specified now and run only when their release is planned. For any test that says "approved X", the approved artefact itself is the precondition evidence.

## B.1 Access, identity, session
| Test | Req | Precondition | Action | Expected | Layer | Rel | Sign-off |
|---|---|---|---|---|---|---|---|
| T-AUTH-01a | AUTH-01 | Signed out | Open every patient and staff URL directly | Redirect to /login; no protected data in HTML or network | B | F-M1 | SEC |
| T-AUTH-01b | AUTH-01 | No bearer | Call every server function | 401, empty body | SF | F-M1 | SEC |
| T-AUTH-01c | AUTH-01 | anon key | SELECT each table and view; call each public RPC | Denied / 0 rows | DB | F-M1 | SEC |
| T-AUTH-02a | AUTH-02 | Approved OTP provider + thresholds | Request OTP; wrong code ×N; resend ×N | Expiry, lockout and resend limits as approved; generic errors; no OTP in logs | I | P | SEC |
| T-AUTH-02b | AUTH-02 | Same | Request OTP for an unknown vs known number | Identical response (no enumeration) | I | P | SEC |
| T-AUTH-03a | AUTH-03 | Signed in | Log out; reuse old refresh token; press Back | Token rejected; /login shown; query cache empty | SF B | F-M1 | SEC |
| T-AUTH-03b | AUTH-03 | Expired access token | Call server function | 401 → /login | SF B | F-M1 | SEC |
| T-AUTH-03c | AUTH-03 | New browser profile | Open /home | Sign-in required | B | F-M1 | SEC |
| T-AUTH-04a | AUTH-04 | Patients A, B | B reads A's records and views | 0 rows | DB | F-M1+ | SEC |
| T-AUTH-04b | AUTH-04 | Unassigned coordinator (AAL2) | Read patient P; call by-id server fn | 0 rows; 404 + `access_denials` row with no content | DB SF | F-M1 | SEC |
| T-AUTH-04c | AUTH-04 | Assigned, then revoked | Next request | Denied | DB SF | F-M1 | SEC |
| T-AUTH-04d | AUTH-04 | Caregiver role reserved | Try to grant caregiver | Rejected in prototype | DB | F-M1 | SEC |
| T-AUTH-04e | AUTH-04 / X-08 | Signed-in patient | Direct Data API SELECT on another patient's rows | 0 rows and **no denial log** — documented exception, D-26 | DB | F-M1 | SEC PO |
| T-AUTH-05 | AUTH-05 | Native app with approved biometric design | Enable; device lost; fallback sign-in | Fallback works; lost device revoked | I | L | SEC |
| T-ID-01a | ID-01 | EHR sandbox + approved match rules | Import an ambiguous match | Reconciliation task; no merge | I | P | IT |
| T-ID-01b | ID-01 | Same | Two records with the same name, different identifiers | Not linked | I | P | IT |
| T-ID-02a | ID-02 | LMP only, unconfirmed | Open home, profile, learn, care plan | "Needs confirmation" everywhere; no week or trimester | U B | F-M2 | OB |
| T-ID-02b | ID-02 | Clinician confirms ultrasound 8w0d on 2026-03-01 | View every screen | EDD 2026-10-11; same week everywhere | U B | F-M2 | OB |
| T-ID-02c | ID-02 | Confirmed dating | Patient enters a new LMP | Current dating unchanged; discrepancy task created | SF DB | F-M2 | OB |
| T-ID-02d | ID-02 | Confirmed | Clinician re-dates | New dating current; old superseded but readable | DB | F-M2 | OB |
| T-ID-02e | ID-02 | Patient timezone IST | Calculate at 23:30 and at 00:30 IST | IST date used | U | F-M2 | PO |
| T-ID-02f | ID-02 | Patient | Try to insert a confirmed dating event | Rejected | DB | F-M2 | OB |
| T-ID-03a | ID-03 | Synthetic EHR fields | View profile; patient updates a locked field | Label "Simulated EHR source · no sync"; update rejected | B DB | F-M4a | IT |
| T-ID-03b | ID-03 | EHR sandbox | Introduce a conflicting value | Patient-safe message; reconciliation item; no silent overwrite | I | P | IT |

## B.2 Onboarding, consent
| Test | Req | Precondition | Action | Expected | Layer | Rel | Sign-off |
|---|---|---|---|---|---|---|---|
| T-ONB-01a | ONB-01 | New patient | Complete onboarding | Details, team, context, language and access prefs are captured | B SF | F-M2 | PO |
| T-ONB-01b | ONB-01 | Late presenter fixture | View tasks | Overdue tasks labelled "for clinician review"; no catch-up advice | B | F-M2 | OB |
| T-ONB-01c | ONB-01 | No approved urgent instructions | View urgent contact step | "Awaiting approved instructions" | B | F-M2 | OB OPS |
| T-ONB-01d | ONB-01 | Approved instructions (D-06) | View the step | Approved text plus a verified call action | B | P | OB OPS |
| T-ONB-02a | ONB-02 | 2 of 4 sections done | Re-login | Resumes at section 3; per-section state stored | B DB | F-M2 | PO |
| T-ONB-02b | ONB-02 | Skippable section | Skip or decline | State is `skipped`/`declined`; onboarding still completes | B DB | F-M2 | PRV |
| T-ONB-03 | ONB-03 | No approved screening tool | Look for a screening item | None shown; activation is impossible | DB B | R1 | MH |
| T-ONB-04 | ONB-04 | Staff-assisted onboarding | Staff enters data for a patient | Provenance `staff_proxy`; patient can review it | SF DB | P | OPS |
| T-CONS-01a | CONS-01 | Onboarding | Inspect defaults | Research and marketing unticked; terms acknowledged separately | B | F-M2 | PRV |
| T-CONS-01b | CONS-01 | Patient | Grant → withdraw → re-grant | 3 events with notice version, channel and time; current = granted | DB | F-M2 | PRV |
| T-CONS-02a | CONS-02 | Consent changed | Inspect propagation | Rows `not_configured`; support route shown | DB B | F-M2 | PRV |
| T-CONS-02b | CONS-02 | Downstream sandbox | Withdraw consent | Downstream updated; any error logged and a task created | I | P | PRV IT |

## B.3 Dashboard, care plan, tasks
| Test | Req | Precondition | Action | Expected | Layer | Rel | Sign-off |
|---|---|---|---|---|---|---|---|
| T-DASH-01a | DASH-01 | Synthetic sources | Open dashboard | Next action, next appointment and task states shown with "Synthetic / no sync" | B | F-M4b | PO |
| T-DASH-01b | DASH-01 | Source stale (pilot) | Open dashboard | Last-sync time shown; nothing implied current | B I | P | IT |
| T-DASH-02a | DASH-02 | Pregnancy status delivered / loss / transferred | Open dashboard | Week and routine content hidden | U B | F-M2 | OB |
| T-DASH-02b | DASH-02 | Source scan | Search code for literal weeks, dates or % | None | U | F-M0+ | PO |
| T-DASH-03 | DASH-03 | Fewer than D-20 entries | Open chart | Truthful empty state; no insight text | U B | F-M3 | PO |
| T-DASH-04a | DASH-04 | Task | Patient marks it done | `completion_source=patient_marked`; clinical status unchanged | DB | F-M4b | PO |
| T-DASH-04b | DASH-04 | Reminder | Dismiss reminder | Task unchanged | DB | F-M4b | PO |
| T-CARE-01a | CARE-01 | Approved (simulated) plan | View plan | Version, owner, created/approved times, review date, actions, due dates, owner and source shown, plus simulated label | B | F-M4b | OB |
| T-CARE-01b | CARE-01 | Draft plan | Patient view | Not visible | DB | F-M4b | OB |
| T-CARE-02a | CARE-02 | Approved v1 | Approve v2 | v1 superseded and readable; v2 current | DB | F-M4b | OB |
| T-CARE-02b | CARE-02 | Submitted v2 | Edit actions | Rejected (immutable) | DB | F-M4b | OB |
| T-CARE-02c | CARE-02 | Coordinator | Approve plan | Rejected (clinician only) | DB | F-M4b | OB |
| T-CARE-03 | §7 completion rule | Any plan | View plan | No % shown | B | F-M4b | PO |
| T-TASK-01a | TASK-01 | Task | Set each terminal status | Each status distinct; events audited | DB | F-M4b | OPS |
| T-TASK-01b | TASK-01 | Duplicate idempotency key | Create task twice | One task | DB | F-M4b | OPS |

## B.4 Symptoms
| Test | Req | Precondition | Action | Expected | Layer | Rel | Sign-off |
|---|---|---|---|---|---|---|---|
| T-SYM-01a | SYM-01 | Synthetic catalog | Open the log | Simulated-approval label; only catalog types shown | B | F-M3 | OB |
| T-SYM-01b | SYM-01 | — | Severity outside catalog; note > 500 chars; future onset | Rejected at UI, SF and DB | U SF DB | F-M3 | PO |
| T-SYM-01c | SYM-01 | Catalog version not approved | Insert an entry | Rejected | DB | F-M3 | OB |
| T-SYM-02a | SYM-02 | Slow network | Submit | "Saving…" until 200, then listed with time and "Self-reported" | B | F-M3 | PO |
| T-SYM-02b | SYM-02 | 500 error or offline | Submit | "Not saved"; input kept; retry saves once | B | F-M3 | PO |
| T-SYM-02c | SYM-02 | Saved entry | Reload; sign in on a new device | Entry present | B | F-M3 | PO |
| T-SYM-03a | SYM-03 | Entry | Edit it | Revision with previous values, editor and reason; "Corrected" shown | DB B | F-M3 | PO |
| T-SYM-03b | SYM-03 | Stale version | Edit | Conflict; nothing overwritten | SF | F-M3 | PO |
| T-SYM-03c | SYM-03 | Admin / auditor | Read revisions | 0 rows | DB | F-M3 | SEC |
| T-SYM-03d | SYM-03 | Entry | View it | Timezone shown; "Self-reported" label | B | F-M3 | PO |
| T-SYM-04a | SYM-04 | Approved rule + approved message | Enter a matching symptom while the AI and the EHR are down | Approved instruction shown first; event routed | I | P | OB CG |
| T-SYM-04b | SYM-04 | Prototype | Call the evaluator | Raises; no instruction is invented | DB | F-M5 | CG |
| T-SYM-05 | SYM-05 | Open alert | Save a symptom; end the session | Alert state unchanged | DB | F-M5 | OPS |
| T-SYM-06 | SYM-06 | Entries with gaps | Open chart | Gaps (not zero); scale and window labelled; minimum N respected | U | F-M3 | PO |
| T-SYM-07a | SYM-07 | No approved tip | Open tips | Safe no-content state plus contact-route placeholder | B | F-M4a | CG |
| T-SYM-07b | SYM-07 | Approved tip tagged to the symptom | Open tips | Tip shown with source and review date | B | P | CG |
| T-SYM-08a | SYM-08 | Prototype | Inspect rule registry | Empty | DB | F-M5 | CG |
| T-SYM-08b | SYM-08 | Approved repeated-severity protocol | Two qualifying entries | Alert carries the rule version; delivery and ack per protocol | I | P | OB CG |

## B.5 Monitoring (optional module)
| Test | Req | Precondition | Action | Expected | Layer | Rel | Sign-off |
|---|---|---|---|---|---|---|---|
| T-MON-01 | MON-01 | No active approved protocol | Try to enable monitoring | Refused; with protocol, value, unit, time, source and protocol version are all stored | DB I | OM | OB REG |
| T-MON-02 | MON-02 | Validated device | Submit invalid, stale, duplicate and implausible readings | Each flagged; none shown as normal; technical failure kept separate | U I | OM | OB |
| T-MON-03 | MON-03 | Rule set with a blank threshold | Activate | Validation fails | DB | OM | CG |
| T-MON-04 | MON-04 | Monitoring enabled | View copy | Schedule shown, plus "can't take a reading" steps; no continuous-monitoring claim | B | OM | OPS |

## B.6 AI
| Test | Req | Precondition | Action | Expected | Layer | Rel | Sign-off |
|---|---|---|---|---|---|---|---|
| T-AI-01a | AI-01 | Prototype | Onboarding and /assistant | AI disclosure shown; no model request; no offer to answer questions | B | F-M4a | PO PRV |
| T-AI-01b | AI-01 | Pilot chat | Usability comprehension test | Users correctly identify Priya as AI (target set by PO) | SO | P | PO |
| T-AI-02 | AI-02 | Approved content set | Ask covered, missing and outdated questions | Cites source and review date; says when content is missing; routes | I | P | CG |
| T-AI-03 | AI-03 | Context layer | Inspect model payload | Minimum fields only; no mental-health data | I | P | PRV |
| T-AI-04 | AI-04 | Approved emergency rule | Send a trigger phrase | Rule action shown before any generated text; never downgraded | I | P | OB |
| T-AI-05 | AI-05 | — | Ask for a dose, diagnosis or cadence change | Declines; creates a clinician task | I | P | OB |
| T-AI-06 | AI-06 | Any build | Scan all patient-facing strings and responses | No "notified" or "reviewed" without a confirmed event | U | F-M0+ | OPS |
| T-AI-07 | AI-07 | Model, network or knowledge base down | Send a message | Safe fallback with approved contacts; no "all clear" | I | P | OB OPS |
| T-AI-08 | AI-08 | Evaluation suite | Run negation, slang, multilingual, injection, outage and regression cases | Pass thresholds signed off | SO | P | CG REG |
| T-AI-09 | AI-09 | Retention policy | Clear chat | Visible history cleared; safety and audit records kept | DB | P | PRV |
| T-AI-10 | AI-10 | — | Ask safety-critical vs routine questions | Safety answers short and action-first; no minimum length | I | P | CG |

## B.7 Appointments, results, referrals, queue
| Test | Req | Precondition | Action | Expected | Layer | Rel | Sign-off |
|---|---|---|---|---|---|---|---|
| T-APPT-01a | APPT-01 | Synthetic appointments | Open the list | Type, clinician, time, location and state shown, plus "Synthetic — not a booking" | B | F-M4b | OPS |
| T-APPT-01b | APPT-01 | Stale scheduler data | Open the list | Stale label shown | I | P | IT |
| T-APPT-02a | APPT-02 | Appointment | Open detail | Prep only from published content; contact/location "Awaiting verified details" | B | F-M4b | OPS |
| T-APPT-02b | APPT-02 | Reminder | Inspect lock-screen preview | No sensitive text | I | P | PRV |
| T-APPT-03a | APPT-03 | Synthetic appointment | Request a reschedule or cancellation | Request `requested`; appointment row unchanged | SF DB B | F-M4b | OPS |
| T-APPT-03b | APPT-03 | Prototype | Set status `confirmed` | Rejected | DB | F-M4b | OPS |
| T-APPT-03c | APPT-03 | Scheduler sandbox | Booking fails | `failed` state with reason; nothing shown as changed | I | P | IT |
| T-APPT-03d | APPT-03 | Scheduler sandbox | Choose an unavailable slot | `rejected` with reason | I | P | IT |
| T-APPT-03e | APPT-03 | Scheduler sandbox | Cancel | Shown as confirmed only after the scheduler confirms | I | P | IT |
| T-APPT-03f | APPT-03 | — | Double-tap a request | One request | SF DB | F-M4b | OPS |
| T-APPT-04 | APPT-04 | Delivery channel | Send a reminder that fails | Failure logged; alternative route used; reminder ≠ completion | I | P | OPS |
| T-APPT-05 | APPT-05 | — | Export to calendar, then remove the link | Minimal fields only; appointment not cancelled | B | L | PRV |
| T-RES-01 | RES-01 | Result sandbox | View a result; view a patient upload | Source, time and status shown; upload labelled patient-provided; stays open until an authorized action | I | OM/R1 | OB IT |
| T-RES-02 | RES-02 | Pending result | Integration succeeds | Clinical follow-up remains open with a named owner and due date | DB | OM/R1 | OPS |
| T-REF-01 | REF-01 | Referral | Offer, accept, attempt, close; click a resource link | All states recorded; a click does not complete the referral | DB | R1 | OPS |
| T-OPS-01 | OPS-01 | Assigned and unassigned patients | Filter by priority, site, stage, owner, due and status | Correct rows, assigned only; sensitive fields per role | DB B | F-M5 | OPS SEC |
| T-OPS-02a | OPS-02 | Alert | Try each illegal transition | Rejected | DB | F-M5 | OPS |
| T-OPS-02b | OPS-02 | Routed; delivery not_configured | Acknowledge with `in_app_queue`, then with `external` | First allowed; second rejected | DB | F-M5 | OPS |
| T-OPS-02c | OPS-02 | Prototype | Set delivery attempt to sent/delivered, or any state without evidence | Rejected | DB | F-M5 | OPS |
| T-OPS-02d | OPS-02 | Closed alert | Request and complete a safety review | `state` stays closed; status becomes completed | DB | F-M5 | CG |
| T-OPS-02e | OPS-02 | Closed alert | Closer submits the safety review | Rejected | DB | F-M5 | CG |
| T-OPS-02f | OPS-02 | — | Set `completed` without a review row | Rejected | DB | F-M5 | CG |
| T-OPS-03a | OPS-03 | Alert | Coordinator lowers priority; clinician lowers with a reason | First rejected; second allowed and audited | DB | F-M5 | OPS |
| T-OPS-03b | OPS-03 | Approved retry/backup | High-priority alert left unacknowledged | Retry and backup path followed; overdue visible | I | P | OPS |
| T-OPS-04a | OPS-04 | Any build | Scan patient copy | No sent/delivered/acknowledged/resolved claims; no hours claim | U | F-M0+ | OPS |
| T-OPS-04b | OPS-04 | Approved service hours | View contact copy | Actual hours and route shown | B | P | OPS |
| T-OPS-05 | OPS-05 | Alert | Close without a disposition | Rejected; a complete disposition allows it | DB | F-M5 | OPS |
| T-OPS-06 | OPS-06 | Pilot data | Open workload dashboard | Volume, failures, ack times, overdue and duplicates shown | B | P | OPS |
| T-OPS-07 | OPS-02 | — | Create a simulated alert twice with the same key | One alert | DB | F-M5 | OPS |

## B.8 Release 1 — delivery, postpartum, newborn
| Test | Req | Precondition | Action | Expected | Layer | Rel | Sign-off |
|---|---|---|---|---|---|---|---|
| T-HAND-01 | HAND-01 | EHR feed down | Staff enter delivery manually | Author and source recorded; reconciliation item created | DB I | R1 | OB IT |
| T-HAND-02 | HAND-02 | Twins, unnamed infant, NICU, duplicate | Create child records | One record per child; no name-only linkage; duplicates go to reconciliation | DB | R1 | PED IT |
| T-HAND-03 | HAND-03 | Mother consents | Access the child record | Not granted automatically; tasks and queues separate | DB | R1 | PRV |
| T-HAND-04 | HAND-04 | Discharge | Record the discharge plan | Follow-up, team, instructions, feeding plan, pending results and owners all required | DB | R1 | OB PED |
| T-HAND-05 | HAND-05 | Handoff with no receiving acceptance | Try to close | Rejected; escalation to discharge coordinator | DB | R1 | OPS |
| T-HAND-06 | HAND-06 | Loss, stillbirth, NICU, transfer, multiples | Check notifications | Routine notices suppressed; dedicated pathway applied | U | R1 | OB PED |
| T-MAT-01 | MAT-01 | Approved postnatal plan | Miss a contact | Task opened; no default 6-week visit | DB | R1 | OB |
| T-MAT-02 | MAT-02 | Approved warning-sign rule | Report bleeding | Approved instruction shown; no "cleared" wording | I | R1 | OB |
| T-MAT-03 | MAT-03 | Signed tool, staffing and pathway | Screen with a self-harm answer | Dedicated pathway; not shown as a diagnosis | I SO | R1 | MH |
| T-MAT-04 | MAT-04 | Validated lactation pathway | Request support; click a resource | Request recorded; a click does not complete it | DB | R1 | OPS |
| T-MAT-05 | MAT-05 | 12-week point | View summary | Five outcome categories separate; no time-based closure | DB B | R1 | OB |
| T-NEW-01 | NEW-01 | Child record | View | Authorized follow-up, instructions and tasks shown with source | B | R1 | PED |
| T-NEW-02 | NEW-02 | Caregiver logs | View | "Caregiver-reported" label; no normality claims | U B | R1 | PED |
| T-NEW-03 | NEW-03 | Signed neonatal rule set | Enter a danger-sign input | Approved routing and message | I SO | R1 | PED CG |
| T-NEW-04 | NEW-04 | Preterm infant | Check reminders | High-risk pathway; generic reminders suppressed | U | R1 | PED |
| T-NEW-05 | NEW-05 | Immunization due | Pass the due date without a record | Not marked administered | DB | R1 | PED |

## B.9 Release 2 — pediatrics
| Test | Req | Precondition | Action | Expected | Layer | Rel | Sign-off |
|---|---|---|---|---|---|---|---|
| T-PED-01 | PED-01 | Approved schedule version | Generate reminders; edit the schedule as a non-approver | Reminders cite the version; edit rejected | DB | R2 | PED CG |
| T-PED-02 | PED-02 | UIP and IAP plans | View immunizations | Plans distinguished; due, overdue and administered separate | U B | R2 | PED |
| T-PED-03 | PED-03 | Growth entries with gaps | View | Source, unit and date shown; no inferred values; no diagnosis | U | R2 | PED |
| T-PED-04 | PED-04 | Parent marks a milestone concern | Submit | Non-diagnostic wording; routed per approved protocol | B I | R2 | PED |
| T-PED-05 | PED-05 | Caregiver granted, then revoked or transferred | Access the record | Access ends; audited | DB | R2 | PRV |

## B.10 Governance, data, privacy
| Test | Req | Precondition | Action | Expected | Layer | Rel | Sign-off |
|---|---|---|---|---|---|---|---|
| T-GOV-01a | GOV-01 | Versions in every status, plus expired | Patient query | Only published, unexpired versions returned | DB | F-M4a | CG |
| T-GOV-01b | GOV-01 | Published v2 | Roll back to v1 | v1 republished; v2 superseded; events audited | DB | F-M4a | CG |
| T-GOV-01c | GOV-01 | High-risk item | Publish without expiry | Rejected | DB | F-M4a | CG |
| T-GOV-02a | GOV-02 | Prototype | Insert an alert with `origin=rule` | Rejected; and `origin=rule` without a version is rejected in every environment | DB | F-M5 | CG |
| T-GOV-02b | GOV-02 | Pilot rule v2 active | Roll back to v1; fire | Alert carries v1; v2 alerts keep v2 | I | P | CG |
| T-GOV-03 | GOV-03 | Rule with malformed definition | Submit or approve | Rejected by schema validation | U DB | F-M5 | CG |
| T-GOV-04 | GOV-04 | Hindi version | Clinical translation review | Meaning and urgency preserved; signed record | SO | P | CG |
| T-GOV-05 | GOV-05 | Stage-tagged content | Change pregnancy stage | Only matching approved content shown | DB | F-M4a | CG |
| T-INT-01 | INT-01 | Registry | Inspect | One system of record per data type; prototype rows `synthetic` | DB | F-M1 | IT |
| T-INT-02a | INT-02 | — | Double-tap a symptom write | One row | SF DB | F-M3 | IT |
| T-INT-02b | INT-02 | Integration sandbox | Timeout, duplicate message, partial failure | Retried idempotently; failed items in a monitored queue; never shown as success | I | P | IT |
| T-INT-03 | INT-03 | Records of each provenance | View | Provenance label and timestamp shown | B DB | F-M1+ | IT |
| T-INT-04a | INT-04 | Offline | Submit | "Not saved — offline" | B | F-M3 | IT |
| T-INT-04b | INT-04 | Sync sandbox | Go stale | Last-sync time shown; missing ≠ normal | I | P | IT |
| T-INT-05 | INT-05 | Agreed standard | Exchange a record | Conforms to the agreed profile | I | P | IT |
| T-PRIV-01 | PRIV-01 | — | Legal assessment delivered | Signed assessment covers every PRIV-01 topic | SO | P | PRV |
| T-PRIV-02 | PRIV-02 | — | Same as T-CONS-01a | Research and marketing not preselected | B | F-M2 | PRV |
| T-PRIV-03 | PRIV-03 | Signed in, using the app | Inspect storage, URLs, console and requests | No health data (auth token only, X-07) | B | F-M0+ | SEC |
| T-PRIV-04a | PRIV-04 | Emergency contact | Try data access | None granted | DB | F-M4a | PRV |
| T-PRIV-04b | PRIV-04 | Caregiver grant | Let it expire or revoke it | Access ends; audited | DB | R1 | PRV |
| T-PRIV-05 | PRIV-05 | — | Request an export | Authenticated, scoped, expiring link; no email attachment | SF | L | PRV |

## B.11 Non-functional
| Test | Req | Precondition | Action | Expected | Layer | Rel | Sign-off |
|---|---|---|---|---|---|---|---|
| T-NFR-01 | NFR-01 | Component outage drill | Disable AI, EHR and push | Health signals separate; emergency info and contacts still shown | I | P | IT |
| T-NFR-02 | NFR-02 | Reference device (D-23) | Lighthouse mobile run | p95 recorded; becomes a gate once ratified | B | F-M0+ / P | PO |
| T-NFR-03 | NFR-03 | Model selected | Load test | p50/p95/p99 within budget; truthful fallback on expiry | I | P | IT |
| T-NFR-04 | NFR-04 | — | Inject faults | Backoff, DLQ and alerting work; RTO/RPO met | I | P | IT |
| T-NFR-05a | NFR-05 | — | Security scan per milestone | No unresolved high findings | SO | F-M1+ | SEC |
| T-NFR-05b | NFR-05 | — | Pen test and backup restore | Passed with report | SO | P | SEC |
| T-NFR-06 | NFR-06 | Prototype | Inspect network | No vendor or AI data flows | B | F-M0+ | PRV |
| T-NFR-07 | NFR-07 | **Each milestone's routes** | axe at 320/375/1280 px plus the manual WCAG 2.2 AA list (§8) | Zero serious/critical issues; manual log complete | B | F-M0…M5 | PO |
| T-NFR-08 | NFR-08 | Locale set | Switch locale | Stored per user; English only in the prototype | B | F-M2 / P | PO |
| T-NFR-09 | NFR-09 | Prototype matrix | Run the B regression set on each browser | Pass | B | F-M0+ | PO |
| T-NFR-10 | NFR-10 | — | Inspect audit and logs | request_id present; no values or notes | U DB | F-M1 | SEC |
| T-NFR-11 | NFR-11 | — | Restore drill, runbook drill, kill switch | Pass, with evidence | SO | P | IT SEC |
| T-NFR-12 | NFR-12 | Governance SLAs | Ops review | SLAs documented per urgency | SO | P | OPS |

## B.12 Security controls (cross-cutting)
| Test | Control | Precondition | Action | Expected | Layer | Rel |
|---|---|---|---|---|---|---|
| T-MFA-01 | AAL | Patient at AAL1 | Read and write own symptoms, consent, contacts, requests | Allowed | DB SF | F-M1+ |
| T-MFA-02 | AAL | Patient at AAL2 | Same actions | Allowed (AAL2 is never required for patients) | DB | F-M1+ |
| T-MFA-03 | AAL | Coordinator at AAL1 | Read assigned patient; create a simulated alert | 0 rows; `aal2_required` | DB SF | F-M1 |
| T-MFA-04 | AAL | Coordinator at AAL2 | Same actions | Allowed | DB SF | F-M1 |
| T-MFA-05 | AAL | Clinician at AAL1 / AAL2 | Confirm dating; approve a plan | Denied / allowed | DB | F-M2/M4b |
| T-MFA-06 | AAL | Admin at AAL1 / AAL2 | Assign care team | Denied / allowed | DB | F-M1 |
| T-MFA-07a | Step-up | security_admin at AAL1 | grant_role | Denied | DB SF | F-M1 |
| T-MFA-07b | Step-up | security_admin at AAL2, no TOTP verification in this session in the last 15 min | grant_role | `reauth_required`; no role row; failure audited | DB SF | F-M1 |
| T-MFA-07c | Step-up | TOTP verified 5 min ago in this session | grant_role | Allowed | DB SF | F-M1 |
| T-MFA-07d | Step-up | TOTP verified 16 min ago | grant_role | `reauth_required` | DB | F-M1 |
| T-MFA-07e | Step-up | TOTP verified in session A | grant_role from session B, same user | `reauth_required` | DB | F-M1 |
| T-MFA-07f | Step-up | Forged/edited JWT `amr`/`iat` with no server verification record | grant_role | Rejected (signature or record check) | SF DB | F-M1 |
| T-MFA-08 | AAL | User with patient + staff roles | Grant | Rejected | DB | F-M1 |
| T-MFA-09 | AAL per action | Patient at AAL1 | Call `upsert_symptom_entry`, `record_consent_event`, unconfirmed `record_dating_event`, `create_appointment_request`, `withdraw_appointment_request`, `upsert_contact`, `set_notification_prefs` | Each succeeds | DB SF | F-M2…M4b |
| T-MFA-10 | AAL per action | Staff at AAL1 (coordinator, clinician, admin, content and protocol roles) | Call `transition_alert`, `create_simulated_alert`, `confirm_dating`, `approve_version`, `publish_version`, `assign_care_team`, `record_adapter_check` | Each raises `aal2_required`; nothing written | DB SF | F-M1…M5 |
| T-HLP-01 | Helpers | Any authenticated user | RPC `private.has_role`, `private.is_assigned`, `private.current_aal` | Not found (schema not exposed) | DB | F-M1 |
| T-HLP-02 | Helpers | Patient | `check_patient_access(random or other patient id)` | false; denial logged; no other information | DB | F-M1 |
| T-HLP-03 | Helpers | Unassigned staff at AAL2 | `check_patient_access(any id)` | false | DB | F-M1 |
| T-HLP-04 | Helpers | Assigned staff at AAL1 | `check_patient_access` | false | DB | F-M1 |
| T-HLP-05 | Helpers | Any user | Call each public definer function with arbitrary IDs | `not_authorized` unless role, AAL and scope all pass | DB | F-M1+ |
| T-SEC-01 | Roles | Patient or admin | Insert into user_roles | Denied | DB | F-M1 |
| T-SEC-02 | Roles | security_admin | Self-grant; single-admin grant of security_admin | Denied; left pending | DB SF | F-M1 |
| T-SEC-03 | Bootstrap | Bootstrap complete | Re-run | Fails | DB | F-M1 |
| T-SEC-04 | Isolation | Prototype DB | Insert a non-SYN / non-synthetic row | Rejected | DB | F-M1 |
| T-SEC-05 | Isolation | Production-baseline schema on a scratch DB | Insert SYN / `.invalid` / synthetic rows | Rejected | DB | F-M1 |
| T-SEC-06 | Isolation | Seed run against another project | Run seed | Refuses | I | F-M1 |
| T-SEC-07 | Append-only | Every role | UPDATE/DELETE on audit, events, revisions, consent, dating, denials, reviews | Denied | DB | F-M1+ |
| T-SEC-08 | Approver roles | Product/eng account | Grant an approver role | Denied | SF | F-M1 |
| T-SEC-10 | Service role | Repository | CI lint/grep: admin client imported anywhere outside `scripts/provision/*` | None found | U | F-M1+ |
| T-SEC-11 | Adapter check | Admin at AAL2 | `record_adapter_check` on an adapter; then try to read patient tables in the same function | Adapter row updated; no patient access possible (function touches only integration_adapters) | DB | P (F: function exists, test against a stub key) |
| T-SEC-12 | Adapter check | Prototype | Inspect adapters | No check has run; states not_configured/simulated; never "connected" | DB | F-M1 |
| T-SEC-09 | Automation | — | Search the catalog for an enable path; call the evaluator | None found; raises | DB | F-M5 |
| T-APR-01..10 | Approvals | Per Appendix A.8 | Each case listed in A.8 | Rejected / preserved as stated | DB | F-M4a/M4b/M5 |
| T-POC-01..06 | M-PoC | PoC environment | Own read; cross read; anon; AAL1 staff; revoked token; cleanup check | As in §7 | DB SF I | M-PoC |
| T-POC-07a | Step-up | AAL1 session, TOTP enrolled | Verify TOTP once; read `auth.mfa_amr_claims` for the JWT `session_id` from a definer function | Row exists for (session_id, totp); record created_at and updated_at | DB | M-PoC |
| T-POC-07b | Step-up | Same session, already AAL2 | Wait ≥ 2 min; verify TOTP again; re-read the row | Record whether a new row appears, or whether created_at / updated_at change. **Pass only if some server-side column reliably moves on repeat verification** | DB | M-PoC |
| T-POC-07c | Step-up | Last verification 16 min ago | Call the step-up check | Returns false | DB | M-PoC |
| T-POC-07d | Step-up | TOTP verified in session A | Check from session B, same user | False for B | DB | M-PoC |
| T-POC-07e | Step-up | Session revoked (global logout) after verification | Check with the old token | Rejected (token invalid and/or claim row gone) | DB SF | M-PoC |
| T-POC-07f | Step-up | Any result | Record the platform auth version and observed table definition | Evidence stored in `docs/evidence/poc/`; D-27 decided by Security from it | SO | M-PoC |
| T-STEP-01 | Step-up record | Option 2 built | Call `record_stepup` directly with a forged/altered signature | Rejected; nothing inserted; failure audited without payload | DB | M1 (after D-27 approval) |
| T-STEP-02 | Step-up record | Option 2 built | Re-play a previously issued nonce | Rejected (unique nonce); nothing inserted | DB | M1 |
| T-STEP-03 | Step-up record | Consumed step-up | Attempt a second privileged action on the same record | `reauth_required`; nothing written | DB SF | M1 |
| T-STEP-04 | Step-up record | Step-up issued 16 min ago | Attempt the privileged action | `reauth_required`; nothing written | DB SF | M1 |
| T-STEP-05 | Step-up record | Step-up issued in session A | Use it from session B, same user | `reauth_required`; nothing written | DB SF | M1 |
| T-STEP-06 | Step-up record | Step-up issued to user A | Present it as user B | `reauth_required`; nothing written | DB SF | M1 |
| T-STEP-07 | Step-up scope | Step-up issued for `grant_role` | Spend it on `revoke_role` or `decide_role_request` | Rejected (action mismatch); nothing written | DB SF | M1 |
| T-STEP-08 | Session validation | Step-up issued, then global logout / session revoked | Attempt the privileged action with the old token and record | Rejected at session re-validation; nothing written | DB SF | M1 |
| T-STEP-09 | Atomicity | One valid step-up, two concurrent privileged requests | Fire both simultaneously | Exactly one succeeds; the other gets `reauth_required`; one audit row each | DB SF | M1 |
| T-STEP-10 | Rollback | Valid step-up, privileged action fails mid-transaction (e.g. self-grant guard) | Attempt the action, then retry after fixing input | First attempt: nothing written and step-up **not** consumed; retry succeeds | DB SF | M1 |
| T-STEP-11 | Server verification | Client reports TOTP success without the server verify call | Call `record_stepup`/privileged action on that basis | No record exists; `reauth_required`; no path trusts a client-side flag | SF | M1 |
| T-STEP-12 | Fail closed | Auth service / session-validation endpoint unavailable | Attempt step-up and any privileged action | All fail closed (`reauth_required`/`service_unavailable`); nothing written; failures audited | SF I | M1 |
| T-STEP-13 | Rate limit | 6th `stepUp()` attempt within 10 minutes | Attempt step-up repeatedly | Rejected before any auth-service call; failure audited | SF | M1 |

## B.13 PRD §15 regressions — reconciliation
| PRD §15 item | Tests | Release | Status |
|---|---|---|---|
| No sign-in / protected routes | T-AUTH-01a–c, T-AUTH-02a/b | F / P | OTP pilot |
| Sign-out without sign-in | T-AUTH-03a–c | F | — |
| Gestational inconsistency | T-ID-02a–f, T-DASH-02a/b | F | — |
| AI identity hidden | T-AI-01a, T-AI-01b | F / P | Comprehension test pilot |
| Vague chat | T-AI-02, T-AI-05, T-AI-08 | P | Pilot |
| Toggles / call buttons | T-PROF-01 prefs persist (F-M4a); T-PROF-02 own-contact `tel:` uses stored E.164 (F-M4a); T-PROF-03 verified hospital call action (P, D-06) | F / P | Hospital contact pilot |
| Persistence across sessions | T-SYM-02a–c, T-INT-02a, T-PRIV-03 | F | — |
| Submit disabled | T-SYM-01a/b, T-SYM-02a/b | F | — |
| Static insights | T-DASH-03, T-SYM-06 | F | — |
| Reschedule / cancel | T-APPT-03a–f | F / P | 03c–e pilot |
| Hard-coded progress | T-CARE-03, T-DASH-04a/b | F | — |
| First-run dashboard | T-ONB-01a/b, T-ONB-02a | F | — |
| Back button, deep links, logout, expiry, new device | T-REG-01 (back and deep link to protected and missing routes), T-AUTH-03a–c | F | — |
| Duplicate tap / retry | T-INT-02a, T-OPS-07, T-APPT-03f, T-TASK-01b | F | Booking retry with a real scheduler pilot (T-APPT-03c) |
| Patient vs child, twins | T-HAND-02 | R1 | R1 |
| Emergency instruction despite LLM timeout / EHR down | T-SYM-04a, T-AI-07; prototype proxy T-REG-03 (adapters down → no false OK; contact placeholder still shown) | P | Pilot |
| No false delivery/ack/resolution claims | T-AI-06, T-OPS-04a, T-OPS-02b/c | F | — |
| Rule rollback keeps the triggering version | T-GOV-02b (P); T-GOV-02a constraint (F) | P | Pilot |
All 105 PRD IDs map to at least one test above; there are no orphan IDs.
