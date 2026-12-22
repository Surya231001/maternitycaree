import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { field, template } from "@/domain/care-foundation";
import {
  SHARE_CATEGORIES,
  ageLabel,
  firstName,
  formatDay,
  isShared,
  istDate,
} from "@/domain/care-view";
import { demoHead } from "@/lib/demo-head";
import { PatientOnly } from "@/components/care/PatientOnly";
import { SAVE_ERROR, useCare } from "@/components/care/space";
import { EmptyNote, Eyebrow, Section } from "@/components/care/bits";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/demo/family")({
  head: demoHead("Family", "Choose what a family member can see, and change it at any time."),
  component: () => (
    <PatientOnly>
      <Family />
    </PatientOnly>
  ),
});

function Family() {
  const { space: s, change, saving } = useCare();
  const today = s.today || istDate(new Date());
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState("");
  const links = s.care_links.filter((l) => field(l, "status") === "active");
  const set = async (granteeId: string, name: string, category: string, granted: boolean) => {
    setNotice("");
    setFailed("");
    try {
      await change({
        action: "set_sharing",
        grantee_id: granteeId,
        category: category as "visits" | "care_plan" | "warning_signs",
        granted,
      });
      const withdraw = template(s, "withdraw");
      setNotice(
        granted
          ? `${name} can see this now.`
          : `${name} will stop seeing this now. ${withdraw.body || "You can share it again anytime."}`,
      );
    } catch {
      setFailed(SAVE_ERROR);
    }
  };
  return (
    <>
      <section className="py-7">
        <Eyebrow>Family</Eyebrow>
        <h1 className="mt-3 text-3xl leading-tight sm:text-4xl">You choose what family sees.</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          Changes apply straight away. Symptom reports stay between you and your care team.
        </p>
        <p role="status" className="mt-4 min-h-6 font-semibold text-primary">
          {notice}
        </p>
        {failed && (
          <p role="alert" className="text-destructive">
            {failed}
          </p>
        )}
      </section>

      {links.length === 0 && (
        <Section title="Sharing">
          <EmptyNote>No family member is linked to your care.</EmptyNote>
        </Section>
      )}
      {links.map((link) => {
        const id = field(link, "caregiver_id");
        const name = firstName(field(link, "caregiver_name"));
        return (
          <Section
            key={field(link, "id")}
            title={`${field(link, "caregiver_name")}, your ${field(link, "relationship")}`}
          >
            <ul className="divide-y divide-border">
              {SHARE_CATEGORIES.map((c) => {
                const on = isShared(s.consents, s.activeId, id, c.id);
                const consent = s.consents.find(
                  (x) => field(x, "grantee_id") === id && field(x, "category") === c.id,
                );
                const changed = consent ? field(consent, on ? "granted_at" : "withdrawn_at") : "";
                return (
                  <li
                    key={c.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-4"
                  >
                    <div className="min-w-0">
                      <p id={`share-${c.id}`} className="text-lg font-semibold">
                        {c.label}
                      </p>
                      <p className="text-muted-foreground">{c.detail}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {on ? `${name} can see this` : `${name} can’t see this`}
                        {changed ? ` · since ${formatDay(istDate(changed))}` : ""}
                        {consent ? ` · version ${String(consent["version"])}` : ""}
                      </p>
                    </div>
                    <span className="grid size-11 place-items-center">
                      <Switch
                        aria-labelledby={`share-${c.id}`}
                        checked={on}
                        disabled={saving}
                        onCheckedChange={(next) => set(id, name, c.id, next)}
                      />
                    </span>
                  </li>
                );
              })}
              <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-4">
                <div className="min-w-0">
                  <p className="text-lg font-semibold">Symptom reports</p>
                  <p className="text-muted-foreground">
                    Not shared. Only you and your care team see what you report.
                  </p>
                </div>
                <Lock size={20} className="mx-3 text-muted-foreground" aria-hidden="true" />
              </li>
            </ul>
          </Section>
        );
      })}

      {s.children.length > 0 && (
        <Section title="Your children">
          <ul className="divide-y divide-border">
            {s.children.map((c) => (
              <li key={field(c, "id")} className="py-4">
                <p className="text-lg font-semibold">{field(c, "name")}</p>
                <p className="text-muted-foreground">
                  Born {formatDay(field(c, "birth_date"))} ·{" "}
                  {ageLabel(field(c, "birth_date"), today)}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
