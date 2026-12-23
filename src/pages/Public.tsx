import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { COURSES, FORMATS, GOALS, LINES, course, homeLine, lineBySlug, totalLessons } from "../data/curriculum";
import { Bar, Chip, SITE, TransitArt, lineStyle, usePageTitle } from "../components/ui";
import { courseShare, errorText, useSession } from "../lib/session";
import { api } from "../lib/api";
import NotFound from "./NotFound";

export function Landing() {
  usePageTitle("");
  const { profile } = useSession();
  const [goal, setGoal] = useState(GOALS[0].id);
  const g = GOALS.find((x) => x.id === goal)!;
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <span className="eyebrow">Yankee AI Academy</span>
            <h1>Learn AI that <em>works.</em></h1>
            <p className="lead">Short, practical courses in AI, automation, money, sales, marketing and careers. Built for how work really happens in Kenya: WhatsApp, M-Pesa, small teams and big ambitions.</p>
            <div className="cta">
              {profile ? <Link className="btn primary" to="/home">Continue learning</Link> : <Link className="btn primary" to="/join">Join free</Link>}
              <Link className="btn" to="/courses">Browse {Object.keys(COURSES).length} courses</Link>
            </div>
            <div className="chips" aria-label="Course lines">
              {LINES.map((l) => <Chip key={l.id} color={l.color} to={`/lines/${l.slug}`}>{l.name}</Chip>)}
            </div>
          </div>
          <TransitArt />
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <div><span className="eyebrow">Pick a goal</span><h2>Where do you <em>want to go?</em></h2></div>
            <p className="muted">Each goal is a route through the courses, in a sensible order.</p>
          </div>
          <div className="goal-row" role="group" aria-label="Goals">
            {GOALS.map((x) => <button key={x.id} aria-pressed={x.id === goal} onClick={() => setGoal(x.id)}>{x.name}</button>)}
          </div>
          <div className="route" key={goal}>
            {g.route.map((id, i) => {
              const c = course(id)!;
              return (
                <Link key={id} to={`/courses/${id}`} style={lineStyle(homeLine(c).color, { "--i": i })}>
                  <span>STOP {String(i + 1).padStart(2, "0")}</span><b>{c.title}</b>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head"><div><span className="eyebrow">Six lines</span><h2>Everything you can <em>learn.</em></h2></div></div>
          <LineGrid />
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head"><div><span className="eyebrow">How it works</span><h2>Learn it today, <em>use it tomorrow.</em></h2></div></div>
          <div className="steps">
            <div className="card"><h3>Short lessons</h3><p>About ten minutes each, written in plain English, on your phone or laptop.</p></div>
            <div className="card"><h3>Try it on real work</h3><p>Every lesson ends with a task you do on your own job or business, plus a quick check.</p></div>
            <div className="card"><h3>Finish with a project</h3><p>Each course ends with something you can use or show: a plan, a tool, a profile, a campaign.</p></div>
            <div className="card"><h3>Earn a certificate</h3><p>Complete the lessons and submit the project. Anyone can check your certificate online.</p></div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head"><div><span className="eyebrow">Ways to learn</span><h2>On your own, or <em>with us.</em></h2></div></div>
          <div className="grid">
            {FORMATS.map((f) => <div className="card" key={f.name}><h3>{f.name}</h3><p className="muted" style={{ margin: 0 }}>{f.text}</p></div>)}
          </div>
          <p className="muted small" style={{ marginTop: 18 }}>
            Team workshops and live cohorts are run by <a href={SITE}>Yankee Solutions</a>. Ask on <a href="https://wa.me/254706808039?text=Hi%20Yankee%2C%20I%27d%20like%20to%20ask%20about%20Academy%20training%20for%20my%20team.">WhatsApp</a>.
          </p>
        </div>
      </section>
    </>
  );
}

function LineGrid() {
  const { progress, profile } = useSession();
  return (
    <div className="grid">
      {LINES.map((l) => {
        const share = l.courses.reduce((s, id) => s + courseShare(progress, id), 0) / l.courses.length;
        return (
          <Link key={l.id} to={`/lines/${l.slug}`} className="card line-card" style={lineStyle(l.color)}>
            <h3>{l.name}</h3>
            <p>{l.blurb}</p>
            {profile && share > 0 && <Bar share={share} color={l.color} label={`${l.name} progress`} />}
            <div className="meta"><span>{l.courses.length} courses</span><span>{l.who.split(",")[0]}</span></div>
          </Link>
        );
      })}
    </div>
  );
}

export function Courses() {
  usePageTitle("All courses");
  const [level, setLevel] = useState("All");
  const levels = ["All", "Starter", "Practitioner", "Advanced"];
  return (
    <div className="wrap page">
      <span className="eyebrow">Courses</span>
      <h1>{Object.keys(COURSES).length} courses, <em>six lines.</em></h1>
      <p className="lead">{totalLessons} short lessons. Start anywhere, or follow a line from its first stop.</p>
      <div className="goal-row" role="group" aria-label="Filter by level" style={{ margin: "26px 0 8px" }}>
        {levels.map((x) => <button key={x} aria-pressed={x === level} onClick={() => setLevel(x)}>{x}</button>)}
      </div>
      {LINES.map((l) => {
        const list = l.courses.map((id) => COURSES[id]).filter((c) => level === "All" || c.level === level);
        if (!list.length) return null;
        return (
          <section key={l.id} className="section" style={{ paddingTop: 46 }}>
            <div className="section-head">
              <h2 style={{ margin: 0 }}><Link to={`/lines/${l.slug}`} style={{ textDecoration: "none" }}><Chip color={l.color}>{l.name}</Chip></Link></h2>
            </div>
            <div className="grid">{list.map((c) => <CourseCard key={c.id} id={c.id} color={l.color} />)}</div>
          </section>
        );
      })}
    </div>
  );
}

export function CourseCard({ id, color }: { id: string; color: string }) {
  const c = COURSES[id];
  const { progress, profile } = useSession();
  const share = courseShare(progress, id);
  return (
    <Link to={`/courses/${id}`} className="card line-card" style={lineStyle(color)}>
      <div className="tagrow"><span>{c.level}</span><span>{c.lessons.length} lessons</span><span>about {c.hours} h</span></div>
      <h3>{c.title}</h3>
      <p>{c.summary || c.project}</p>
      {profile && share > 0 && <Bar share={share} color={color} label={`${c.title} progress`} />}
    </Link>
  );
}

export function LinePage() {
  const { slug } = useParams();
  const l = lineBySlug(slug || "");
  const { progress, profile, certs, trackCerts, refresh, toast } = useSession();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  usePageTitle(l ? l.name : "Not found");
  if (!l) return <NotFound />;
  const have = l.courses.filter((id) => certs.some((c) => c.courseId === id)).length;
  const tcert = trackCerts.find((x) => x.trackId === l.id);
  const getTrackCert = async () => {
    setBusy(true);
    try { const t = await api.issueTrackCertificate(l.id); await refresh(); nav(`/track-certificate/${t.code}`); }
    catch (x) { toast(errorText(x)); } finally { setBusy(false); }
  };
  return (
    <>
      <div className="line-hero" style={lineStyle(l.color)}>
        <div className="wrap">
          <div className="crumbs"><Link to="/courses">Courses</Link> / {l.name}</div>
          <h1>{l.name}</h1>
          <p className="lead">{l.blurb}</p>
          <p className="muted small" style={{ marginBottom: 0 }}>For: {l.who}.</p>
        </div>
      </div>
      <div className="wrap" style={lineStyle(l.color)}>
        <div className="card track-cert-box" style={{ marginTop: 28, borderLeft: `6px solid ${l.color}` }}>
          <h3 style={{ margin: 0 }}>Track certificate</h3>
          {tcert ? (
            <><p style={{ margin: 0 }}>You finished every course in {l.name}.</p><div><Link className="btn primary" to={`/track-certificate/${tcert.code}`}>View your track certificate</Link></div></>
          ) : profile ? (
            <>
              <p style={{ margin: 0 }}>Get the certificate for all {l.courses.length} courses below to earn the {l.name} track certificate. <b>{have} of {l.courses.length}</b> done.</p>
              <Bar share={have / l.courses.length} color={l.color} label={`${l.name} track certificates`} />
              {have >= l.courses.length && <div><button className="btn primary" onClick={getTrackCert} disabled={busy}>Get my track certificate</button></div>}
            </>
          ) : (
            <p style={{ margin: 0 }}>Finish all {l.courses.length} courses below, each with its project, to earn the {l.name} track certificate. <Link to={`/join?next=/lines/${l.slug}`}>Join free</Link> to save your progress.</p>
          )}
          {!tcert && <Link className="small" to={`/track-certificate/sample?track=${l.id}`}>See the track certificate you'll earn</Link>}
        </div>
        <ol className="station-list" aria-label={`${l.name} courses in order`}>
          {l.courses.map((id, i) => {
            const c = COURSES[id];
            const share = courseShare(progress, id);
            const other = c.lines.filter((x) => x !== l.id).map((x) => LINES.find((y) => y.id === x)!);
            return (
              <li key={id} className={share >= 1 ? "done" : ""}>
                <Link to={`/courses/${id}`} className="card">
                  <div className="tagrow"><span>Stop {String(i + 1).padStart(2, "0")}</span><span>{c.level}</span><span>{c.lessons.length} lessons</span><span>about {c.hours} h</span>
                    {other.map((o) => <span key={o.id} style={{ color: o.color }}>Change for {o.name}</span>)}</div>
                  <h3>{c.title}</h3>
                  <p>{c.summary}</p>
                  {share > 0 && <div style={{ marginTop: 12 }}><Bar share={share} color={l.color} label={`${c.title} progress`} /></div>}
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}
