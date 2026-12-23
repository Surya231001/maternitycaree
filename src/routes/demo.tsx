import { useEffect, useRef } from "react";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Baby, ListChecks, MessageCircle, Sun, Users } from "lucide-react";
import { accessCareSpace, changeCareSpace } from "@/lib/care-space.functions";
import { entryPersona, type CareWrite } from "@/domain/care-foundation";
import { demoHead } from "@/lib/demo-head";
import { CareContext } from "@/components/care/space";
import { StoryNext, StoryNote } from "@/components/care/StoryGuide";
import { field } from "@/domain/care-foundation";
import { istDate } from "@/domain/care-view";
import { RoleMark } from "@/components/care/RoleMark";
import { AT, STORY, setStory, useStory } from "@/lib/story";
import { NavLink } from "@/components/NavLink";

const SCREENS = [
  "/demo",
  "/demo/feel",
  "/demo/plan",
  "/demo/health",
  "/demo/ask",
  "/demo/baby",
  "/demo/family",
  "/demo/profile",
];
export const Route = createFileRoute("/demo")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { as?: string } => {
    const as = entryPersona(s["as"]);
    return as ? { as } : {};
  },
  beforeLoad: ({ location, search }) => {
    // Older links (for example /demo/patient/plan) open the care space home.
    if (!SCREENS.includes(location.pathname.replace(/\/+$/, "") || "/"))
      throw redirect({ to: "/demo", search, replace: true });
  },
  head: demoHead("Your care", "What to do next and who is helping."),
  component: CareLayout,
});

/** One line on what this user's pages are for, shown on every one of them. */
const PURPOSE = {
  patient: "Your health, your visits and your questions.",
  caregiver: "What she chose to share with you, and how to help.",
  clinician: "Mothers in your care, the most urgent first.",
  coordinator: "Bookings and calls, so no mother is left waiting.",
  admin: "Doctors, theatres and how the day is going.",
} as const;
const KEY = ["care-space"];
/** Five tabs. A new mother has Baby in place of Family; her sharing choices stay in Contact and sharing. */
const tabsFor = (hasChild: boolean) =>
  [
    { to: "/demo", label: "Today", icon: Sun },
    { to: "/demo/plan", label: "Plan", icon: ListChecks },
    { to: "/demo/ask", label: "Ask", icon: MessageCircle },
    { to: "/demo/health", label: "Health", icon: Activity },
    hasChild
      ? { to: "/demo/baby", label: "Baby", icon: Baby }
      : { to: "/demo/family", label: "Family", icon: Users },
  ] as const;

