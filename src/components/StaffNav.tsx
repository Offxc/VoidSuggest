"use client";

/**
 * The sidebar on the admin pages. As part of the main site it is the staff
 * panel's own sidebar, read from the ban appeals app, with this board's pages
 * under Suggestions. That app draws the same sidebar on its pages (its StaffNav
 * and globals.css): change both.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BASE_PATH } from "@/shared/base";
import { APP_VERSION } from "@/shared/version";
import { useStaffPanel, type StaffGroup, type StaffLink } from "./staff";

const PART_OF_SITE = BASE_PATH !== "";

const ICON_PATHS: Record<string, React.ReactNode> = {
  overview: (
    <>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
      <path d="M10 21v-6h4v6" />
    </>
  ),
  punishments: (
    <>
      <path d="m14 12-8.5 8.5a2.12 2.12 0 1 1-3-3L11 9" />
      <path d="M15 13 9 7l4-4 6 6h3a8 8 0 0 1-7 7z" />
    </>
  ),
  appeals: (
    <>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </>
  ),
  players: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  templates: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),
  rules: (
    <>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </>
  ),
  applications: (
    <>
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
      <path d="M14 3v6h6M8 13h8M8 17h5" />
    </>
  ),
  whitelist: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="m16 11 2 2 4-4" />
    </>
  ),
  audit: (
    <>
      <path d="M12 3 4 6v6c0 4.5 3.2 8 8 9 4.8-1 8-4.5 8-9V6z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  server: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </>
  ),
  team: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="m10.85 12.15 8.15-8.15M18 5l2.5 2.5M15 8l2 2" />
    </>
  ),
  apply: (
    <>
      <path d="m22 2-11 11" />
      <path d="M22 2 15 22l-4-9-9-4z" />
    </>
  ),
  setup: (
    <>
      <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />
    </>
  ),
  log: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </>
  ),
  lookup: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </>
  ),
  suggestions: (
    <>
      <path d="M9 18h6M10 22h4" />
      <path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1V17h6v-.2c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2z" />
    </>
  ),
  queue: (
    <>
      <path d="M22 12h-6l-2 3h-4l-2-3H2" />
      <path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z" />
    </>
  ),
  all: (
    <>
      <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
    </>
  ),
  activity: (
    <>
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </>
  ),
  board: (
    <>
      <path d="M19 12H5M11 18l-6-6 6-6" />
    </>
  ),
};

const SCROLL_KEY = "staff-nav-scroll";

/** Puts the menu back where it was, makes sure the current page can be seen, and remembers from then on. */
function keepPlace(list: HTMLElement): () => void {
  const save = () => {
    try {
      sessionStorage.setItem(SCROLL_KEY, String(list.scrollTop));
    } catch {
      /* no storage: it just starts at the top */
    }
  };
  try {
    list.scrollTop = Number(sessionStorage.getItem(SCROLL_KEY)) || 0;
  } catch {
    /* as above */
  }
  const here = list.querySelector('[aria-current="page"]');
  if (here) {
    const box = list.getBoundingClientRect();
    const item = here.getBoundingClientRect();
    if (item.top < box.top) list.scrollTop -= box.top - item.top;
    else if (item.bottom > box.bottom) list.scrollTop += item.bottom - box.bottom;
  }
  save();
  list.addEventListener("scroll", save, { passive: true });
  return () => list.removeEventListener("scroll", save);
}

