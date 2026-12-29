"use client";

/**
 * The staff panel's pages, shown on the suggestion board's admin pages, with
 * Suggestions as the current one. The ban appeals app draws the same row on its
 * own staff pages (its StaffTabs): change both.
 */
import { useEffect, useRef } from "react";
import Link from "next/link";
import { useStaffPanel } from "./staff";

export function StaffTabs({ viewerId }: { viewerId: string }) {
  const panel = useStaffPanel(viewerId);
  const row = useRef<HTMLElement>(null);
  const others = panel?.tabs ?? [];

  // Same order as on the panel's own pages: Suggestions sits before the audit log and settings.
  const at = others.findIndex((t) => /\/staff\/(audit|settings)$/.test(t.href));
  const split = at === -1 ? others.length : at;

  // On a narrow screen the row scrolls sideways; keep the current tab in view.
  useEffect(() => {
    const nav = row.current;
    const here = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && here) nav.scrollLeft = here.offsetLeft - nav.offsetLeft - (nav.clientWidth - here.clientWidth) / 2;
  }, [others.length]);

  const other = (t: { href: string; label: string }) => (
    <a key={t.href} href={t.href}>
      {t.label}
    </a>
  );
  return (
    <nav className="staff-tabs" aria-label="Staff panel" ref={row}>
      {others.slice(0, split).map(other)}
      <Link href="/admin" aria-current="page">
        Suggestions
      </Link>
      {others.slice(split).map(other)}
    </nav>
  );
}
