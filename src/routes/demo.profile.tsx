import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { field } from "@/domain/care-foundation";
import { CONTACT_CHOICES, SHARE_CATEGORIES, firstName, isShared } from "@/domain/care-view";
import { demoHead } from "@/lib/demo-head";
import { PatientOnly } from "@/components/care/PatientOnly";
import { SAVE_ERROR, useCare } from "@/components/care/space";
import { EmptyNote, Eyebrow, Section } from "@/components/care/bits";
import { CareHelp } from "@/components/CareHelp";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

export const Route = createFileRoute("/demo/profile")({
  head: demoHead("Profile", "Your sharing choices, how we reach you, and help."),
  component: () => (
    <PatientOnly>
      <Profile />
    </PatientOnly>
  ),
});

function Profile() {
  const { space: s, change, saving } = useCare();
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState("");
  const me = s.profiles.find((p) => field(p, "id") === s.activeId);
  const contact = me ? field(me, "contact_preference") : "app";
  const links = s.care_links.filter((l) => field(l, "status") === "active");
  const setContact = async (value: string) => {
    const choice = CONTACT_CHOICES.find((c) => c.value === value);
    if (!choice) return;
    setNotice("");
    setFailed("");
    try {
      await change({ action: "set_contact", value: choice.value });
      setNotice(`Saved. We’ll reach you by: ${choice.label.toLowerCase()}.`);
    } catch {
      setFailed(SAVE_ERROR);
    }
  };
  return (
    <>
      <section className="py-7">
        <Eyebrow>Profile</Eyebrow>
        <h1 className="mt-3 text-3xl leading-tight sm:text-4xl">
          {me ? field(me, "full_name") : "Your profile"}
        </h1>
        <p className="mt-3 text-lg text-muted-foreground">Language: English</p>
      </section>

      <Section title="How we reach you">
        <RadioGroup
          value={contact}
          onValueChange={setContact}
          disabled={saving}
          aria-label="How we reach you"
          className="grid gap-1"
        >
          {CONTACT_CHOICES.map((c) => (
            <div key={c.value} className="flex min-h-11 items-center gap-3">
              <RadioGroupItem id={`contact-${c.value}`} value={c.value} />
              <Label htmlFor={`contact-${c.value}`} className="py-2 text-base">
                {c.label}
              </Label>
            </div>
          ))}
        </RadioGroup>
        <p role="status" className="mt-2 min-h-6 font-semibold text-primary">
          {notice}
        </p>
        {failed && (
          <p role="alert" className="text-destructive">
            {failed}
          </p>
        )}
      </Section>

      <Section title="Messages">
        {s.notifications.length === 0 ? (
          <EmptyNote>No messages yet.</EmptyNote>
        ) : (
          <ul className="divide-y divide-border">
            {s.notifications.map((n) => (
              <li key={field(n, "id")} className="py-3">
                {field(n, "message_key")} · {field(n, "status")}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        title="Sharing and consent"
        aside={
          <Link to="/demo/family" search={{}} className="font-semibold text-primary underline">
            Change sharing
          </Link>
        }
      >
        {links.length === 0 ? (
          <EmptyNote>You aren’t sharing your care with anyone.</EmptyNote>
        ) : (
          links.map((link) => {
            const id = field(link, "caregiver_id");
            const on = SHARE_CATEGORIES.filter((c) => isShared(s.consents, s.activeId, id, c.id));
            return (
              <p key={field(link, "id")} className="text-lg">
                {on.length === 0
                  ? `${firstName(field(link, "caregiver_name"))} can’t see any of your care.`
                  : `${firstName(field(link, "caregiver_name"))} can see: ${on
                      .map((c) => c.label.toLowerCase())
                      .join(", ")}.`}
              </p>
            );
          })
        )}
      </Section>

      <Section title="Help">
        <p className="text-lg font-semibold">{field(s.clinic, "name")}</p>
        <p className="text-muted-foreground">
          {field(s.clinic, "opening_days")} · {field(s.clinic, "opening_time").slice(0, 5)}–
          {field(s.clinic, "closing_time").slice(0, 5)}
        </p>
        <div className="mt-4">
          <CareHelp />
        </div>
      </Section>
    </>
  );
}
