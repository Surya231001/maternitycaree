# CARE Companion rebuild

- [x] Phase 1: design system and landing; private persistent visitor spaces; database and access; exact Part 2 seeds; reset, expiry and verification.
- [x] Phase 2: patient Today, Plan, Ask, Family and Profile; caregiver shared view; visit requests, saved questions, sharing switches and contact choice stored per visitor.
- [ ] Phase 3: symptom check (“Tell us how you feel”), clinician queue and coordinator board — waits for “continue” and clinical rule approval.
- [ ] Phase 4: birth handover, baby record and loss pathway — waits for phase approval.
- [ ] Phase 5: Priya, articles, admin, Impact and Hindi structure — waits for phase approval.
- [ ] Phase 6: full test and polish — waits for phase approval.

Clinical safety: Part 2 rules are Draft; articles need clinical review. Neither is clinically approved.
Existing email/Google sign-in and account remain available by URL; existing auth tables must not be overwritten.

Phase 1 evidence and row counts: `db/phase1-verification.md`. Full accessibility audit, seven-day elapsed cleanup and preserved account flow have not been independently exercised.

Phase 2 evidence: `db/check_phase2.py` (stored rules) and `db/phase2-verification.md`. Left for later phases: symptom button, Priya, article library, baby record, Hindi, staff screens for saved questions and visit confirmation.