function Icon({ children, size = 18 }: { children: React.ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

interface BoardLink {
  href: string;
  label: string;
  icon: string;
  exact?: boolean;
  badge?: number;
  under?: { href: string; label: string }[];
}

const SETTINGS = [
  { href: "/admin/settings", label: "General" },
  { href: "/admin/settings/statuses", label: "Statuses" },
  { href: "/admin/settings/types", label: "Types" },
  { href: "/admin/settings/tags", label: "Tags" },
  { href: "/admin/settings/guidelines", label: "Guidelines" },
  { href: "/admin/settings/notifications", label: "Notifications" },
  { href: "/admin/settings/discord", label: "Discord board" },
];

export function StaffNav({ viewerId, pending }: { viewerId: string; pending: number }) {
  const pathname = usePathname();
  // The drawer is open on the page it was opened from, so going anywhere closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const panel = useStaffPanel(PART_OF_SITE ? viewerId : null);

  // The menu is longer than many screens, and moving between this app and the ban
  // appeals app loads a new page: keep its place. Not before their pages are in it.
  const list = useRef<HTMLDivElement>(null);
  const filled = !PART_OF_SITE || panel !== null;
  useEffect(() => (filled && list.current ? keepPlace(list.current) : undefined), [filled]);

  const board: BoardLink[] = [
    { href: "/admin", label: "Queue", icon: "queue", exact: true, badge: pending },
    { href: "/admin/suggestions", label: "All suggestions", icon: "all" },
    { href: "/admin/users", label: "People", icon: "players" },
    { href: "/admin/audit", label: "Activity", icon: "activity" },
    { href: "/admin/settings", label: "Board settings", icon: "server", under: SETTINGS },
  ];
  const isHere = (l: BoardLink) => (l.exact ? pathname === l.href : pathname.startsWith(l.href));
  const here = board.find(isHere);

  // The other app's groups, with this board's just above its settings.
  const theirs = panel?.menu ?? [];
  const at = theirs.findIndex((g) => g.label === "Settings");
  const split = at === -1 ? theirs.length : at;

  const inside = (icon: string, label: string, badge?: number) => (
    <>
      <Icon>{ICON_PATHS[icon]}</Icon>
      {label}
      {badge ? <span className="badge-dot">{badge > 99 ? "99+" : badge}</span> : null}
    </>
  );
  const group = (g: StaffGroup) => (
    <div key={g.label} className="staff-nav-group">
      {g.label && <div className="staff-nav-label">{g.label}</div>}
      {g.items.map((item: StaffLink) => (
        <a key={item.href} href={item.href} className="staff-nav-link">
          {inside(item.icon, item.label, item.badge)}
        </a>
      ))}
    </div>
  );

  return (
    <>
      <div className="staff-topbar">
        <button type="button" className="staff-nav-button staff-nav-open" onClick={() => setOpenOn(pathname)} aria-label="Open the staff menu" aria-expanded={open}>
          <Icon size={20}>
            <path d="M3 6h18M3 12h18M3 18h18" />
          </Icon>
        </button>
        <strong>{here?.label ?? "Suggestions"}</strong>
      </div>

      <div className="staff-nav-backdrop" data-open={open} onClick={() => setOpenOn(null)} />

      <nav className="staff-nav" data-open={open} aria-label={PART_OF_SITE ? "Staff panel" : "Admin"}>
        <div className="staff-nav-head">
          <span className="staff-nav-title">{PART_OF_SITE ? "Staff panel" : "Admin"}</span>
          <button type="button" className="staff-nav-button staff-nav-close" onClick={() => setOpenOn(null)} aria-label="Close the staff menu">
            <Icon size={16}>
              <path d="M6 6l12 12M18 6 6 18" />
            </Icon>
          </button>
        </div>

        <div className="staff-nav-links" ref={list}>
          {theirs.slice(0, split).map(group)}
          <div className="staff-nav-group">
            <div className="staff-nav-label">Suggestions</div>
            {board.map((l) => (
              <div key={l.href} className="staff-nav-group">
                <Link href={l.href} className="staff-nav-link" aria-current={isHere(l) ? (l.under ? "true" : "page") : undefined}>
                  {inside(l.icon, l.label, l.badge)}
                </Link>
                {l.under && (
                  <div className="staff-nav-under">
                    {l.under.map((u) => (
                      <Link key={u.href} href={u.href} className="staff-nav-link" aria-current={pathname === u.href ? "page" : undefined}>
                        {u.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {!PART_OF_SITE && (
              <Link href="/" className="staff-nav-link">
                {inside("board", "Back to the board")}
              </Link>
            )}
          </div>
          {theirs.slice(split).map(group)}
          <div className="staff-nav-version">VoidSuggest v{APP_VERSION}</div>
        </div>
      </nav>
    </>
  );
}
