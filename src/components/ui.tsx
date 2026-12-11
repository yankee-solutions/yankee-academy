import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link, NavLink, Navigate, useLocation } from "react-router-dom";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { LINES } from "../data/curriculum";

export const SITE = "https://yankee-solutions.com";

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · Yankee AI Academy` : "Yankee AI Academy: practical AI, sales and marketing courses";
  }, [title]);
}

const cssVars = (v: Record<string, string | number>) => v as CSSProperties;
export const lineStyle = (color: string, extra: Record<string, string | number> = {}) => cssVars({ "--c": color, ...extra });

export function Chip({ color, children, to }: { color: string; children: ReactNode; to?: string }) {
  return to ? (
    <Link className="chip" to={to} style={lineStyle(color)}><i aria-hidden="true" />{children}</Link>
  ) : (
    <span className="chip" style={lineStyle(color)}><i aria-hidden="true" />{children}</span>
  );
}

export function Bar({ share, color, label }: { share: number; color?: string; label: string }) {
  return (
    <div className="bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}
      style={cssVars({ "--p": share, ...(color ? { "--c": color } : {}) })}>
      <i />
    </div>
  );
}

export function Ring({ share, color, size = 92, children }: { share: number; color?: string; size?: number; children?: ReactNode }) {
  const r = 40, c = 2 * Math.PI * r;
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg className="ring" viewBox="0 0 100 100" style={cssVars({ "--size": size + "px", ...(color ? { "--c": color } : {}) })} aria-hidden="true">
        <circle className="bg" cx="50" cy="50" r={r} />
        <circle className="fg" cx="50" cy="50" r={r} strokeDasharray={c} strokeDashoffset={c * (1 - share)} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontFamily: "var(--display)", fontWeight: 700 }}>{children}</div>
    </div>
  );
}

/** The six Academy lines drawn as a transit map. Used on the landing and sign-in pages. */
export function TransitArt({ className = "hero-map", animate = true }: { className?: string; animate?: boolean }) {
  const paths = [
    "M40 60 H200 Q240 60 240 100 V170 Q240 210 280 210 H520",
    "M40 140 H140 Q180 140 180 180 V300 Q180 340 220 340 H520",
    "M120 20 V100 Q120 130 150 130 H330 Q360 130 360 160 V380",
    "M40 260 H300 Q340 260 340 220 V60 Q340 30 370 30 H520",
    "M40 380 H260 Q300 380 300 340 V250 Q300 210 340 210 H440 Q480 210 480 170 V20",
    "M440 380 V300 Q440 270 410 270 H40",
  ];
  const stops: [number, number][] = [[240, 130], [180, 240], [360, 260], [340, 130], [300, 300], [120, 60], [420, 210], [200, 60], [260, 340], [460, 30]];
  return (
    <svg className={className} viewBox="0 0 540 400" role="img" aria-label="Six course lines drawn as a transit map">
      {paths.map((d, i) => (
        <path key={i} d={d} stroke={LINES[i].color} style={cssVars({ "--len": 900, "--d": animate ? `${i * 0.12}s` : "0s" })} />
      ))}
      {stops.map(([x, y], k) => (
        <circle key={k} cx={x} cy={y} r="9" style={cssVars({ "--d": animate ? `${0.8 + k * 0.06}s` : "0s" })} />
      ))}
    </svg>
  );
}

export function Burst({ color, show }: { color: string; show: boolean }) {
  if (!show) return null;
  const bits = Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2, d = 120 + (i % 5) * 30;
    return { x: Math.cos(a) * d + "px", y: Math.sin(a) * d - 80 + "px", r: (i * 47) % 360 + "deg", c: i % 3 ? color : "var(--fg)" };
  });
  return (
    <div className="burst" aria-hidden="true">
      {bits.map((b, i) => <i key={i} style={cssVars({ "--x": b.x, "--y": b.y, "--r": b.r, "--c": b.c })} />)}
    </div>
  );
}

export function RequireAuth({ children, staff, admin }: { children: ReactNode; staff?: boolean; admin?: boolean }) {
  const { loading, profile } = useSession();
  const loc = useLocation();
  if (loading) return <div className="wrap page" aria-busy="true"><p className="muted">Loading…</p></div>;
  if (!profile) return <Navigate to={`/sign-in?next=${encodeURIComponent(loc.pathname)}`} replace />;
  if (admin && profile.role !== "admin") return <Navigate to="/home" replace />;
  if (staff && profile.role === "learner") return <Navigate to="/home" replace />;
  return <>{children}</>;
}

function ThemeButton() {
  const [t, setT] = useState(() => document.documentElement.dataset.theme || "dark");
  useEffect(() => {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem("ya-theme", t); } catch { /* ignore */ }
  }, [t]);
  return (
    <button className="icon-btn" onClick={() => setT(t === "dark" ? "light" : "dark")} aria-label={t === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        {t === "dark" ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></> : <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />}
      </svg>
    </button>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { profile, toastMsg } = useSession();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      {api.mode === "demo" && (
        <div className="demo-bar" role="note">Preview mode: accounts aren't connected yet, so your progress is saved in this browser only.</div>
      )}
      <header className="top">
        <div className="wrap">
          <Link className="brand" to={profile ? "/home" : "/"} aria-label="Yankee AI Academy, home">
            <img src={`${import.meta.env.BASE_URL}ys-monogram.png`} alt="" width="23" height="34" />
            Yankee <span>Academy</span>
          </Link>
          <nav className={"main" + (open ? " open" : "")} id="mainnav" aria-label="Main">
            <NavLink to="/courses">Courses</NavLink>
            {profile && <NavLink to="/home">My learning</NavLink>}
            {profile && profile.role !== "learner" && <NavLink to="/trainer">Trainer</NavLink>}
            {profile?.role === "admin" && <NavLink to="/admin">Admin</NavLink>}
            {profile ? <NavLink to="/account">Account</NavLink> : <NavLink to="/sign-in">Sign in</NavLink>}
            {!profile && <NavLink to="/join" className="phone-only">Join free</NavLink>}
          </nav>
          {!profile && <Link className="btn primary small" to="/join">Join free</Link>}
          <ThemeButton />
          <button className="icon-btn menu-btn" aria-expanded={open} aria-controls="mainnav" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d={open ? "M6 6l12 12M18 6 6 18" : "M4 8h16M4 16h16"} />
            </svg>
          </button>
        </div>
      </header>
      <main id="main" tabIndex={-1}>{children}</main>
      <footer className="foot">
        <div className="wrap">
          <span>© {new Date().getFullYear()} Yankee Solutions · Nairobi, Kenya</span>
          <nav aria-label="Footer">
            <a href={SITE}>Yankee Solutions</a>
            <a href={`${SITE}/academy/`}>Course map</a>
            <Link to="/privacy">Privacy</Link>
            <a href="mailto:info@yankee-solutions.com">info@yankee-solutions.com</a>
          </nav>
        </div>
      </footer>
      <div className={"toast" + (toastMsg ? " on" : "")} role="status" aria-live="polite">{toastMsg}</div>
    </>
  );
}
