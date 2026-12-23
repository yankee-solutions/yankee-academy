import { useState, type FormEvent } from "react";
import { Link, NavLink, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { passwordProblem } from "../lib/backend";
import { courseShare, errorText, resumePoint, useSession } from "../lib/session";
import { COURSES, GOALS, LINES, course, homeLine } from "../data/curriculum";
import { Bar, Ring, TransitArt, lineStyle, usePageTitle } from "../components/ui";
import { CourseCard } from "./Public";

/** Only allow in-app paths after sign-in (no open redirects). */
export function safeNext(n: string | null, fallback = "/home") {
  return n && n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") ? n : fallback;
}

function Password({ value, onChange, auto, label = "Password", hint }: { value: string; onChange: (v: string) => void; auto: string; label?: string; hint?: string }) {
  const [show, setShow] = useState(false);
  return (
    <label className="field"><span>{label}</span>
      <div className="pw">
        <input type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={auto} required minLength={8} />
        <button type="button" onClick={() => setShow(!show)} aria-pressed={show} aria-label={show ? "Hide password" : "Show password"}>{show ? "Hide" : "Show"}</button>
      </div>
      {hint && <small>{hint}</small>}
    </label>
  );
}

function AuthShell({ children, quote }: { children: React.ReactNode; quote: string }) {
  return (
    <div className="auth">
      <div className="auth-art"><TransitArt className="" animate={false} /><blockquote>{quote}</blockquote></div>
      <div className="auth-form"><div className="inner">{children}</div></div>
    </div>
  );
}

const Tabs = () => (
  <nav className="tabs" aria-label="Account">
    <NavLink to="/join">Join</NavLink>
    <NavLink to="/sign-in">Sign in</NavLink>
  </nav>
);

export function Join() {
  usePageTitle("Join free");
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const { refresh } = useSession();
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [pw, setPw] = useState("");
  const [err, setErr] = useState(""); const [sent, setSent] = useState(false); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    if (!name.trim()) return setErr("Please add your name. It goes on your certificates.");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr("Please enter a valid email address.");
    const p = passwordProblem(pw); if (p) return setErr(p);
    setBusy(true);
    try {
      const r = await api.signUp(name, email.trim(), pw);
      if (r.needsConfirm) setSent(true);
      else { await refresh(); nav(safeNext(sp.get("next"))); }
    } catch (x) { setErr(errorText(x)); } finally { setBusy(false); }
  };
  return (
    <AuthShell quote="Ten minutes a day. Something useful by Friday.">
      <Tabs />
      {sent ? (
        <div className="alert ok" role="status"><b>Check your email.</b> We sent a link to {email}. Open it to confirm your account, then sign in.</div>
      ) : (
        <form onSubmit={submit} noValidate>
          <h1 style={{ fontSize: "2rem" }}>Join the Academy</h1>
          <p className="muted" style={{ marginTop: -6 }}>Free. Every course, every lesson.</p>
          {err && <div className="alert err" role="alert">{err}</div>}
          <label className="field"><span>Full name</span><input type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} required /><small>As you want it on your certificates.</small></label>
          <label className="field"><span>Email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label>
          <Password value={pw} onChange={setPw} auto="new-password" hint="At least 8 characters, with letters and a number." />
          <button className="btn primary" style={{ width: "100%" }} disabled={busy}>{busy ? "Creating your account…" : "Join free"}</button>
          <p className="muted small" style={{ marginTop: 14 }}>By joining you agree to how we handle your data in our <Link to="/privacy">privacy notice</Link>.</p>
        </form>
      )}
    </AuthShell>
  );
}

export function SignIn() {
  usePageTitle("Sign in");
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const { refresh } = useSession();
  const [email, setEmail] = useState(""); const [pw, setPw] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try { await api.signIn(email.trim(), pw); await refresh(); nav(safeNext(sp.get("next"))); }
    catch (x) { setErr(errorText(x)); } finally { setBusy(false); }
  };
  return (
    <AuthShell quote="Welcome back. Pick up where you left off.">
      <Tabs />
      <form onSubmit={submit} noValidate>
        <h1 style={{ fontSize: "2rem" }}>Sign in</h1>
        {err && <div className="alert err" role="alert">{err}</div>}
        <label className="field"><span>Email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label>
        <Password value={pw} onChange={setPw} auto="current-password" />
        <p style={{ margin: "-6px 0 18px" }}><Link to="/forgot-password" className="small">Forgot your password?</Link></p>
        <button className="btn primary" style={{ width: "100%" }} disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </AuthShell>
  );
}

