import type { ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";

import { cn } from "@/lib/utils";

/**
 * Link that is "current" only on an exact path match. Classes are merged with
 * cn(), so the active and inactive text colours are never applied together.
 */
export function NavLink({
  to,
  children,
  className,
  activeClassName,
  inactiveClassName,
}: {
  to: string;
  children: ReactNode;
  className?: string;
  activeClassName?: string;
  inactiveClassName?: string;
}) {
  const pathname = useLocation({ select: (l) => l.pathname });
  const active = (pathname.replace(/\/+$/, "") || "/") === to;
  return (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      className={cn(className, active ? activeClassName : inactiveClassName)}
    >
      {children}
    </Link>
  );
}
