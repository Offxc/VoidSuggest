"use client";

/**
 * The staff panel belongs to the ban appeals app on the same address. It is
 * asked whether the signed-in person is staff and which of its pages they may
 * open, so every part of the site offers the same way in. If it can't be asked
 * (not installed, or down), nobody is treated as staff.
 */
import { useEffect, useSyncExternalStore } from "react";

export interface StaffTab {
  href: string;
  label: string;
}
export interface StaffPanel {
  staff: boolean;
  tabs: StaffTab[];
}

const NONE: StaffPanel = { staff: false, tabs: [] };
const STORE = "staff-panel:";

/** The other app's answer is treated as untrusted: only links to this same address are kept. */
function parse(body: unknown): StaffPanel {
  const data = (body ?? {}) as { staff?: unknown; tabs?: unknown };
  if (data.staff !== true) return NONE;
  const tabs = Array.isArray(data.tabs) ? (data.tabs as Partial<StaffTab>[]) : [];
  return {
    staff: true,
    tabs: tabs.flatMap((t) => (typeof t?.href === "string" && /^\/(?!\/)/.test(t.href) && typeof t.label === "string" ? [{ href: t.href, label: t.label }] : [])),
  };
}

/** The answers so far, by signed-in person. */
const known = new Map<string, StaffPanel>();
const listeners = new Set<() => void>();
const asked = new Set<string>();

function ask(who: string): void {
  if (asked.has(who)) return;
  asked.add(who);
  void fetch("/bans/api/me", { credentials: "same-origin", headers: { Accept: "application/json" } })
    .then((r) => {
      if (!r.ok) throw new Error("unavailable");
      return r.json();
    })
    .then((body) => {
      const panel = parse(body);
      known.set(who, panel);
      try {
        sessionStorage.setItem(STORE + who, JSON.stringify(panel));
      } catch {
        /* no storage: just ask again next time */
      }
      listeners.forEach((changed) => changed());
    })
    .catch(() => {
      asked.delete(who); // ask again the next time it's needed
    });
}

/** The last answer, so the menu doesn't change under the pointer on each page. */
function answer(who: string): StaffPanel | null {
  const have = known.get(who);
  if (have) return have;
  try {
    const saved = sessionStorage.getItem(STORE + who);
    if (!saved) return null;
    const panel = parse(JSON.parse(saved));
    known.set(who, panel);
    return panel;
  } catch {
    return null; // no storage: wait for the answer
  }
}

function subscribe(changed: () => void): () => void {
  listeners.add(changed);
  return () => listeners.delete(changed);
}

/** Null until there is an answer. `who` is the signed-in person's id, or null to not ask. */
export function useStaffPanel(who: string | null): StaffPanel | null {
  const panel = useSyncExternalStore(
    subscribe,
    () => (who ? answer(who) : null),
    () => null,
  );
  useEffect(() => {
    if (who) ask(who);
  }, [who]);
  return panel;
}
