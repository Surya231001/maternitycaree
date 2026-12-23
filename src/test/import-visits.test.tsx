import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { careSpaceSchema, type CareSpace, type CareWrite } from "@/domain/care-foundation";
import { CareContext } from "@/components/care/space";
import { ImportVisits } from "@/components/care/ImportVisits";
import { setStory } from "@/lib/story";

const doctor = (id: string, name: string, state = "available") => ({
  id,
  kind: "doctor",
  name,
  staff_id: null,
  place_id: "clinic-main",
  state,
  from: null,
  until: null,
  theatre_id: null,
  note: "",
  updated_by: null,
  updated_at: null,
});
const visit = (id: string, name: string, doctor_id: string, time: string, state = "booked") => ({
  id,
  patient_id: null,
  name,
  phone_only: false,
  kind: "Visit",
  doctor_id,
  time,
  first_time: time,
  state,
  offers: [],
  reason: "",
});
const space = (role = "coordinator", more: Record<string, unknown> = {}): CareSpace =>
  careSpaceSchema.parse({
    activeId: "neha",
    role,
    expiresAt: "2026-12-29T00:00:00Z",
    personas: [],
    counts: {},
    clinic: {},
    profiles: [],
    pregnancies: [],
    children: [],
    care_plans: [],
    care_steps: [],
    appointments: [],
    symptom_reports: [],
    alerts: [],
    tasks: [],
    consents: [],
    audit_log: [],
    day: {
      date: "2026-12-23",
      status: [
        { ...doctor("clinic-main", "Antenatal clinic", "open"), kind: "clinic", place_id: null },
        doctor("doc-meera", "Dr. Meera Iyer"),
        doctor("doc-kiran", "Dr. Kiran Shetty"),
        doctor("doc-latha", "Dr. Latha Menon", "on_leave"),
      ],
      visits: [visit("day-pooja", "Pooja Hegde", "doc-meera", "12:00")],
    },
    ...more,
  });
const SHEET = [
  "Time,Mother,Phone,Visit type,Doctor",
  "9:00 AM,Farah Khan,,Routine visit,Dr. Kiran Shetty",
  "11:30 AM,Ritu Sharma,90000 00002,Follow-up visit,Dr. Meera Iyer",
  "1:30 PM,Pooja Hegde,,36-week visit,Dr. Meera Iyer",
  "2:00 PM,Kamala Shetty,90000 00004,30-week visit,Dr. Latha Menon",
  "3:30 PM,Bhavna Joshi,90000 00005,Routine visit,Dr. Kiran Shetty",
  "8:30 AM,Nirmala Gowda,90000 00006,Routine visit,Dr. Meera Iyer",
].join("\n");
/** Answers like cc_ops does for the template sheet. */
const groupFor = (name: string) =>
  ({
    "Farah Khan": {
      group: "pick",
      candidates: [
        { who: "p:farah", patient_id: "farah", name: "Farah Khan", place: { group: "new" } },
        { who: "p:farah2", patient_id: "farah2", name: "Farah Khan", place: { group: "new" } },
      ],
    },
    "Ritu Sharma": { group: "same", patient_id: "ritu", name: "Ritu Sharma" },
    "R. Sharma": {
      group: "pick",
      candidates: [
        {
          who: "p:ritu",
          patient_id: "ritu",
          name: "Ritu Sharma",
          why: "phone",
          place: {
            group: "different",
            name: "Ritu Sharma",
            visit: { id: "day-ritu", doctor_id: "doc-meera", time: "11:30" },
          },
        },
      ],
      if_new: { group: "new" },
    },
    "Meena  rai": { group: "same", patient_id: "meena", name: "Meena Rai" },
    "Pooja Hegde": {
      group: "different",
      visit: { id: "day-pooja", doctor_id: "doc-meera", time: "12:00" },
    },
  })[name] ?? { group: "new", patient_id: null };