export function Forgot() {
  usePageTitle("Reset your password");
  const [email, setEmail] = useState(""); const [done, setDone] = useState(false); const [err, setErr] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    try { await api.sendReset(email.trim()); setDone(true); } catch (x) { setErr(errorText(x)); }
  };
  return (
    <AuthShell quote="It happens. Let's get you back in.">
      <h1 style={{ fontSize: "2rem" }}>Reset your password</h1>
      {done ? <div className="alert ok" role="status">If there's an account for {email}, we've sent a link to set a new password. Check your inbox and spam folder.</div> : (
        <form onSubmit={submit} noValidate>
          <p className="muted">We'll email you a link to choose a new password.</p>
          {err && <div className="alert err" role="alert">{err}</div>}
          <label className="field"><span>Email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label>
          <button className="btn primary" style={{ width: "100%" }}>Send reset link</button>
        </form>
      )}
      <p style={{ marginTop: 18 }}><Link to="/sign-in">Back to sign in</Link></p>
    </AuthShell>
  );
}

export function ResetPassword() {
  usePageTitle("Choose a new password");
  const nav = useNavigate();
  const [pw, setPw] = useState(""); const [err, setErr] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    const p = passwordProblem(pw); if (p) return setErr(p);
    try { await api.updatePassword(pw); nav("/home"); } catch (x) { setErr(errorText(x)); }
  };
  return (
    <AuthShell quote="New password, same progress.">
      <form onSubmit={submit} noValidate>
        <h1 style={{ fontSize: "2rem" }}>Choose a new password</h1>
        {err && <div className="alert err" role="alert">{err}</div>}
        <Password value={pw} onChange={setPw} auto="new-password" label="New password" hint="At least 8 characters, with letters and a number." />
        <button className="btn primary" style={{ width: "100%" }}>Save password</button>
      </form>
    </AuthShell>
  );
}

