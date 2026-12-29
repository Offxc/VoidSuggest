"use client";

/**
 * The main site's header, footer and starry background, so these pages look and
 * work like the rest of the site. The menu is read from the main site's own
 * settings file (/assets/js/config.js, same address), so it is edited in one
 * place; the copy below is only used until that file has loaded.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ViewerDto } from "@/shared/types";
import { BASE_PATH, withBase } from "@/shared/base";
import { APP_VERSION } from "@/shared/version";
import { api } from "./api-client";
import { useStaffPanel } from "./staff";
import { DiscordMark } from "./icons";

interface NavEntry {
  label: string;
  href?: string;
  page?: string;
  external?: boolean;
  children?: NavEntry[];
}
interface SiteConfig {
  serverName: string;
  serverIp: string;
  discordInvite: string;
  nav: NavEntry[];
}

/** Served from a folder means "part of a bigger site", whose logo and menu are used. */
const PART_OF_SITE = BASE_PATH !== "";
const HOME = "/"; // the main site's front page, outside this app
const LOGO = PART_OF_SITE ? "/assets/img/logo-180.png" : "/logo.png";

const FALLBACK: SiteConfig = {
  serverName: "Home",
  serverIp: "",
  discordInvite: "",
  nav: [
    { label: "Home", href: "/" },
    { label: "Store", href: "/store/" },
    { label: "Vote", href: "/vote/" },
    { label: "Players", href: "/players/" },
    { label: "Market", href: "/market/" },
    { label: "Tools", href: "/tools/" },
    { label: "Events", href: "/events/" },
    { label: "Suggestions", href: BASE_PATH || "/" },
  ],
};

const safeHref = (href: unknown): string => (typeof href === "string" && /^(\/(?!\/)|https?:\/\/)/.test(href) ? href : "#");
const isHere = (n: NavEntry) => !n.external && String(n.page ?? n.label).toLowerCase() === "suggestions";

const CONFIG_EVENT = "site-config";
let cached: { raw: unknown; config: SiteConfig } | null = null;

/** The main site's settings once its file has loaded; the fallback until then. */
function currentConfig(): SiteConfig {
  const raw = (window as unknown as { VOID_CONFIG?: Partial<SiteConfig> }).VOID_CONFIG;
  if (!raw || !Array.isArray(raw.nav)) return FALLBACK;
  if (cached?.raw !== raw) {
    cached = {
      raw,
      config: {
        serverName: String(raw.serverName || FALLBACK.serverName),
        serverIp: String(raw.serverIp || ""),
        discordInvite: raw.discordInvite ? safeHref(raw.discordInvite) : "",
        nav: raw.nav.filter((n) => n && typeof n === "object" && typeof n.label === "string"),
      },
    };
  }
  return cached.config;
}

function subscribeConfig(changed: () => void): () => void {
  window.addEventListener(CONFIG_EVENT, changed);
  return () => window.removeEventListener(CONFIG_EVENT, changed);
}

const useSiteConfig = (): SiteConfig => useSyncExternalStore(subscribeConfig, currentConfig, () => FALLBACK);

const Svg = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <svg className={`shell-icon ${className}`} viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
);
const External = () => (
  <Svg>
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </Svg>
);

