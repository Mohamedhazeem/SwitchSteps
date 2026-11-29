"use client";

// AppShell — one consistent, friendly frame for every screen.
// Keeps the skip-link target (#main-content) and adds a small, icon-led
// navigation bar that works on desktop and scrolls horizontally on phones.
// Never renders an h1: screen headers own the page heading (pinned by tests).

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  ChartNoAxesCombined,
  FlaskConical,
  History,
  Home,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Timer,
} from "lucide-react";
import { cn } from "@/ui/lib/cn";

const PRIMARY = [
  { href: "/", label: "Home", icon: Home },
  { href: "/setup", label: "Setup", icon: SlidersHorizontal },
  { href: "/session", label: "Session", icon: Timer },
  { href: "/history", label: "History", icon: History },
  { href: "/review", label: "Review", icon: ChartNoAxesCombined },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

const TOOLS = [
  { href: "/demo", label: "Demo data", icon: Sparkles },
  { href: "/spike", label: "Feasibility check", icon: FlaskConical },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-line bg-card/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <Link href="/" className="flex items-center gap-2.5 no-underline" aria-label="SwitchSteps home">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-white shadow-sm">
              <Sparkles size={18} aria-hidden="true" />
            </span>
            <span className="text-lg font-extrabold tracking-tight text-fg">SwitchSteps</span>
          </Link>

          <nav aria-label="Main navigation" className="order-3 w-full sm:order-none sm:ml-auto sm:w-auto">
            <ul className="flex gap-1 overflow-x-auto pb-1 sm:pb-0">
              {PRIMARY.map(({ href, label, icon: Icon }) => {
                const active = pathname === href;
                return (
                  <li key={href} className="shrink-0">
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold no-underline transition-colors",
                        active
                          ? "bg-primary-soft text-primary-strong"
                          : "text-muted hover:bg-surface-soft hover:text-fg",
                      )}
                    >
                      <Icon size={16} aria-hidden="true" />
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </header>

      {offline && (
        <div role="status" className="bg-warn-bg px-4 py-2 text-center text-sm font-semibold text-warn" data-testid="offline-notice">
          You&apos;re offline. Everything still works — suggestions use ready-made wording.
        </div>
      )}

      <div id="main-content" tabIndex={-1} className="outline-none">{children}</div>

      <footer className="mx-auto mt-10 flex max-w-5xl flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-5 text-sm text-muted">
        <span>One calm step at a time. Everything stays on this device unless you choose otherwise.</span>
        <nav aria-label="Developer tools" className="flex flex-wrap gap-3">
          {TOOLS.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="inline-flex items-center gap-1.5 no-underline hover:text-fg">
              <Icon size={14} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
      </footer>
    </div>
  );
}