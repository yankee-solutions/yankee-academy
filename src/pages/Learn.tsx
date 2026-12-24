import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { LINES, course, homeLine, loadLessons, type Lesson, type Quiz as QuizT } from "../data/curriculum";
import { Burst, Chip, Ring, lineStyle, usePageTitle } from "../components/ui";
import { Markdown } from "../components/Markdown";
import { courseShare, errorText, useSession } from "../lib/session";
import { api } from "../lib/api";
import { cleanUrl } from "../lib/backend";
import NotFound from "./NotFound";

export function CoursePage() {
  const { id } = useParams();
  const c = course(id);
  const { progress, profile, subs, certs } = useSession();
  usePageTitle(c ? c.title : "Not found");
  if (!c) return <NotFound />;
  const l = homeLine(c);
  const done = new Set(progress[c.id] || []);
  const share = courseShare(progress, c.id);
  const next = c.lessons.findIndex((_, i) => !done.has(i));
  const sub = subs.find((s) => s.courseId === c.id);
  const cert = certs.find((x) => x.courseId === c.id);
  const minutes = c.lessons.reduce((m, x) => m + x.minutes, 0);
  return (
    <div style={lineStyle(l.color)}>
      <div className="line-hero">
        <div className="wrap">
          <div className="crumbs"><Link to="/courses">Courses</Link> / <Link to={`/lines/${l.slug}`}>{l.name}</Link> / {c.short}</div>
          <div className="chips" style={{ marginBottom: 14 }}>
            {c.lines.map((x) => { const L = LINES.find((y) => y.id === x)!; return <Chip key={x} color={L.color} to={`/lines/${L.slug}`}>{L.name}</Chip>; })}
          </div>
          <h1>{c.title}</h1>
          <p className="lead">{c.summary}</p>
          <div className="tagrow"><span>{c.level}</span><span>{c.lessons.length} lessons</span><span>{minutes} min of reading</span>{c.exam && <span>Practical exam</span>}<span>about {c.hours} h with practice</span></div>
        </div>
      </div>
      <div className="wrap course-layout" style={{ marginTop: 34 }}>
        <div>
          <h2>Lessons</h2>
          <ol className="station-list" style={{ marginTop: 10 }}>
            {c.lessons.map((ls, i) => (
              <li key={i} className={done.has(i) ? "done" : ""}>
                <Link className="card" to={`/courses/${c.id}/lessons/${i + 1}`}>
                  <div className="tagrow"><span>Lesson {i + 1}</span><span>{ls.minutes} min</span>{done.has(i) && <span style={{ color: "var(--ok)" }}>Done</span>}</div>
                  <h3>{ls.title}</h3>
                </Link>
              </li>
            ))}
            <li className={sub ? "done" : ""}>
              <Link className="card" to={`/courses/${c.id}/project`}>
                <div className="tagrow"><span>Final project</span>{sub && <span style={{ color: "var(--ok)" }}>Submitted</span>}</div>
                <h3>{c.project}</h3>
              </Link>
            </li>
          </ol>
        </div>
        <aside className="side">
          <div className="card" style={{ display: "grid", gap: 16 }}>
            {profile ? (
              <>
                <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
                  <Ring share={share} color={l.color}>{Math.round(share * 100)}%</Ring>
                  <div><b>{done.size} of {c.lessons.length} lessons</b><div className="muted small">{sub ? "Project submitted" : "Project not submitted yet"}</div></div>
                </div>
                {cert ? <Link className="btn primary" to={`/certificate/${cert.code}`}>View your certificate</Link>
                  : next >= 0 ? <Link className="btn primary" to={`/courses/${c.id}/lessons/${next + 1}`}>{done.size ? "Continue" : "Start the course"}</Link>
                  : <Link className="btn primary" to={`/courses/${c.id}/project`}>{sub ? "Get your certificate" : "Do the project"}</Link>}
              </>
            ) : (
              <>
                <p style={{ margin: 0 }}><b>Read any lesson free.</b> Join to save your progress, submit the project and earn a certificate.</p>
                <Link className="btn primary" to={`/join?next=/courses/${c.id}`}>Join free</Link>
                <Link className="btn" to={`/courses/${c.id}/lessons/1`}>Read lesson 1</Link>
              </>
            )}
            {!cert && <Link className="small" to={`/certificate/sample?course=${c.id}`}>See the certificate you'll earn</Link>}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Quiz({ quiz, onRight }: { quiz: QuizT; onRight: () => void }) {
  const [pick, setPick] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const right = checked && pick === quiz.answer;
  return (
    <form className="box quiz" onSubmit={(e) => { e.preventDefault(); if (pick !== null) { setChecked(true); if (pick === quiz.answer) onRight(); } }}>
      <fieldset>
        <legend><span className="mono" style={{ color: "var(--c)", display: "block", marginBottom: 6 }}>QUICK CHECK</span>{quiz.q}</legend>
        {quiz.options.map((o, i) => (
          <label key={i} className={"opt" + (checked && i === quiz.answer ? " right" : checked && i === pick ? " wrong" : "")}>
            <input type="radio" name="q" checked={pick === i} onChange={() => { setPick(i); setChecked(false); }} />
            <span>{o}</span>
          </label>
        ))}
      </fieldset>
      <div aria-live="polite">
        {checked && <p style={{ margin: "12px 0 0" }}><b>{right ? "Right." : "Not quite."}</b> {quiz.why}</p>}
      </div>
      {!checked && <button className="btn small" style={{ marginTop: 10 }} disabled={pick === null}>Check answer</button>}
    </form>
  );
}

export function LessonPage() {
  const { id, n } = useParams();
  const c = course(id);
  const idx = Number(n) - 1;
  const meta = c?.lessons[idx];
  const { profile, progress, toggleLesson } = useSession();
  const nav = useNavigate();
  const [burst, setBurst] = useState(false);
  const [full, setFull] = useState<Lesson | null>(null);
  const [loadErr, setLoadErr] = useState(false);
  usePageTitle(meta ? meta.title : "Not found");
  useEffect(() => {
    setBurst(false); setFull(null); setLoadErr(false);
    if (c && meta) loadLessons(c.id).then((ls) => setFull(ls[idx] || null)).catch(() => setLoadErr(true));
  }, [id, n]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c || !meta) return <NotFound />;
  const ls: Lesson = full || { ...meta, body: "", keyPoints: [], tryIt: "", quiz: null };
  const l = homeLine(c);
  const done = (progress[c.id] || []).includes(idx);
  const last = idx === c.lessons.length - 1;
  const nextHref = last ? `/courses/${c.id}/project` : `/courses/${c.id}/lessons/${idx + 2}`;

  const markDone = async () => {
    if (!profile) return nav(`/join?next=/courses/${c.id}/lessons/${idx + 1}`);
    if (done) return toggleLesson(c.id, idx, false);
    await toggleLesson(c.id, idx, true);
    setBurst(true);
    window.setTimeout(() => setBurst(false), 1000);
  };

  return (
    <article className="narrow lesson" style={lineStyle(l.color)}>
      <Burst color={l.color} show={burst} />
      <div className="crumbs"><Link to={`/courses/${c.id}`}>{c.title}</Link> / Lesson {idx + 1} of {c.lessons.length}</div>
      <div className="lesson-top">
        <div className="tagrow"><span style={{ color: l.color }}>{l.name}</span><span>{ls.minutes} min</span></div>
      </div>
      <h1 style={{ fontSize: "clamp(2rem, 5vw, 3.1rem)" }}>{ls.title}</h1>
      <div className="prose" aria-busy={!full}>
        {full ? <Markdown text={ls.body} /> : loadErr
          ? <div className="alert err" role="alert">This lesson didn't load. Check your connection and <button className="link" onClick={() => location.reload()}>try again</button>.</div>
          : <p className="muted">Loading the lesson…</p>}
      </div>
      {ls.keyPoints.length > 0 && (
        <div className="box"><h3>Key points</h3><ul>{ls.keyPoints.map((k, i) => <li key={i}>{k}</li>)}</ul></div>
      )}
      {ls.tryIt && (
        <div className="box try"><h3>Try it today</h3><p style={{ margin: 0 }}>{ls.tryIt}</p></div>
      )}
      {ls.quiz && <Quiz key={`${id}-${n}`} quiz={ls.quiz} onRight={() => {}} />}
      <div className="lesson-nav">
        {idx > 0 ? <Link className="btn" to={`/courses/${c.id}/lessons/${idx}`}>Previous</Link> : <Link className="btn" to={`/courses/${c.id}`}>Course overview</Link>}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className={"btn done-btn" + (done ? " is-done" : "")} onClick={markDone} aria-pressed={profile ? done : undefined}>
            {!profile ? "Join to save progress" : done ? "Done (undo)" : "Mark as done"}
          </button>
          <Link className="btn primary" to={nextHref}>{last ? "Final project" : "Next lesson"}</Link>
        </div>
      </div>
    </article>
  );
}

export function ProjectPage() {
  const { id } = useParams();
  const c = course(id);
  const { profile, progress, subs, certs, refresh, toast } = useSession();
  const nav = useNavigate();
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  usePageTitle(c ? `Project: ${c.title}` : "Not found");
  if (!c) return <NotFound />;
  const l = homeLine(c);
  const mine = subs.filter((s) => s.courseId === c.id);
  const done = new Set(progress[c.id] || []).size;
  const cert = certs.find((x) => x.courseId === c.id);
  const ready = done >= c.lessons.length && mine.length > 0;

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    const u = cleanUrl(url);
    if (!u) return setErr("Paste a full link, for example a Google Drive, Docs or Canva share link that anyone with the link can view.");
    setBusy(true);
    try {
      await api.submit(c.id, u, note);
      setUrl(""); setNote("");
      await refresh();
      toast("Project submitted.");
    } catch (x) { setErr(errorText(x)); } finally { setBusy(false); }
  };
  const getCert = async () => {
    setBusy(true);
    try {
      const ce = await api.issueCertificate(c.id);
      // If this course was the last one missing in a track, issue that track certificate too.
      const owned = new Set([...certs.map((x) => x.courseId), c.id]);
      const earned: string[] = [];
      for (const t of LINES.filter((x) => x.courses.includes(c.id) && x.courses.every((id) => owned.has(id)))) {
        try { await api.issueTrackCertificate(t.id); earned.push(t.name); } catch { /* shown on the track page instead */ }
      }
      await refresh();
      if (earned.length) toast(`You also earned the ${earned.join(" and ")} track certificate${earned.length > 1 ? "s" : ""}!`);
      nav(`/certificate/${ce.code}`);
    }
    catch (x) { toast(errorText(x)); } finally { setBusy(false); }
  };

  return (
    <div className="narrow page" style={lineStyle(l.color)}>
      <div className="crumbs"><Link to={`/courses/${c.id}`}>{c.title}</Link> / Final project</div>
      <span className="eyebrow" style={{ color: l.color }}>Final project</span>
      <h1 style={{ fontSize: "clamp(2rem, 5vw, 3rem)" }}>{c.project}</h1>
      {c.exam ? (
        <div className="exam">
          <p className="lead">{c.exam.intro}</p>
          <div className="box">
            <h3 style={{ marginTop: 0 }}>{c.exam.title}</h3>
            {c.exam.data.length > 0 && (
              <p style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <b>Practice data:</b>
                {c.exam.data.map((d) => <a key={d.href} className="btn small" href={d.href} download>{d.label}</a>)}
              </p>
            )}
            <ol className="steps">{c.exam.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
            <h3>What to submit</h3>
            <p style={{ marginTop: 0 }}>{c.exam.submit}</p>
            <h3>How it's marked</h3>
            <p className="muted small" style={{ marginTop: 0 }}>A Yankee trainer checks each point. You pass when every point is met; otherwise you get feedback and can submit again.</p>
            <ul className="checks">{c.exam.checks.map((s, i) => <li key={i}>{s}</li>)}</ul>
          </div>
        </div>
      ) : (
        <p className="lead">Use what you learned in the {c.lessons.length} lessons on your own work. Put it in a document, sheet, video or design, share it as a link anyone can view, and paste the link below.</p>
      )}
      {!profile ? (
        <div className="box"><p style={{ marginTop: 0 }}>Join free to submit your project and earn a certificate.</p><Link className="btn primary" to={`/join?next=/courses/${c.id}/project`}>Join free</Link></div>
      ) : (
        <>
          <form className="box" onSubmit={send} noValidate>
            <h3>Submit your project</h3>
            {err && <div className="alert err" role="alert">{err}</div>}
            <label className="field"><span>Link to your work</span>
              <input type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://docs.google.com/…" required />
              <small>Check the link is set to "anyone with the link can view". Don't include passwords or private customer data.</small>
            </label>
            <label className="field"><span>A note for your trainer (optional)</span>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="What you did, and what you'd like feedback on." />
            </label>
            <button className="btn primary" disabled={busy}>{mine.length ? "Submit a new version" : "Submit project"}</button>
          </form>
          {mine.length > 0 && (
            <div className="box">
              <h3>Your submissions</h3>
              {mine.map((s) => (
                <div key={s.id} style={{ padding: "10px 0", borderTop: "1px solid var(--line)" }}>
                  <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                    <span className={"status " + s.status}>{s.status.replace("_", " ")}</span>
                    <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" style={{ wordBreak: "break-all" }}>{s.url}</a>
                  </div>
                  {s.feedback && <p style={{ margin: "8px 0 0" }}><b>Trainer feedback:</b> {s.feedback}</p>}
                </div>
              ))}
            </div>
          )}
          <div className="box try">
            <h3>Certificate</h3>
            {cert ? <Link className="btn primary" to={`/certificate/${cert.code}`}>View your certificate</Link> : ready ? (
              <><p style={{ marginTop: 0 }}>You've finished every lesson and submitted the project.</p><button className="btn primary" onClick={getCert} disabled={busy}>Get my certificate</button></>
            ) : (
              <p style={{ margin: 0 }}>Finish all {c.lessons.length} lessons ({done} done) and submit the project to get your certificate. <Link to={`/certificate/sample?course=${c.id}`}>See a sample</Link>.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
