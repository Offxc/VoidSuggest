"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BASE_PATH } from "@/shared/base";

/** The pages of the suggestion board, as a second row under the site's header. */
export function SectionTabs({ signedIn, isOwner }: { signedIn: boolean; isOwner: boolean }) {
  const pathname = usePathname();
  // As part of the main site, the admin pages are a tab of the staff panel (reached from
  // the account menu), so the board's own row is neither shown there nor links to them.
  const partOfSite = BASE_PATH !== "";
  if (partOfSite && pathname.startsWith("/admin")) return null;
  const tabs = [
    { href: "/", label: "Board", here: pathname === "/" || pathname.startsWith("/s/") || pathname === "/new" },
    { href: "/roadmap", label: "Roadmap", here: pathname === "/roadmap" },
    { href: "/guidelines", label: "Guidelines", here: pathname === "/guidelines" },
    ...(signedIn ? [{ href: "/me", label: "My suggestions", here: pathname === "/me" }] : []),
    ...(isOwner && !partOfSite ? [{ href: "/admin", label: "Admin", here: pathname.startsWith("/admin") }] : []),
  ];
  return (
    <nav className="subtabs" aria-label="Suggestions section">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.here ? "page" : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
