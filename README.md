# Manipal Maternity CARE Companion

A working demo of a companion app for pregnancy, birth, recovery after birth, newborn care and a
child's first 24 months. It shows how patients and a hospital care team could share one record
safely. Everything in it is fictional: the people, the records and the hospital contact details.

**Live app**: https://maternitycaree.lovable.app

## The five roles

Open the demo and pick who to view as. The choice is kept in the URL (`?as=p-asha`), so a reload
or a shared link opens the same person.

| Role           | Sample people       | What they can do                                                                                   |
| -------------- | ------------------- | -------------------------------------------------------------------------------------------------- |
| Patient        | Asha, Lakshmi       | See pregnancy week or weeks since birth, log symptoms, read the care plan, request appointments, manage consent |
| Caregiver      | Ravi                | See the care plan and appointment requests a patient agreed to share                               |
| Clinician      | Dr. Meera, Dr. Kiran | Triage symptom entries, record safety reviews, write and approve care plans, handle incidents      |
| Operations     | Neha                | Forward, confirm or decline appointment requests, finish follow-up tasks, track escalations        |
| Security admin | Sam, Priya          | Revoke access after a verification step, resolve incidents, read the audit trail                   |

## Safety design

- **Versioned consent.** Each sharing choice records the policy version agreed to and can be
  turned off at any time. Symptoms can't be logged, and caregivers see nothing, without it.
- **Two-clinician plan approval.** A care plan is published only after a clinician other than
  its author approves it.
- **Human-only triage.** Every symptom entry lands in a queue unassessed. The app never sets
  urgency; a clinician does. The patient is shown a fixed safety message with the emergency
  number (112), and the exact text shown is recorded.
- **Audit trail.** Consent, dating, triage, plans, appointments, incidents and access changes
  are all logged with who did it and when.
- **Sharing holds.** Reporting a wrong record or an unknown caregiver pauses sharing at once;
  lifting the hold needs a different person than the reporter.
- **AI assistant limits.** The Learn assistant is labelled as AI, gives general education only,
  and refuses to diagnose, judge urgency or name medicines.

## Stack

- TanStack Start (React 19, TanStack Router, Vite) with TypeScript in strict mode
- Tailwind CSS v4
- Lovable Cloud for accounts (`/auth`, `/account`)
- Lovable AI for the Learn assistant (`/api/public/learn-chat`)
- Vitest for the rule tests

The demo's rules live in `src/domain/` as plain TypeScript with no UI code, and are covered by
`src/test/demo-domain.test.ts`. Demo data is kept in browser memory only: it is never written to
browser storage or sent to a server, and it resets on reload. The one exception is the questions
typed into the Learn assistant, which are sent to the AI service and not stored.

## Run and test

You need [Bun](https://bun.sh) (or Node.js with npm).

```sh
git clone <this-repository-url>
cd <repository-name>
bun install
bun run dev        # start the app on http://localhost:8080
bun run test       # run the rule tests
bun run typecheck  # check types
bun run build      # production build
```

Accounts and the Learn assistant need the Lovable Cloud settings in `.env` and a
`LOVABLE_API_KEY`; the rest of the demo runs without them.

## Not for clinical use

This is a demonstration with synthetic data. It is not a medical device and not a substitute for
advice from a qualified clinician.
