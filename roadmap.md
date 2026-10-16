# Roadmap

- [x] Finish M0 error-boundary crash fix (root cause: router hooks in root error/404 fallbacks)
- [x] Add sign-up and login with Lovable Cloud; persist per-user data across sessions (user request 08:44 UTC)
  - Done: email/password + Google + Lovable sign-in at /auth; profiles + user_roles tables with trigger; /account page; RLS verified per-user
  - Note: user chose "Profile + role"; roles are read-only for users (default `patient`); care_team/admin provisioning still awaits plan governance decisions (D-19, genesis security-admin process)
- [x] D-16 (Option A prototype scope) approved by user 16 Oct 2026; recorded in plan §2, §6.3, §12
- [x] D-01 trace rerun 16 Oct 2026 (workflow v1.0 received and fully read): 4 findings W-01–W-04 recorded in plan §6.4; D-01 closes when PO dispositions them
- [ ] Open plan decisions: D-01 (PO disposition of W-01–W-04), D-17 (security-admin provisioning, needs SEC), D-19 (M-PoC agreement), D-27 (step-up design, needs SEC) — M1 still blocked; no further milestones started
