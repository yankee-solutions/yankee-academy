import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../lib/api";
import type { LearnerRow, PublicCertificate, PublicTrackCertificate, Role, Submission } from "../lib/backend";
import { errorText, useSession } from "../lib/session";
import { COURSES, LINES, course, lineById } from "../data/curriculum";
import { usePageTitle } from "../components/ui";

const date = (s: string) => new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function Trainer() {
  usePageTitle("Trainer");
  const { toast } = useSession();
  const [subs, setSubs] = useState<Submission[] | null>(null);
  const [learners, setLearners] = useState<LearnerRow[] | null>(null);
  const [err, setErr] = useState("");
  const [filter, setFilter] = useState<"submitted" | "all">("submitted");
  const load = async () => {
    try { const [s, l] = await Promise.all([api.allSubmissions(), api.learners()]); setSubs(s); setLearners(l); }
    catch (x) { setErr(errorText(x)); }
  };
  useEffect(() => { load(); }, []);
  const review = async (s: Submission, status: "approved" | "changes_requested") => {
    const box = document.getElementById("fb-" + s.id) as HTMLTextAreaElement | null;
    const exam = COURSES[s.courseId]?.exam;
    if (exam) {
      const missed = exam.checks.filter((_, i) => !(document.getElementById(`rb-${s.id}-${i}`) as HTMLInputElement | null)?.checked);
      if (status === "approved" && missed.length) return toast(`Tick all ${exam.checks.length} checks before approving, or ask for changes.`);
      if (status === "changes_requested" && box && !box.value.trim() && missed.length) box.value = "Not yet met:\n- " + missed.join("\n- ");
    }
    const feedback = box?.value || "";
    if (status === "changes_requested" && !feedback.trim()) return toast("Add feedback so the learner knows what to change.");
    try { await api.review(s.id, status, feedback); toast(status === "approved" ? "Approved." : "Sent back with feedback."); load(); }
    catch (x) { toast(errorText(x)); }
  };
  const shown = (subs || []).filter((s) => filter === "all" || s.status === "submitted");
  return (
    <div className="wrap page">
      <span className="eyebrow">Trainer</span>
      <h1>Projects to <em>review.</em></h1>
      {err && <div className="alert err" role="alert">{err}</div>}
      <div className="goal-row" role="group" aria-label="Filter" style={{ margin: "10px 0 18px" }}>
        <button aria-pressed={filter === "submitted"} onClick={() => setFilter("submitted")}>Waiting ({(subs || []).filter((s) => s.status === "submitted").length})</button>
        <button aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All</button>
      </div>
      {subs && !shown.length && <p className="muted">Nothing waiting for review.</p>}
      <div style={{ display: "grid", gap: 12 }}>
        {shown.map((s) => (
          <div className="card" key={s.id}>
            <div className="tagrow"><span>{COURSES[s.courseId]?.title || s.courseId}</span><span>{s.learner || "Learner"}</span><span>{date(s.createdAt)}</span><span className={"status " + s.status}>{s.status.replace("_", " ")}</span></div>
            <p style={{ margin: "10px 0", wordBreak: "break-all" }}><a href={s.url} target="_blank" rel="noopener noreferrer nofollow">{s.url}</a></p>
            {s.note && <p className="muted" style={{ marginTop: 0 }}>{s.note}</p>}
            <p className="small muted" style={{ marginTop: 0 }}>Brief: {COURSES[s.courseId]?.project}</p>
            {COURSES[s.courseId]?.exam && <Rubric id={s.id} courseId={s.courseId} checks={COURSES[s.courseId]!.exam!.checks} />}
            <label className="field"><span>Feedback</span><textarea id={"fb-" + s.id} defaultValue={s.feedback || ""} maxLength={2000} /></label>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button className="btn primary small" onClick={() => review(s, "approved")}>Approve</button>
              <button className="btn small" onClick={() => review(s, "changes_requested")}>Ask for changes</button>
            </div>
          </div>
        ))}
      </div>

      <section className="section" style={{ paddingTop: 56 }}>
        <h2>Learners</h2>
        {learners && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Lessons</th><th>Certificates</th></tr></thead>
              <tbody>{learners.map((l) => <tr key={l.id}><td>{l.fullName || "—"}</td><td>{l.email}</td><td>{date(l.createdAt)}</td><td>{l.lessonsDone}</td><td>{l.certificates}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export function Admin() {
  usePageTitle("Admin");
  const { profile, toast } = useSession();
  const [rows, setRows] = useState<LearnerRow[] | null>(null);
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const load = async () => { try { setRows(await api.learners()); } catch (x) { setErr(errorText(x)); } };
  useEffect(() => { load(); }, []);
  const change = async (r: LearnerRow, role: Role) => {
    if (role === r.role) return;
    if (!window.confirm(`Make ${r.fullName || r.email} a ${role}?`)) return load();
    try { await api.setRole(r.id, role); toast("Role updated."); load(); } catch (x) { toast(errorText(x)); load(); }
  };
  const shown = (rows || []).filter((r) => !q || (r.fullName + " " + r.email).toLowerCase().includes(q.toLowerCase()));
  const staff = (rows || []).filter((r) => r.role !== "learner");
  return (
    <div className="wrap page">
      <span className="eyebrow">Admin</span>
      <h1>People and <em>roles.</em></h1>
      <p className="lead">Everyone who joins is a learner. Only admins can make someone a trainer or admin, here.</p>
      {err && <div className="alert err" role="alert">{err}</div>}
      {rows && <p className="muted">{rows.length} accounts · {staff.length} trainers and admins: {staff.map((s) => s.fullName || s.email).join(", ") || "none"}</p>}
      <label className="field" style={{ maxWidth: 380 }}><span>Search</span><input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or email" /></label>
      {rows && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Lessons</th><th>Role</th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td>{r.fullName || "—"}</td><td>{r.email}</td><td>{date(r.createdAt)}</td><td>{r.lessonsDone}</td>
                  <td>
                    <label className="sr" htmlFor={"role-" + r.id}>Role for {r.email}</label>
                    <select id={"role-" + r.id} value={r.role} onChange={(e) => change(r, e.target.value as Role)} disabled={r.id === profile?.id} style={{ minHeight: 40, padding: "6px 10px" }}>
                      <option value="learner">Learner</option><option value="trainer">Trainer</option><option value="admin">Admin</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function CertificatePage() {
  const { code } = useParams();
  const [cert, setCert] = useState<PublicCertificate | null | undefined>(undefined);
  usePageTitle((code || "").toLowerCase() === "sample" ? "Sample certificate" : "Certificate");
  const sample = (code || "").toLowerCase() === "sample";
  const sampleCourse = sample ? course(new URLSearchParams(location.search).get("course") || "") || Object.values(COURSES)[0] : undefined;
  useEffect(() => {
    if (sampleCourse) { setCert({ name: "Your Name Here", courseId: sampleCourse.id, courseTitle: sampleCourse.title, issuedAt: new Date().toISOString(), projectApproved: true }); return; }
    api.verify(code || "").then(setCert).catch(() => setCert(null));
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  if (cert === undefined) return <div className="wrap page"><p className="muted">Checking certificate…</p></div>;
  if (!cert) return (
    <div className="narrow page"><span className="eyebrow">Certificate check</span><h1>No certificate <em>found.</em></h1>
      <p className="lead">There's no Yankee AI Academy certificate with the code “{code}”. Check the code and try again.</p></div>
  );
  const c = course(cert.courseId);
  const line = c ? LINES.find((l) => l.id === c.lines[0]) : undefined;
  const url = `${location.origin}/certificate/${code}`;
  return (
    <div className="wrap page">
      {sample && (
        <div className="alert no-print" role="note" style={{ marginBottom: 16 }}>
          <b>Sample certificate.</b> This is what you get when you finish every lesson of a course and submit its project. Yours shows your name, the date and a code anyone can check here.
        </div>
      )}
      <div className="cert" style={sample ? { position: "relative" } : undefined}>
        {sample && <div aria-hidden="true" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none", fontFamily: "var(--display)", fontWeight: 800, fontSize: "clamp(48px, 12vw, 140px)", color: "rgba(80,90,110,.12)", transform: "rotate(-18deg)", letterSpacing: ".08em" }}>SAMPLE</div>}
        <svg className="bars" viewBox="0 0 200 200" aria-hidden="true">
          {LINES.map((l, i) => <path key={l.id} d={`M${30 + i * 24} 0 V${120 - i * 8} Q${30 + i * 24} ${150 - i * 8} ${60 + i * 24} ${150 - i * 8} H220`} stroke={l.colorLight} strokeWidth="9" fill="none" strokeLinecap="round" />)}
        </svg>
        <div className="cert-brand" style={{ position: "relative", display: "flex", alignItems: "center", gap: 10, fontFamily: "var(--display)", fontWeight: 700 }}>
          <img src={`${import.meta.env.BASE_URL}ys-monogram.png`} alt="" width="23" height="34" /> Yankee AI Academy
        </div>
        <p className="mono" style={{ marginTop: 40, color: "#444a5c" }}>CERTIFICATE OF COMPLETION</p>
        <p style={{ margin: "6px 0 0" }}>This certifies that</p>
        <p className="name">{cert.name}</p>
        <p style={{ margin: 0 }}>completed every lesson and submitted the final project for</p>
        <h1 style={{ marginTop: 10 }}>{cert.courseTitle}</h1>
        {cert.projectApproved && <p style={{ fontWeight: 600, color: "#3d6a00" }}>Project reviewed and approved by a Yankee trainer.</p>}
        <div className="meta">
          <span>ISSUED {date(cert.issuedAt).toUpperCase()}</span>
          {line && <span style={{ color: line.colorLight }}>{line.name.toUpperCase()}</span>}
          <span>CODE {code?.toUpperCase()}</span>
          <span>CHECK AT {url.replace(/^https?:\/\//, "").toUpperCase()}</span>
        </div>
      </div>
      {sample ? (
        <div className="no-print" style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 20 }}>
          {c && <Link className="btn primary" to={`/courses/${c.id}`}>Start this course</Link>}
          <Link className="btn" to="/courses">See all courses</Link>
        </div>
      ) : (
      <div className="no-print" style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 20 }}>
        <button className="btn primary" onClick={() => window.print()}>Print or save as PDF</button>
        <a className="btn" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">Share on LinkedIn</a>
        {c && <Link className="btn" to={`/courses/${c.id}`}>About this course</Link>}
      </div>
      )}
    </div>
  );
}

/** Trainer checklist for a practical exam. Approve needs every box ticked; unticked items prefill feedback. */
function Rubric({ id, courseId, checks }: { id: string; courseId: string; checks: string[] }) {
  const [answers, setAnswers] = useState<string[] | null>(null);
  const loadKey = () => { if (answers === null) api.examKey(courseId).then(setAnswers).catch(() => setAnswers([])); };
  return (
    <div className="rubric">
      <b>Marking checklist</b>
      {checks.map((c, i) => (
        <label key={i}><input type="checkbox" id={`rb-${id}-${i}`} /> <span>{c}</span></label>
      ))}
      <details style={{ marginTop: 6 }} onToggle={loadKey}><summary className="small">Answer key</summary>
        {answers === null ? <p className="small muted">Loading…</p>
          : answers.length ? <ul className="small" style={{ margin: "6px 0 0" }}>{answers.map((a, i) => <li key={i}>{a}</li>)}</ul>
          : <p className="small muted">No fixed answers for this exam: mark against the checklist.</p>}
      </details>
    </div>
  );
}

export function TrackCertificatePage() {
  const { code } = useParams();
  const sample = (code || "").toLowerCase() === "sample";
  const [cert, setCert] = useState<PublicTrackCertificate | null | undefined>(undefined);
  usePageTitle(sample ? "Sample track certificate" : "Track certificate");
  useEffect(() => {
    if (sample) {
      const t = lineById(new URLSearchParams(location.search).get("track") || "") || LINES[0];
      setCert({ name: "Your Name Here", trackId: t.id, trackName: t.name, issuedAt: new Date().toISOString(), courseCount: t.courses.length, approvedCount: t.courses.length });
      return;
    }
    api.verifyTrack(code || "").then(setCert).catch(() => setCert(null));
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  if (cert === undefined) return <div className="wrap page"><p className="muted">Checking certificate…</p></div>;
  if (!cert) return (
    <div className="narrow page"><span className="eyebrow">Certificate check</span><h1>No certificate <em>found.</em></h1>
      <p className="lead">There's no Yankee AI Academy track certificate with the code “{code}”. Check the code and try again.</p></div>
  );
  const t = lineById(cert.trackId);
  const color = t?.colorLight || "#3d6a00"; // the darker shade reads on the cream certificate
  const band = t?.color || color;
  const url = `${location.origin}/track-certificate/${sample ? "sample" : code}`;
  return (
    <div className="wrap page">
      {sample && (
        <div className="alert no-print" role="note" style={{ marginBottom: 16 }}>
          <b>Sample track certificate.</b> Earn this by getting the certificate for every course in the {cert.trackName} track ({cert.courseCount} courses). Yours shows your name, the date and a code anyone can check here.
        </div>
      )}
      <div className="cert cert-track" style={{ borderTop: `10px solid ${band}` }}>
        {sample && <div aria-hidden="true" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none", fontFamily: "var(--display)", fontWeight: 800, fontSize: "clamp(48px, 12vw, 140px)", color: "rgba(80,90,110,.12)", transform: "rotate(-18deg)", letterSpacing: ".08em" }}>SAMPLE</div>}
        <svg className="bars" viewBox="0 0 200 200" aria-hidden="true">
          {LINES.map((l, i) => <path key={l.id} d={`M${30 + i * 24} 0 V${120 - i * 8} Q${30 + i * 24} ${150 - i * 8} ${60 + i * 24} ${150 - i * 8} H220`} stroke={l.id === cert.trackId ? l.colorLight : "#d9d6c8"} strokeWidth={l.id === cert.trackId ? 13 : 7} fill="none" strokeLinecap="round" />)}
        </svg>
        <div className="cert-brand" style={{ position: "relative", display: "flex", alignItems: "center", gap: 10, fontFamily: "var(--display)", fontWeight: 700 }}>
          <img src={`${import.meta.env.BASE_URL}ys-monogram.png`} alt="" width="23" height="34" /> Yankee AI Academy
        </div>
        <p className="mono" style={{ marginTop: 40, color }}>TRACK CERTIFICATE · {cert.courseCount} COURSES</p>
        <p style={{ margin: "6px 0 0" }}>This certifies that</p>
        <p className="name">{cert.name}</p>
        <p style={{ margin: 0 }}>completed every course in the track</p>
        <h1 style={{ marginTop: 10, color }}>{cert.trackName}</h1>
        {t && (
          <ol className="track-courses" style={{ position: "relative" }}>
            {t.courses.map((cid) => <li key={cid}>{COURSES[cid]?.title || cid}</li>)}
          </ol>
        )}
        {cert.approvedCount > 0 && <p style={{ fontWeight: 600, color: "#3d6a00" }}>{cert.approvedCount === cert.courseCount ? "Every project" : `${cert.approvedCount} of ${cert.courseCount} projects`} reviewed and approved by a Yankee trainer.</p>}
        <div className="meta">
          <span>ISSUED {date(cert.issuedAt).toUpperCase()}</span>
          <span>CODE {(sample ? "SAMPLE" : code || "").toUpperCase()}</span>
          <span>CHECK AT {url.replace(/^https?:\/\//, "").toUpperCase()}</span>
        </div>
      </div>
      <div className="no-print" style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 20 }}>
        {sample ? (
          <>{t && <Link className="btn primary" to={`/lines/${t.slug}`}>See the {t.name} track</Link>}<Link className="btn" to="/courses">See all courses</Link></>
        ) : (
          <>
            <button className="btn primary" onClick={() => window.print()}>Print or save as PDF</button>
            <a className="btn" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">Share on LinkedIn</a>
            {t && <Link className="btn" to={`/lines/${t.slug}`}>About this track</Link>}
          </>
        )}
      </div>
    </div>
  );
}

export function Privacy() {
  usePageTitle("Privacy");
  return (
    <div className="narrow page prose">
      <span className="eyebrow">Privacy</span>
      <h1>Privacy, <em>in plain words.</em></h1>
      <p className="muted">How the Yankee AI Academy (learn.yankee-solutions.com) handles your information. Written to follow the spirit of Kenya's Data Protection Act, 2019; it isn't legal advice.</p>
      <h3>What we keep</h3>
      <ul>
        <li>Your account: name, email and a securely stored password (we never see your password).</li>
        <li>Your learning: lessons you mark as done, project links you submit, trainer feedback and certificates.</li>
      </ul>
      <h3>Who can see it</h3>
      <ul>
        <li>You see your own learning. Yankee trainers and admins can see learners' progress and projects so they can review them.</li>
        <li>Your certificate (your name, the course and the date) can be checked by anyone who has its code, so employers can verify it.</li>
        <li>We don't sell your data or show you ads. There are no tracking or advertising cookies.</li>
      </ul>
      <h3>Where it's stored</h3>
      <p>Accounts and progress are stored with Supabase, and the site is served by Cloudflare. Both protect data in transit with encryption.</p>
      <h3>The chat assistant</h3>
      <p>The chat bubble is the Yankee Assistant, run by Yankee at assistant.yankee-solutions.com. Your browser loads it from there, and anything you type in the chat is sent there so it can answer. Please don't share passwords, M-Pesa PINs or card details in the chat.</p>
      <h3>Your rights</h3>
      <p>You can ask for a copy of your data, ask us to correct it, or delete your account: email <a href="mailto:info@yankee-solutions.com">info@yankee-solutions.com</a> from the address you signed up with. We reply within 7 working days. You can also complain to the Office of the Data Protection Commissioner (ODPC).</p>
      <h3>Project links</h3>
      <p>Only share links to work you're happy for a trainer to see. Don't put passwords, ID numbers or customers' private data in your projects.</p>
    </div>
  );
}