const setup = (role = "coordinator", lost = 0) => {
  let failures = lost;
  const sent: CareWrite[] = [];
  const change = vi.fn(async (input: CareWrite) => {
    sent.push(input);
    if (input.action === "day_import_check")
      return space(role, {
        import: { rows: input.rows.map((r) => ({ key: r.key, ...groupFor(r.name) })) },
      });
    if (input.action === "day_import" && failures > 0) {
      // Saved, but the answer never arrived.
      failures--;
      throw new Error("lost");
    }
    if (input.action === "day_import")
      return space(role, {
        imported: {
          added: input.rows.filter((r) => !r.change).length,
          changed: input.rows.filter((r) => r.change).length,
          skipped: 0,
          refused: 0,
        },
      });
    return space(role);
  });
  render(
    <CareContext.Provider value={{ space: space(role), change, saving: false }}>
      <ImportVisits />
    </CareContext.Provider>,
  );
  return { sent, change };
};
const upload = (text: string | Uint8Array<ArrayBuffer>, name = "visits.csv") => {
  fireEvent.click(screen.getByRole("button", { name: "Import today’s visits" }));
  fireEvent.change(screen.getByLabelText("Visit sheet (CSV or Excel)"), {
    target: { files: [new File([text], name)] },
  });
};

describe("Import today's visits", () => {
  it("shows the four groups with their counts and adds nothing yet", async () => {
    const { sent } = setup();
    upload(SHEET);
    expect(await screen.findByRole("heading", { name: "New · 3" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Time or doctor is different · 1" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Already on the board · 1" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Can’t add · 1" })).toBeInTheDocument();
    expect(screen.getByText(/Time must be between 9:00 and 4:30/)).toBeInTheDocument();
    expect(sent.map((s) => s.action)).toEqual(["day_import_check"]);
  });
  it("reads an Excel file the same way", async () => {
    setup();
    upload(new Uint8Array(readFileSync("src/test/fixtures/visits.xlsx")), "visits.xlsx");
    expect(await screen.findByRole("heading", { name: "New · 3" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Can’t add · 1" })).toBeInTheDocument();
  });
  it("marks a mother who is not registered", async () => {
    setup();
    upload(SHEET);
    await screen.findByRole("heading", { name: "New · 3" });
    expect(screen.getAllByText("Not registered")).toHaveLength(2);
  });
  it("shows old and new for a different visit, and adds it only when ticked", async () => {
    setup();
    upload(SHEET);
    await screen.findByRole("heading", { name: "New · 3" });
    expect(screen.getByText("Now 12:00 pm, Dr. Meera Iyer")).toBeInTheDocument();
    expect(screen.getByText("Sheet 1:30 pm, Dr. Meera Iyer")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "None of these, she is new" }));
    expect(screen.getByRole("button", { name: "Add 3 visits" })).toBeEnabled();
    expect(screen.getByText("Tick only if she has agreed to the new time.")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Change Pooja Hegde’s visit to 1:30 pm" }),
    );
    expect(screen.getByRole("button", { name: "Add 3 visits, change 1" })).toBeEnabled();
  });
  it("waits for Neha to pick when two mothers could match", async () => {
    setup();
    upload(SHEET);
    await screen.findByRole("heading", { name: "New · 3" });
    expect(screen.getByText("Two mothers could be Farah Khan. Pick one.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add 2 visits" })).toBeDisabled();
  });
  it("saves, then says what it did", async () => {
    const { sent } = setup();
    upload(SHEET);
    await screen.findByRole("heading", { name: "New · 3" });
    fireEvent.click(screen.getAllByRole("radio")[0]!);
    fireEvent.click(screen.getByRole("button", { name: "Add 3 visits" }));
    expect(
      await screen.findByText("Added 3 visits. 1 was already on the board."),
    ).toBeInTheDocument();
    const saved = sent.filter((s) => s.action === "day_import");
    expect(saved).toHaveLength(1);
    expect(
      saved[0]!.action === "day_import" && saved[0]!.rows.find((r) => r.name === "Farah Khan")?.who,
    ).toBe("p:farah");
  });
  it("stops a sheet for another day and saves nothing", async () => {
    const { sent } = setup();
    upload(
      "Date,Time,Mother,Phone,Visit type,Doctor\n24/12/2026,9:00,Anita,1,Visit,Dr. Meera Iyer",
    );
    expect(
      await screen.findByText("This sheet is for 24 Dec. Today is 23 Dec. Nothing was added."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Add / })).toBeNull();
    expect(sent).toEqual([]);
  });
  it("names the columns that are missing", async () => {
    setup();
    upload("Time,Mother,Phone,Visit type\n9:00,Anita,1,Visit");
    expect(await screen.findByText("The sheet needs these columns: Doctor.")).toBeInTheDocument();
  });
  it("is hidden while the guided story runs, so its numbers stay the same", () => {
    setStory(2);
    try {
      setup();
      expect(screen.queryByRole("button", { name: "Import today’s visits" })).toBeNull();
    } finally {
      setStory(null);
    }
  });
  it("is only for the care coordinator", () => {
    setup("admin");
    expect(screen.queryByRole("button", { name: "Import today’s visits" })).toBeNull();
  });
  it("asks about one mother without saying two, and shows the name on record", async () => {
    setup();
    upload(
      "Time,Mother,Phone,Visit type,Doctor\n2:30 PM,R. Sharma,90000 00002,Follow-up visit,Dr. Meera Iyer\n9:30 AM,Meena  rai,,Routine visit,Dr. Kiran Shetty",
    );
    await screen.findByRole("heading", { name: "New · 1" });
    expect(
      screen.getByText("R. Sharma could be a mother already on record. Pick one."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Two mothers/)).toBeNull();
    expect(
      screen.getByRole("radio", { name: "Ritu Sharma, registered · same phone, different name" }),
    ).toBeInTheDocument();
    expect(screen.getByText("On record as Meena Rai")).toBeInTheDocument();
  });
  it("shows old and new times when the mother Neha picks has another visit today", async () => {
    const { sent } = setup();
    upload(
      "Time,Mother,Phone,Visit type,Doctor\n2:30 PM,R. Sharma,90000 00002,Follow-up visit,Dr. Meera Iyer",
    );
    await screen.findByRole("heading", { name: "New · 1" });
    fireEvent.click(screen.getByRole("radio", { name: /^Ritu Sharma, registered/ }));
    expect(screen.getByText("On record as Ritu Sharma")).toBeInTheDocument();
    expect(screen.getByText("Now 11:30 am, Dr. Meera Iyer")).toBeInTheDocument();
    expect(screen.getByText("Sheet 2:30 pm, Dr. Meera Iyer")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add 0 visits" })).toBeDisabled();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Change Ritu Sharma’s visit to 2:30 pm" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Change 1 visit" }));
    expect(await screen.findByText("Added 0 visits. Changed 1.")).toBeInTheDocument();
    const saved = sent.find((s) => s.action === "day_import");
    expect(saved?.action === "day_import" && saved.rows[0]).toMatchObject({
      who: "p:ritu",
      change: true,
    });
  });
  it("puts a second row for the same doctor and time in Can't add", async () => {
    setup();
    upload(
      "Time,Mother,Phone,Visit type,Doctor\n9:00 AM,Asha Kale,1,Visit,Dr. Kiran Shetty\n9:00 AM,Usha Nair,2,Visit,Dr. Kiran Shetty",
    );
    expect(await screen.findByRole("heading", { name: "Can’t add · 1" })).toBeInTheDocument();
    expect(screen.getByText("Line 3: Same doctor and time as line 2")).toBeInTheDocument();
  });
  it("counts what a part saved when its answer was lost and it was sent again", async () => {
    setup("coordinator", 1);
    upload(SHEET);
    await screen.findByRole("heading", { name: "New · 3" });
    fireEvent.click(screen.getByRole("radio", { name: "None of these, she is new" }));
    fireEvent.click(screen.getByRole("button", { name: "Add 3 visits" }));
    expect(
      await screen.findByText("Added 3 visits. 1 was already on the board."),
    ).toBeInTheDocument();
  });
});