export function Home() {
  const { profile, progress, certs, trackCerts, subs } = useSession();
  usePageTitle("My learning");
  const first = (profile?.fullName || "").split(" ")[0];
  const resume = resumePoint(progress);
  const rc = resume && course(resume.courseId);
  const started = Object.keys(progress).filter((id) => (progress[id] || []).length && COURSES[id]);
  const lessonsDone = Object.values(progress).reduce((n, a) => n + a.length, 0);
  return (
    <div className="wrap page">
      <span className="eyebrow">My learning</span>
      <h1>{first ? <>Hi {first}. <em>Keep moving.</em></> : <>Your <em>learning.</em></>}</h1>
      <div className="grid" style={{ marginTop: 26 }}>
        {rc ? (
          <Link to={`/courses/${rc.id}/lessons/${resume!.lesson + 1}`} className="card line-card" style={lineStyle(homeLine(rc).color)}>
            <span className="mono" style={{ color: "var(--c)" }}>CONTINUE</span>
            <h3>{rc.lessons[resume!.lesson].title}</h3>
            <p>{rc.title} · lesson {resume!.lesson + 1} of {rc.lessons.length}</p>
            <Bar share={courseShare(progress, rc.id)} color={homeLine(rc).color} label={`${rc.title} progress`} />
          </Link>
        ) : (
          <div className="card">
            <span className="mono" style={{ color: "var(--lime)" }}>START HERE</span>
            <h3 style={{ marginTop: 8 }}>Pick a goal</h3>
            <div style={{ display: "grid", gap: 8 }}>
              {GOALS.slice(0, 4).map((g) => <Link key={g.id} to={`/courses/${g.route[0]}`} className="small">{g.name} →</Link>)}
            </div>
          </div>
        )}
        <div className="card" style={{ display: "flex", gap: 18, alignItems: "center" }}>
          <Ring share={Math.min(1, lessonsDone / 20)}>{lessonsDone}</Ring>
          <div><b>Lessons done</b><div className="muted small">{certs.length} certificate{certs.length === 1 ? "" : "s"}{trackCerts.length ? ` · ${trackCerts.length} track certificate${trackCerts.length === 1 ? "" : "s"}` : ""} · {subs.length} project{subs.length === 1 ? "" : "s"} submitted</div></div>
        </div>
      </div>

      <section className="section" style={{ paddingTop: 50 }}>
        <h2>Your lines</h2>
        <div className="grid">
          {LINES.map((l) => {
            const share = l.courses.reduce((s, id) => s + courseShare(progress, id), 0) / l.courses.length;
            return (
              <Link key={l.id} to={`/lines/${l.slug}`} className="card line-card" style={lineStyle(l.color)}>
                <h3>{l.name}</h3>
                <Bar share={share} color={l.color} label={`${l.name} progress`} />
                <div className="meta"><span>{Math.round(share * 100)}%</span><span>{l.courses.length} courses</span></div>
              </Link>
            );
          })}
        </div>
      </section>

      {started.length > 0 && (
        <section className="section" style={{ paddingTop: 50 }}>
          <h2>In progress</h2>
          <div className="grid">{started.map((id) => <CourseCard key={id} id={id} color={homeLine(COURSES[id]).color} />)}</div>
        </section>
      )}

      {trackCerts.length > 0 && (
        <section className="section" style={{ paddingTop: 50 }}>
          <h2>Track certificates</h2>
          <div className="grid">
            {trackCerts.map((t) => {
              const line = LINES.find((x) => x.id === t.trackId);
              return (
                <Link key={t.code} to={`/track-certificate/${t.code}`} className="card line-card" style={lineStyle(line?.color || "#3d6a00")}>
                  <h3>{line?.name || t.trackId}</h3><div className="meta"><span>{t.code}</span><span>{new Date(t.issuedAt).toLocaleDateString("en-GB")}</span><span>{line?.courses.length} courses</span></div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {certs.length > 0 && (
        <section className="section" style={{ paddingTop: 50 }}>
          <h2>Certificates</h2>
          <div className="grid">
            {certs.map((c) => (
              <Link key={c.code} to={`/certificate/${c.code}`} className="card line-card" style={lineStyle(homeLine(COURSES[c.courseId]).color)}>
                <h3>{COURSES[c.courseId]?.title}</h3><div className="meta"><span>{c.code}</span><span>{new Date(c.issuedAt).toLocaleDateString("en-GB")}</span></div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function AccountPage() {
  usePageTitle("Account");
  const { profile, refresh, toast } = useSession();
  const nav = useNavigate();
  const [name, setName] = useState(profile?.fullName || "");
  const [pw, setPw] = useState(""); const [err, setErr] = useState("");
  if (!profile) return null;
  const saveName = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    if (!name.trim()) return setErr("Your name can't be empty.");
    try { await api.updateName(name); await refresh(); toast("Name saved."); } catch (x) { setErr(errorText(x)); }
  };
  const savePw = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    const p = passwordProblem(pw); if (p) return setErr(p);
    try { await api.updatePassword(pw); setPw(""); toast("Password changed."); } catch (x) { setErr(errorText(x)); }
  };
  return (
    <div className="narrow page">
      <span className="eyebrow">Account</span>
      <h1>Your <em>account.</em></h1>
      <p className="muted">{profile.email} · {profile.role === "learner" ? "Learner" : profile.role === "trainer" ? "Trainer" : "Admin"}</p>
      {err && <div className="alert err" role="alert">{err}</div>}
      <form className="box" onSubmit={saveName}>
        <h3>Name</h3>
        <label className="field"><span>Full name (shown on certificates)</span><input type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} /></label>
        <button className="btn small">Save name</button>
      </form>
      {api.mode === "live" && (
        <form className="box" onSubmit={savePw}>
          <h3>Password</h3>
          <Password value={pw} onChange={setPw} auto="new-password" label="New password" hint="At least 8 characters, with letters and a number." />
          <button className="btn small">Change password</button>
        </form>
      )}
      <div className="box">
        <h3>Your data</h3>
        <p className="muted" style={{ marginTop: 0 }}>To get a copy of your data or delete your account, email <a href="mailto:info@yankee-solutions.com?subject=Academy%20account">info@yankee-solutions.com</a> from this address.</p>
        <button className="btn small" onClick={async () => { await api.signOut(); await refresh(); nav("/"); }}>Sign out</button>
      </div>
    </div>
  );
}