function NavLink({ n }: { n: NavEntry }) {
  // The admin pages are part of the staff panel, not of the Suggestions tab.
  const inStaffPanel = usePathname().startsWith("/admin") && PART_OF_SITE;
  return (
    <a href={safeHref(n.href)} aria-current={isHere(n) && !inStaffPanel ? "page" : undefined} {...(n.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {n.label}
      {n.external && <External />}
    </a>
  );
}

/** A menu that opens on click (or hover, with a mouse) and closes on Escape, a click elsewhere or tabbing away. */
function Dropdown({ className, button, children, label }: { className: string; button: React.ReactNode; children: React.ReactNode; label: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("click", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div
      ref={ref}
      className={`${className}${open ? " open" : ""}`}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button type="button" className={className === "account" ? "account-btn" : "nav-btn"} aria-expanded={open} aria-label={className === "account" ? label : undefined} onClick={() => setOpen((o) => !o)}>
        {button}
      </button>
      {className !== "account" && <span className="nav-head">{label}</span>}
      <div className={className === "account" ? "account-menu" : "nav-sub"} onClick={() => setOpen(false)}>
        {children}
      </div>
    </div>
  );
}

/** How many things are in the store's cart (saved by the main site on this address). */
function savedCartCount(): number {
  try {
    const saved = JSON.parse(localStorage.getItem("void.cart.v1") ?? "null") as { items?: { qty?: number }[] } | null;
    return (saved?.items ?? []).reduce((n, i) => n + (Number(i?.qty) || 0), 0);
  } catch {
    return 0;
  }
}

function subscribeStorage(changed: () => void): () => void {
  window.addEventListener("storage", changed);
  return () => window.removeEventListener("storage", changed);
}

const useCartCount = (): number => useSyncExternalStore(subscribeStorage, savedCartCount, () => 0);

function Account({ viewer }: { viewer: ViewerDto | null }) {
  const pathname = usePathname();
  const panel = useStaffPanel(PART_OF_SITE && viewer ? viewer.id : null);
  if (!viewer) {
    const returnTo = pathname && pathname !== "/" && pathname !== "/login" ? `?returnTo=${encodeURIComponent(pathname)}` : "";
    return (
      <a className="signin-btn" href={withBase(`/api/auth/login${returnTo}`)}>
        <DiscordMark />
        <span className="signin-label">Sign in with Discord</span>
      </a>
    );
  }
  return (
    <Dropdown
      className="account"
      label={`Account: ${viewer.name}`}
      button={
        <>
          <img src={viewer.avatarUrl} alt="" width={26} height={26} referrerPolicy="no-referrer" />
          <span className="account-name">{viewer.name}</span>
          {viewer.unreadNotices > 0 && <span className="badge-dot">{viewer.unreadNotices > 9 ? "9+" : viewer.unreadNotices}</span>}
        </>
      }
    >
      {/* One way in for everyone: the main site and the staff panel offer the same single link. */}
      {panel?.staff ? <a href="/bans/staff">Staff panel</a> : viewer.isOwner && <Link href="/admin">{PART_OF_SITE ? "Staff panel" : "Admin"}</Link>}
      <Link href="/me">My Suggestions</Link>
      <button
        type="button"
        onClick={async () => {
          await api("POST", "/api/auth/logout");
          // To the board: reloading a page that needs someone signed in would send them straight back to Discord.
          window.location.assign(BASE_PATH || "/");
        }}
      >
        Sign out
      </button>
    </Dropdown>
  );
}

export function MainHeader({ viewer, nonce }: { viewer: ViewerDto | null; nonce?: string }) {
  const config = useSiteConfig();
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const cart = useCartCount();
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <div id="site-header" className={scrolled ? "is-scrolled" : undefined}>
      {PART_OF_SITE && <Script src="/assets/js/config.js" strategy="afterInteractive" nonce={nonce} onReady={() => void window.dispatchEvent(new Event(CONFIG_EVENT))} />}
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href={HOME} aria-label={`${config.serverName} home`}>
            <img src={PART_OF_SITE ? LOGO : withBase(LOGO)} alt={config.serverName} width={61} height={42} />
          </a>
          <nav className={`nav${menu ? " open" : ""}`} id="nav" aria-label="Main">
            {config.nav.map((n) =>
              n.children ? (
                <Dropdown
                  key={n.label}
                  className="nav-group"
                  label={n.label}
                  button={
                    <>
                      {n.label}
                      <Svg>
                        <path d="m6 9 6 6 6-6" />
                      </Svg>
                    </>
                  }
                >
                  {n.children.map((c) => (
                    <NavLink key={c.label} n={c} />
                  ))}
                </Dropdown>
              ) : (
                <NavLink key={n.label} n={n} />
              ),
            )}
          </nav>
          <div className="header-actions">
            <Account viewer={viewer} />
            <a className="cart-btn" href="/store/?cart=open">
              <Svg>
                <circle cx="9" cy="20" r="1.5" />
                <circle cx="18" cy="20" r="1.5" />
                <path d="M2 3h3l2.7 12.4a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L21 7H6" />
              </Svg>
              <span className="cart-label">Cart</span>
              <span className="badge">{cart}</span>
            </a>
            <button className="menu-btn" type="button" aria-label="Menu" aria-expanded={menu} aria-controls="nav" onClick={() => setMenu((m) => !m)}>
              <Svg>
                <path d="M4 7h16M4 12h16M4 17h16" />
              </Svg>
            </button>
          </div>
        </div>
      </header>
    </div>
  );
}

/** Column heights of the pixel skyline along the top of the footer: the same shape the main site draws. */
function skylineHeights(cols: number, rows: number): number[] {
  let seed = 11;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const h = new Array<number>(cols).fill(1);
  for (let k = 0; k < 44; k++) {
    const c = Math.floor(rnd() * cols);
    const w = 2 + Math.floor(rnd() * 4);
    const top = 3 + Math.floor(rnd() * 3);
    for (let i = Math.max(0, c - w); i <= Math.min(cols - 1, c + w); i++) h[i] = Math.max(h[i]!, Math.min(rows, top - Math.abs(i - c) + 1));
  }
  for (let k = 0; k < 14; k++) {
    const b = Math.floor(rnd() * (cols - 2));
    h[b] = Math.max(h[b]!, 3);
    h[b + 1] = Math.max(h[b + 1]!, 3);
  }
  return h;
}
const SKYLINE = skylineHeights(240, 6);

function Skyline() {
  return (
    <div className="skyline" aria-hidden="true">
      <svg viewBox={`0 0 ${SKYLINE.length} 6`} width={SKYLINE.length * 10} height={60} fill="currentColor" shapeRendering="crispEdges">
        {SKYLINE.map((v, i) => (
          <g key={i}>
            <rect x={i} y={6 - v} width={1} height={v} />
            {v > 1 && <rect className="hl" x={i} y={6 - v} width={1} height={1} />}
          </g>
        ))}
      </svg>
    </div>
  );
}

export function MainFooter({ year }: { year: number }) {
  const config = useSiteConfig();
  const [copied, setCopied] = useState(false);
  const plain = config.nav.filter((n) => !n.children);
  const columns = [{ title: "Navigate", links: plain }, ...config.nav.filter((n) => n.children?.length).map((n) => ({ title: n.label, links: n.children! }))];
  return (
    <div id="site-footer">
      <footer className="site-footer">
        <Skyline />
        <div className="footer-main">
          <div className="container footer-in">
            <div className="footer-brand">
              <img src={PART_OF_SITE ? LOGO : withBase(LOGO)} alt={config.serverName} width={70} height={48} />
              {PART_OF_SITE && <p className="footer-sub">Java + Bedrock</p>}
              <div className="footer-actions">
                {config.serverIp && (
                  <button
                    className="ip-chip"
                    type="button"
                    title="Copy server address"
                    onClick={() => {
                      void navigator.clipboard?.writeText(config.serverIp).then(() => setCopied(true));
                    }}
                  >
                    {copied ? "Copied" : config.serverIp}
                  </button>
                )}
                {config.discordInvite && (
                  <a className="btn btn-ghost btn-sm" href={config.discordInvite} target="_blank" rel="noopener noreferrer">
                    <DiscordMark />
                    Discord
                  </a>
                )}
              </div>
            </div>
            {columns.map((c) => (
              <nav key={c.title} className="footer-col" aria-label={c.title}>
                <h2>{c.title}</h2>
                <ul>
                  {c.links.map((n) => (
                    <li key={n.label}>
                      <a href={safeHref(n.href)} {...(n.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                        {n.label}
                        {n.external && <External />}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="footer-legal">
          <div className="container">
            <span>
              © {year} {config.serverName}.{PART_OF_SITE && " Payments are processed by Tebex."}
            </span>
            <span className="legal-links">
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
              <a href="https://github.com/Offxc/VoidSuggest" rel="noopener noreferrer">
                VoidSuggest {APP_VERSION}
              </a>
              {PART_OF_SITE && <span>Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</span>}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let stars: { x: number; y: number; s: number; v: number; p: number; c: string }[] = [];
    let W = 0;
    let H = 0;
    let last = 0;
    let raf = 0;
    const draw = (ts: number) => {
      ctx.clearRect(0, 0, W, H);
      for (const st of stars) {
        ctx.globalAlpha = 0.18 + 0.42 * (0.5 + 0.5 * Math.sin(ts / 1100 + st.p));
        ctx.fillStyle = st.c;
        ctx.fillRect(Math.round(st.x), Math.round(st.y), st.s, st.s);
      }
      ctx.globalAlpha = 1;
    };
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = Array.from({ length: Math.min(220, Math.round((W * H) / 9500)) }, () => {
        const roll = Math.random();
        return { x: Math.random() * W, y: Math.random() * H, s: Math.random() * 1.6 + 0.8, v: Math.random() * 0.12 + 0.02, p: Math.random() * 6.28, c: roll < 0.16 ? "#c4b5fd" : roll < 0.24 ? "#f0abfc" : "#ffffff" };
      });
      draw(performance.now());
    };
    const frame = (ts: number) => {
      if (!document.hidden && ts - last > 40) {
        for (const st of stars) {
          st.y -= st.v;
          if (st.y < -2) {
            st.y = H + 2;
            st.x = Math.random() * W;
          }
        }
        draw(ts);
        last = ts;
      }
      raf = requestAnimationFrame(frame);
    };
    resize();
    window.addEventListener("resize", resize);
    if (!reduce) raf = requestAnimationFrame(frame);
    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <canvas ref={ref} id="void-bg" aria-hidden="true" />
  );
}
