# Roadmap

- [x] Finish M0 error-boundary crash fix (root cause: router hooks in root error/404 fallbacks)
- [x] Add sign-up and login with Lovable Cloud; persist per-user data across sessions (user request 08:44 UTC)
  - Done: email/password + Google + Lovable sign-in at /auth; profiles + user_roles tables with trigger; /account page; RLS verified per-user
  - Note: user chose "Profile + role"; roles are read-only for users (default `patient`); care_team/admin provisioning still awaits plan governance decisions (D-19, genesis security-admin process)
- [ ] Open plan decisions unchanged: D-01 (revised workflow v1.0 not attached), D-16 (Option A), D-19 (M-PoC agreement), D-27 (step-up design) — no further milestones started
