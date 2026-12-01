"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { cx } from "./ui";
import { loadSettings } from "@/lib/prefs";
import { purgeTranscriptsOlderThan } from "@/lib/db";

const NAV = [
  { href: "/", label: "Today", icon: "M3 12l9-8 9 8M5 10v10h14V10" },
  { href: "/practise", label: "Practise", icon: "M12 3v12m0 0a3 3 0 01-3-3V6a3 3 0 016 0v6a3 3 0 01-3 3zm-6-3a6 6 0 0012 0M12 18v3" },
  { href: "/progress", label: "Progress", icon: "M4 19h16M7 16V9m5 7V5m5 11v-4" },
  { href: "/settings", label: "Settings", icon: "M12 15a3 3 0 100-6 3 3 0 000 6zm7.4-3a7.4 7.4 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 00-2-1.2L14.5 2h-5l-.4 2.6a7.6 7.6 0 00-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 000 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 002 1.2l.4 2.6h5l.4-2.6a7.6 7.6 0 002-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z" },
];

function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const hideNav = pathname.startsWith("/train");

  useEffect(() => {
    const s = loadSettings();
    document.documentElement.dataset.reducedMotion = String(s.reducedMotion);
    if (s.transcriptRetentionDays > 0) purgeTranscriptsOlderThan(s.transcriptRetentionDays).catch(() => undefined);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only-focusable fixed left-2 top-2 z-50 rounded bg-accent px-3 py-2 text-accent-ink">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Link href="/" className="font-serif text-lg tracking-tight text-ink">
            Executive <span className="text-gold">Edge</span>
          </Link>
          {!hideNav && (
            <nav aria-label="Primary" className="hidden gap-1 sm:flex">
              {NAV.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={isActive(n.href) ? "page" : undefined}
                  className={cx("rounded-lg px-3 py-2 text-sm", isActive(n.href) ? "bg-accent-soft text-accent" : "text-muted hover:text-ink")}
                >
                  {n.label}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </header>
      <main id="main" className={cx("mx-auto max-w-3xl px-4 pt-6", hideNav ? "pb-10" : "pb-28 sm:pb-12")}>
        {children}
      </main>
      {!hideNav && (
        <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur sm:hidden">
          <ul className="mx-auto grid max-w-md grid-cols-4">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  aria-current={isActive(n.href) ? "page" : undefined}
                  className={cx("flex flex-col items-center gap-0.5 py-2.5 text-[11px]", isActive(n.href) ? "text-accent" : "text-muted")}
                >
                  <Icon d={n.icon} />
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