function CareLayout() {
  const { as } = Route.useSearch();
  const read = useServerFn(accessCareSpace);
  const write = useServerFn(changeCareSpace);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const story = useStory();
  const query = useQuery({
    queryKey: KEY,
    queryFn: () => read({ data: { action: "read" } }),
    retry: false,
    staleTime: 0,
    // Staff screens stay in step with each other without a reload.
    refetchInterval: (q) =>
      q.state.data && !["patient", "caregiver"].includes(q.state.data.role) ? 20_000 : false,
  });
  const persona = useMutation({
    mutationFn: ({ profile }: { profile: string; step: number | null }) =>
      read({ data: { action: "switch", profile } }),
    onSuccess: async (data, { step }) => {
      qc.setQueryData(KEY, data);
      setStory(step);
      await navigate({
        to: step === null ? "/demo" : (STORY[step]?.to ?? "/demo"),
        search: {},
        replace: step === null,
      });
      window.scrollTo({ top: 0 });
    },
  });
  const change = useMutation({
    mutationFn: (data: CareWrite) => write({ data }),
    // Run even when the browser reports no connection, so a failed save is reported at once.
    networkMode: "always",
    onSuccess: (data) => qc.setQueryData(KEY, data),
  });

  // An "as" link is an entry hint: switch once, then drop it from the address. It also leaves the story.
  const hinted = useRef<string | undefined>(undefined);
  const activeId = query.data?.activeId;
  const switchTo = persona.mutate;
  useEffect(() => {
    if (!as || !activeId) return;
    if (as === activeId) {
      setStory(null);
      void navigate({ to: "/demo", search: {}, replace: true });
    } else if (hinted.current !== as) {
      hinted.current = as;
      switchTo({ profile: as, step: null });
    }
  }, [as, activeId, navigate, switchTo]);

  if (query.isPending || (as && activeId && as !== activeId && !persona.isError))
    return (
      <main id="main-content" className="care-container py-16">
        <p role="status">Opening…</p>
      </main>
    );
  if (query.isError)
    return (
      <main id="main-content" className="care-container py-16">
        <h1 className="text-3xl">This page didn’t open.</h1>
        <p className="mt-4">We couldn’t load the records. Check your connection and try again.</p>
        <button className="care-button care-button-primary mt-6" onClick={() => query.refetch()}>
          Try again
        </button>
      </main>
    );
  const s = query.data;
  const me = s.personas.find((p) => p.id === s.activeId);
  const isPatient = s.role === "patient";
  // Her check-up belongs to whichever doctor she chose.
  const owner = (n: number) => (n === AT.check ? ["kiran", "meera"] : [STORY[n]?.as ?? ""]);
  // A step belongs to one person. If the visitor has moved to someone else, the story is over.
  const step = story !== null && owner(story).includes(s.activeId) ? story : null;
  const visit = s.day.visits.find((v) => v.id === "day-ritu");
  const ready =
    (step === AT.home && s.my_reports.some((r) => /dizz|tired/i.test(field(r, "symptom")))) ||
    (step === AT.alert &&
      s.queue.some(
        (a) =>
          field(a, "patient_id") === "ritu" &&
          /dizz|tired/i.test(field(a, "symptom")) &&
          field(a, "status") === "answered",
      )) ||
    (step === AT.theatre &&
      s.day.status.find((x) => x.staff_id === "meera")?.state === "in_theatre") ||
    (step === AT.team && visit?.state === "offered") ||
    (step === AT.choose && visit?.state !== "offered") ||
    (step === AT.check &&
      s.readings.some(
        (r) =>
          field(r, "patient_id") === "ritu" &&
          field(r, "kind") === "haemoglobin" &&
          istDate(field(r, "taken_at")) === s.today,
      )) ||
    (step === AT.ask &&
      s.appointments.some(
        (v) => field(v, "handled_by") === s.activeId && field(v, "status") === "confirmed",
      )) ||
    step === AT.results;
  const next = () => {
    if (step === null) return;
    window.scrollTo({ top: 0 });
    if (step === AT.results) {
      setStory(null);
      void navigate({ to: "/signin", search: { done: true } });
      return;
    }
    // If she asked for another day or cancelled, there is no check-up today.
    const to = step === AT.choose && visit?.state !== "moved" ? AT.ask : step + 1;
    const profile =
      to === AT.check && visit?.doctor_id === "doc-meera" ? "meera" : (STORY[to]?.as ?? "ritu");
    const path = STORY[to]?.to ?? "/demo";
    if (profile === s.activeId) {
      setStory(to);
      if (path !== "/demo") void navigate({ to: path });
    } else persona.mutate({ profile, step: to });
  };
  return (
    <CareContext.Provider
      value={{ space: s, change: change.mutateAsync, saving: change.isPending }}
    >
      <main id="main-content" className="care-container flex flex-1 flex-col pt-4 sm:pt-6">
        {step !== null ? (
          <StoryNote step={step} ready={ready} who={me?.name ?? ""} />
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-2xl bg-muted px-4 py-2">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
              <RoleMark role={s.role} />
              <strong className="font-semibold">{me?.name}</strong>
            </div>
            <Link
              to="/signin"
              search={{}}
              className="inline-flex min-h-11 items-center font-semibold text-primary underline"
            >
              Switch user
            </Link>
            <p className="col-span-2 pb-1 text-muted-foreground">{PURPOSE[s.role]}</p>
          </div>
        )}
        {persona.isError && (
          <p role="alert" className="mt-2 text-destructive">
            That didn’t open. Please try again.
          </p>
        )}
        {isPatient && step === null && (
          <nav
            aria-label="Your care"
            className="sticky bottom-0 z-30 order-last -mx-5 mt-6 grid grid-cols-5 border-t border-border bg-card px-2 pb-[env(safe-area-inset-bottom)] sm:static sm:order-none sm:mx-0 sm:mt-2 sm:flex sm:gap-1 sm:border-t-0 sm:border-b sm:bg-transparent sm:px-0"
          >
            {tabsFor(s.children.length > 0).map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-sm font-semibold sm:min-h-11 sm:flex-row sm:gap-2 sm:border-b-2 sm:px-4 sm:text-base"
                activeClassName="text-primary sm:border-primary"
                inactiveClassName="text-muted-foreground hover:text-foreground sm:border-transparent"
              >
                <Icon size={20} aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
        )}
        <div className="flex-1 pb-6">
          <Outlet />
        </div>
        {step !== null && ready && <StoryNext step={step} busy={persona.isPending} onNext={next} />}
      </main>
    </CareContext.Provider>
  );
}
