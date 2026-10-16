import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";

const APP_NAME = "Manipal Maternity CARE Companion";
const APP_DESCRIPTION =
  "A prototype companion for coordinating maternity, postpartum, newborn and early pediatric care.";

function PrototypeBanner() {
  return (
    <div
      role="note"
      aria-label="Prototype notice"
      className="bg-banner px-4 py-2 text-center text-sm font-medium text-banner-foreground"
    >
      Prototype · Not for clinical use · Uses synthetic sample data only
    </div>
  );
}

function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
    >
      Skip to main content
    </a>
  );
}

// Session-aware header: signed-in users always have somewhere to go next.
// Rendered with a stable signed-out default to avoid hydration mismatch; the
// session is validated against the server after mount (getSession would trust
// a stale cached session — a failed getUser also clears it client-side).
function AppHeader() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setSignedIn(Boolean(data.user)));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        setSignedIn(Boolean(session?.user));
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const linkClass =
    "inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold whitespace-nowrap text-muted-foreground hover:bg-secondary hover:text-foreground";
  const activeClass = "bg-secondary text-foreground";

  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3 sm:px-6">
        <Link to="/" className="mr-2 text-base font-bold text-foreground">
          Manipal Maternity <span className="text-primary">CARE</span> Companion
        </Link>
        <nav aria-label="Main" className="ml-auto flex items-center gap-1">
          <Link to="/demo" className={linkClass} activeProps={{ className: activeClass }}>
            Demo workspace
          </Link>
          {signedIn ? (
            <Link to="/account" className={linkClass} activeProps={{ className: activeClass }}>
              Your account
            </Link>
          ) : (
            <Link
              to="/auth"
              className="inline-flex min-h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

function NotFoundComponent() {
  return (
    <main id="main-content" className="flex min-h-[70vh] items-center justify-center px-4 py-16">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold tracking-wide text-primary uppercase">Error 404</p>
        <h1 className="mt-2 text-4xl text-foreground">Page not found</h1>
        <p className="mt-4 text-base text-muted-foreground">
          The page you are looking for does not exist or may have been moved. You can return to the
          Manipal Maternity CARE Companion home page below.
        </p>
        <div className="mt-8">
          {/* Plain anchor: this fallback can render without a router context. */}
          <a
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Back to home
          </a>
        </div>
      </div>
    </main>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    // A root error replaces the entire shell, so this fallback renders its
    // own banner and footer to keep every page consistently labelled.
    <div className="flex min-h-screen flex-col">
      <PrototypeBanner />
      <main id="main-content" className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="max-w-md text-center">
          <h1 className="text-3xl text-foreground">This page didn&apos;t load</h1>
          <p className="mt-4 text-base text-muted-foreground">
            Something went wrong while displaying this page. You can try again or return to the home
            page.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                // Router-free retry: this boundary can render before a router
                // context exists, so reload instead of using router hooks.
                try {
                  reset();
                } catch {
                  window.location.reload();
                }
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Try again
            </button>
            <a
              href="/"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-card px-6 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Back to home
            </a>
          </div>
        </div>
      </main>
      <footer className="mt-auto border-t border-border bg-secondary/40">
        <div className="mx-auto w-full max-w-5xl px-4 py-6 text-sm text-muted-foreground sm:px-6">
          <p>{APP_NAME} — development prototype</p>
        </div>
      </footer>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: APP_NAME },
      { name: "description", content: APP_DESCRIPTION },
      { property: "og:title", content: APP_NAME },
      { property: "og:description", content: APP_DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=Source+Sans+3:wght@400;500;600;700&display=swap",
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  // Single app-wide auth subscriber, filtered to identity transitions so
  // token refreshes and initial sessions don't thrash the router or cache.
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") {
        return;
      }
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="flex min-h-screen flex-col">
        <SkipLink />
        <PrototypeBanner />
        <AppHeader />
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
        <footer className="mt-auto border-t border-border bg-secondary/40">
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>{APP_NAME} — development prototype</p>
            <p>Not a medical device. Not a substitute for advice from a qualified clinician.</p>
          </div>
        </footer>
        <Toaster richColors position="top-center" />
      </div>
    </QueryClientProvider>
  );
}
