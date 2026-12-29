"use client";

/**
 * The staff panel belongs to the ban appeals app on the same address. It is
 * asked whether the signed-in person is staff and what is in their sidebar, so
 * every part of the site offers the same way in. If it can't be asked
 * (not installed, or down), nobody is treated as staff.
 */
import { useEffect, useSyncExternalStore } from "react";

export interface StaffLink {
  href: string;
  label: string;
  /** Which drawing StaffNav puts beside it. */
  icon: string;
  /** How many things there are waiting on staff. */
  badge?: number;
}
export interface StaffGroup {
  label: string;
  items: StaffLink[];
}
export interface StaffPanel {
  staff: boolean;
  menu: StaffGroup[];
}

const NONE: StaffPanel = { staff: false, menu: [] };
const STORE = "staff-menu:";

const list = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.filter((v) => v && typeof v === "object") : []);

/** The other app's answer is treated as untrusted: only links to this same address are kept. */
function parse(body: unknown): StaffPanel {
  const data = (body ?? {}) as { staff?: unknown; menu?: unknown };
  if (data.staff !== true) return NONE;
  const menu = list(data.menu).flatMap((group) => {
    const items = list(group.items).flatMap(({ href, label, icon, badge }) => {
      if (typeof href !== "string" || !/^\/(?![/\\])/.test(href) || typeof label !== "string") return [];
      return [{ href, label, icon: typeof icon === "string" ? icon : "", ...(typeof badge === "number" && badge > 0 ? { badge } : {}) }];
    });
    return items.length && typeof group.label === "string" ? [{ label: group.label, items }] : [];
  });
  return { staff: true, menu };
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
