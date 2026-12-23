# CARE Companion rebuild

- [x] Phase 1: design system and landing; private persistent visitor spaces; database and access; exact Part 2 seeds; reset, expiry and verification.
- [x] Phase 2: patient Today, Plan, Ask, Family and Profile; caregiver shared view; visit requests, saved questions, sharing switches and contact choice stored per visitor.
- [x] Phase 3: symptom check with the seeded rules running in the demo, clinician queue and patients tab, coordinator board, admin audit, rule versions and content status; owner data fixes A–G (22 Dec 2026).
- [x] Final build (22 Dec 2026): queue fix (Waiting / Answered / Closed), Lakshmi and the Baby page, birth handover and loss, Impact page, Ask with stage articles and Priya the AI guide.
- [x] Health depth: health record with trends, sourced reading rules, follow-up questions in the symptom check, doctor's evidence view, risk-based plan changes with second-clinician approval, answers to saved questions. Evidence: `db/check_health.py`.
- [x] Clear first visit: product requirements, new first page, guided story, one question per page; AI guide, feed counter, milestones and old screens removed. Evidence: `db/check_story.py`.
- [x] The hospital’s day: doctors, theatres and clinics in one view, affected visits with new times she chooses, birth plans, and results by reason for leaving. Evidence: `db/check_day.py`.
- [x] The story follows one saved visit to a birth plan. Symptom reports moved to the second release. Evidence: `db/check_story.py`.
- [x] Birth plans show what is still owed: next visit, written cost estimate, the baby’s checks. Results compare the gain with the price. Evidence: `db/check_day.py`.
- [x] Safe to move: the hospital’s rule marks who must be seen today, only a doctor can agree to wait, and an unwell mother goes to a doctor. Results count mothers, not only visits. Evidence: `db/check_safe_move.py`.
- [x] Risk at any week, a named backup for the day, the same warning signs on every call and message (English and Hindi), and numbered rule versions. Evidence: `db/check_safe_move.py`.
- [x] Four users on one shared day, an eight-step story through all of them, and booking by the mother. Evidence: `db/check_shared_day.py`, `db/check_booking.py`.
- [x] Triage from how she feels, in ticks or her own words, with no machine. Evidence: `db/check_feelings.py`.
- [x] One list of visits for every screen. Evidence: `db/check_same_visits.py`.
- [x] A report opened but not answered still counts as late; visitors can call four functions only. Evidence: `db/check_late_replies.py`.
- [x] Import today’s visits from a CSV or Excel sheet (care coordinator only), so no visit is typed twice: matched only when the name fits and the phones agree or one is missing, otherwise she picks; a change only when she ticks it, safe to resend, one line in "What happened today". Migration 0029, live 24 Dec 2026. Evidence: `db/check_import.py` on the local test copy.
- [ ] Next: a screen where the hospital’s doctors approve a rule version; voice notes of the warning signs; more languages.
- [ ] Next: doctors move a planned date with a stated reason; a weekly list of plan changes for the owner; tell a doctor when a mother of 36 weeks or more can’t be reached the same day.
- [ ] Next: send the two new times by WhatsApp; show when a day line was last changed; measure waiting time.
- [ ] Next: first six weeks (recovery, feeding, mood check-ins); Hindi and Kannada; follow-up questions for newborn symptoms.
- [ ] Before real use: clinician review of every rule, question and article; real sign-in for staff and patients; approval of a first published plan version on screen.

Clinical safety: Part 2 rules are Draft; articles need clinical review. Neither is clinically approved.
Existing email/Google sign-in and account remain available by URL; existing auth tables must not be overwritten.

Phase 1 evidence and row counts: `db/phase1-verification.md`. Full accessibility audit, seven-day elapsed cleanup and preserved account flow have not been independently exercised.

Phase 2 evidence: `db/check_phase2.py` (stored rules) and `db/phase2-verification.md`. Left for later phases: symptom button, Priya, article library, baby record, Hindi, staff screens for saved questions and visit confirmation.

Phase 3 evidence: eight-step journey passed in the browser (symptom → queue → Seen → Answered → follow-up done → visit confirmed → consent withdrawn → refresh/reset). Not started: Phase 4. Not run: keyboard and screen-reader passes; independent code review of Phase 3.

Final build evidence: browser run passed urgent report to closure, Lakshmi's baby page at 390px, twin birth for Kavya with handover accepted, Impact totals changing after a task, Ravi blocked from patient pages, refresh and reset, plus the loss pathway. Not run: keyboard and screen-reader passes; independent code review.
