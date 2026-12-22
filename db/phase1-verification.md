# Phase 1 verification

## Stored starting counts

Private counts are per visitor space. Reference counts are shared. Tables use the `cc_` prefix to preserve existing account tables.

| Table | Rows |
|---|---:|
| sandboxes | 1 per visitor, plus 1 shared seed template |
| demo_sessions | 1 per visitor |
| profiles | 15 |
| user_roles | 15 |
| pregnancies | 9 |
| birth_events | 3 |
| children | 3 |
| care_assignments | 36 |
| care_links | 1 |
| consents | 4 |
| care_plans | 11 |
| care_steps | 70 |
| appointments | 8 |
| results | 0 |
| saved_questions | 0 |
| symptom_reports | 6 |
| alerts | 6 |
| alert_events | 15 |
| tasks | 7 |
| contact_attempts | 1 |
| notifications | 0 |
| child_vaccinations | 75 |
| growth_entries | 4 |
| feeding_logs | 0 |
| milestone_observations | 0 |
| ai_messages | 0 |
| audit_log | 289 |
| product_events | 0 |
| care_step_templates | 16 |
| symptom_catalog | 39 |
| safety_rules | 48 |
| vaccine_schedule | 25 |
| milestones | 8 |
| articles | 12 |
| message_templates | 14 |
| clinic_settings | 1 |

## Executed checks

- All 34 seed-data counts matched real database RPC results, both at creation and after reset.
- All 15 personas switch successfully. Invalid personas and unknown capabilities are rejected.
- Separate visitor capabilities do not share active people or records.
- Direct public reads of profiles, reports, sessions and audit were denied.
- Ravi sees two Asha visits and eight plan steps, without reports or alerts.
- Coordinators and admins receive no symptom reports; alert outcomes and audit payloads are removed.
- Meenakshi has a draft plan. Anjali has no routine steps.
- Browser: landing, refresh persistence, switch persistence, reset, 15 people, legacy URLs,
  both real-call confirmation dialogs, separate browser visitors and 390/768/1440 widths passed.
- 67 unit tests passed. Platform type validation passed. Production build passed.
- Independent review found an entry-parameter switch-back bug; fixed and exercised in the browser.
- Database query confirmed 48 rules and zero active rules.

## Not completed or not independently exercised

- Full WCAG 2.2 AA and assistive-technology audit wait for Phase 6; no certification claim.
- Seven-day elapsed expiry and hourly cleanup were configured, not time-travel exercised.
- Google sign-in and account saving were preserved but not retested in this phase.
- No actual telephone call, notification delivery or clinical response was performed.
- Draft rules are not active. No clinical readiness or reviewer approval is claimed.
- No clinical source URLs, review dates, result rows, feeding logs, milestone observations or AI
  conversations were invented where Part 2 supplied none.
- Dates for visits without a supplied time use a storage time of 09:00 IST; the foundation shows
  the date only. This is not a confirmed appointment time.
- The full later-phase apps are not part of Phase 1; legacy demos redirect rather than showing
  conflicting in-memory records.

## Phase 1 implementation choices

- Private guest capability sessions replace anonymous Auth accounts; anonymous sign-ups are not enabled.
- A separate `cc_*` namespace preserves existing sign-in profiles and roles.
- Unknown reference sources/review dates remain NULL; rules remain Draft, articles need review.
- Contact and emergency calling are visible actions; emergency calls require explicit confirmation.
- Disclosure stays only in About, as previously chosen, not repeated in the supplied footer.
