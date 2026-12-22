# Phase 2 verification (22 Dec 2026)

Built: patient Today, Plan, Ask, Family, Profile; caregiver shared view. All records are fictional and per visitor.

## Executed and passed
- `python3 db/check_phase2.py`: care team, warning signs and report reply; one visit record for a double tap, status stays requested; date, type and child checks; coordinator sees the request, another visitor does not; staff and caregivers cannot write; consent withdraw and re-grant with version numbers, effective on the next read; symptom reports cannot be shared; question, cancel and contact choice; audit entries without question text; draft plan hidden from the patient; loss stops routine content and requests; reset restores records, contact choice and exact clock times.
- `python3 db/check_phase1.py`: all Phase 1 counts and isolation checks still pass.
- Browser at 390, 768 and 1280 px: all nine mothers, Ravi, three staff roles, direct links to patient pages as Ravi, refresh persistence, reset, no sideways scrolling.
- 81 unit tests, typecheck, build.

## Not done in this phase
- Symptom check button (“Tell us how you feel”): Phase 3.
- Priya and the article library: Phase 5. Ask saves questions only; no staff screen answers them yet.
- Baby record and loss support pathway: Phase 4. Hindi: Phase 5 (Profile shows English only).
- Coordinator confirmation of requested visits: Phase 3.
- Keyboard-only and screen-reader passes were not run; they are in Phase 6.
- Warning-sign text is the Part 2 article text as supplied; its record still says Needs clinical review.
