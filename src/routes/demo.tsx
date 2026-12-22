import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Activity,
  Baby,
  ListChecks,
  MessageCircleQuestion,
  RefreshCw,
  Sun,
  UserRound,
  Users,
} from "lucide-react";
import { accessCareSpace, changeCareSpace } from "@/lib/care-space.functions";
import { entryPersona, roleLabel, type CareWrite } from "@/domain/care-foundation";
import { formatDay } from "@/domain/care-view";
import { demoHead } from "@/lib/demo-head";
import { cn } from "@/lib/utils";
import { CareContext } from "@/components/care/space";
import { NavLink } from "@/components/NavLink";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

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
  head: demoHead("Your care space", "A private care space with a named team and clear next steps."),
  component: CareLayout,
});

const KEY = ["care-space"];
const FAMILY = { to: "/demo/family", label: "Family", icon: Users } as const;
const BABY = { to: "/demo/baby", label: "Baby", icon: Baby } as const;
/** A mother with a child sees Baby in place of Family; sharing stays in Profile. */
const tabsFor = (hasChild: boolean) =>
  [
    { to: "/demo", label: "Today", icon: Sun },
    { to: "/demo/plan", label: "Plan", icon: ListChecks },
    { to: "/demo/health", label: "Health", icon: Activity },
    ...(hasChild ? [BABY] : []),
    { to: "/demo/ask", label: "Ask", icon: MessageCircleQuestion },
    ...(hasChild ? [] : [FAMILY]),
  ] as const;

function CareLayout() {
  const { as } = Route.useSearch();
  const read = useServerFn(accessCareSpace);
  const write = useServerFn(changeCareSpace);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [resetOpen, setResetOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const query = useQuery({
    queryKey: KEY,
    queryFn: () => read({ data: { action: "read" } }),
    retry: false,
    staleTime: 0,
  });
  const persona = useMutation({
    mutationFn: (data: { action: "switch" | "reset"; profile?: string }) => read({ data }),
    onSuccess: async (data, vars) => {
      qc.setQueryData(KEY, data);
      setResetOpen(false);
      setNotice(
        vars.action === "reset"
          ? "Your starting records are restored."
          : "Viewing as " + data.personas.find((p) => p.id === data.activeId)?.name,
      );
      await navigate({ to: "/demo", search: {}, replace: true });
    },
  });
  const change = useMutation({
    mutationFn: (data: CareWrite) => write({ data }),
    // Run even when the browser reports no connection, so a failed save is reported at once.
    networkMode: "always",
    onSuccess: (data) => qc.setQueryData(KEY, data),
  });

  // An "as" link is an entry hint: switch once, then drop it from the address.
  const hinted = useRef<string | undefined>(undefined);
  const activeId = query.data?.activeId;
  const switchTo = persona.mutate;
  useEffect(() => {
    if (!as || !activeId) return;
    if (as === activeId) {
      void navigate({ to: "/demo", search: {}, replace: true });
    } else if (hinted.current !== as) {
      hinted.current = as;
      switchTo({ action: "switch", profile: as });
    }
  }, [as, activeId, navigate, switchTo]);

  if (query.isPending || (as && activeId && as !== activeId && !persona.isError))
    return (
      <main id="main-content" className="care-container py-16">
        <p role="status">Opening your private care space…</p>
      </main>
    );
  if (query.isError)
    return (
      <main id="main-content" className="care-container py-16">
        <h1 className="text-3xl">Your care space didn’t open.</h1>
        <p className="mt-4">We couldn’t load your records. Check your connection and try again.</p>
        <button className="care-button care-button-primary mt-6" onClick={() => query.refetch()}>
          Try again
        </button>
      </main>
    );
  const s = query.data;
  const isPatient = s.role === "patient";
  return (
    <CareContext.Provider
      value={{ space: s, change: change.mutateAsync, saving: change.isPending }}
    >
      <main id="main-content" className="care-container flex flex-1 flex-col pt-4 sm:pt-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-2xl bg-muted p-2 sm:flex sm:gap-3 sm:px-4">
          <label id="persona-label" className="sr-only sm:not-sr-only sm:font-semibold">
            Viewing as
          </label>
          <Select
            value={s.activeId}
            onValueChange={(profile) => persona.mutate({ action: "switch", profile })}
            disabled={persona.isPending}
          >
            <SelectTrigger
              aria-labelledby="persona-label"
              className="min-h-11 w-full min-w-0 bg-card text-base sm:w-[260px]"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {s.personas.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name} · {roleLabel[p.role]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <button
            className="care-button care-button-quiet px-3 sm:ml-auto sm:px-5"
            onClick={() => setResetOpen(true)}
            disabled={persona.isPending}
          >
            <RefreshCw size={16} aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Reset demo</span>
          </button>
          {isPatient && (
            <Link
              to="/demo/profile"
              search={{}}
              aria-label="Profile and settings"
              className="care-button care-button-quiet px-3"
              activeProps={{ "aria-current": "page", className: "bg-secondary" }}
            >
              <UserRound size={18} aria-hidden="true" />
            </Link>
          )}
        </div>
        <p role="status" className="mt-2 min-h-6 text-primary">
          {persona.isPending ? "Saving your choice…" : notice}
        </p>
        {persona.isError && (
          <p role="alert" className="text-destructive">
            We couldn’t save this. Please try again.
          </p>
        )}
        {isPatient && (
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
        <div className={cn("flex-1", isPatient ? "" : "pb-4")}>
          <Outlet />
          <section className="border-t border-border py-7">
            <h2 className="text-xl">Explore another role</h2>
            <div className="mt-4 flex flex-wrap gap-3">
              {["asha", "farah", "lakshmi", "ravi", "meera", "kiran", "neha", "sam"]
                .filter((id) => id !== s.activeId)
                .map((id) => {
                  const p = s.personas.find((x) => x.id === id);
                  return p ? (
                    <button
                      key={id}
                      className="care-button care-button-quiet"
                      disabled={persona.isPending}
                      onClick={() => persona.mutate({ action: "switch", profile: id })}
                    >
                      {["patient", "clinician"].includes(p.role) ? p.name : roleLabel[p.role]}{" "}
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  ) : null;
                })}
            </div>
            <p className="mt-4">
              <Link to="/impact" className="font-semibold text-primary underline">
                See the impact totals
              </Link>
            </p>
            <p className="mt-4 font-semibold">Demo with fictional patients. Not for medical use.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Your records stay until {formatDay(s.expiresAt)}. Reset restores the starting records.
            </p>
          </section>
        </div>
        <Dialog open={resetOpen} onOpenChange={setResetOpen}>
          <DialogContent className="max-w-[calc(100%-2rem)] rounded-2xl sm:max-w-md">
            <DialogTitle>Restore the starting records?</DialogTitle>
            <DialogDescription>
              This resets your private visitor space and returns you to Asha. Other visitors are not
              affected.
            </DialogDescription>
            <button
              className="care-button care-button-primary"
              disabled={persona.isPending}
              onClick={() => persona.mutate({ action: "reset" })}
            >
              Restore starting records
            </button>
            <button className="care-button care-button-quiet" onClick={() => setResetOpen(false)}>
              Keep my records
            </button>
          </DialogContent>
        </Dialog>
      </main>
    </CareContext.Provider>
  );
}
