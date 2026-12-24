import { course, lineById } from "../data/curriculum";
import { UserError, type Backend, type Certificate, type Progress, type Submission, type TrackCertificate } from "./backend";

/** Demo mode: one learner per browser, everything in localStorage. Used until Supabase is connected. */
type Store = {
  user: { id: string; fullName: string; email: string } | null;
  signedIn: boolean;
  progress: Progress;
  subs: Submission[];
  certs: Certificate[];
  trackCerts?: TrackCertificate[];
};
const KEY = "ya-demo-v1";
const empty = (): Store => ({ user: null, signedIn: false, progress: {}, subs: [], certs: [] });
const load = (): Store => {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return empty();
  }
};
const listeners = new Set<() => void>();
const save = (s: Store, notify = false) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked: keep going in memory */
  }
  if (notify) listeners.forEach((f) => f());
};
const rid = (n = 10) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
const needUser = (s: Store) => {
  if (!s.user || !s.signedIn) throw new UserError("Please sign in first.");
  return s.user;
};
const staffOnly = async (): Promise<never> => {
  throw new UserError("Trainer and admin tools work once real accounts are connected.");
};

export function createDemoBackend(): Backend {
  return {
    mode: "demo",
    async getProfile() {
      const s = load();
      return s.user && s.signedIn ? { ...s.user, role: "learner" } : null;
    },
    onAuthChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    async signUp(fullName, email) {
      const s = load();
      s.user = { id: "demo-" + rid(6), fullName: fullName.trim().slice(0, 80), email: email.trim().toLowerCase() };
      s.signedIn = true;
      save(s, true);
      return { needsConfirm: false };
    },
    async signIn(email) {
      const s = load();
      if (!s.user || s.user.email !== email.trim().toLowerCase()) throw new UserError("No demo account with that email in this browser. Join first.");
      s.signedIn = true;
      save(s, true);
    },
    async signOut() {
      const s = load();
      s.signedIn = false;
      save(s, true);
    },
    async sendReset() {
      /* nothing to send in demo mode */
    },
    async updatePassword() {},
    async updateName(fullName) {
      const s = load();
      needUser(s).fullName = fullName.trim().slice(0, 80);
      save(s, true);
    },
    async progress() {
      const s = load();
      needUser(s);
      return s.progress;
    },
    async setLesson(courseId, index, done) {
      const s = load();
      needUser(s);
      const cur = new Set(s.progress[courseId] || []);
      if (done) cur.add(index);
      else cur.delete(index);
      s.progress[courseId] = [...cur].sort((a, b) => a - b);
      save(s);
    },
    async mySubmissions() {
      const s = load();
      needUser(s);
      return s.subs;
    },
    async submit(courseId, url, note) {
      const s = load();
      needUser(s);
      s.subs.unshift({ id: rid(), courseId, url, note, status: "submitted", feedback: null, createdAt: new Date().toISOString() });
      save(s);
    },
    async myCertificates() {
      const s = load();
      needUser(s);
      return s.certs;
    },
    async issueCertificate(courseId) {
      const s = load();
      const u = needUser(s);
      const c = course(courseId);
      if (!c) throw new UserError("No such course.");
      if ((s.progress[courseId] || []).length < c.lessons.length) throw new UserError("Finish every lesson first.");
      if (!s.subs.some((x) => x.courseId === courseId)) throw new UserError("Submit the project first.");
      if (!u.fullName.trim()) throw new UserError("Add your name in Account first.");
      let cert = s.certs.find((x) => x.courseId === courseId);
      if (!cert) {
        cert = { code: rid(), courseId, name: u.fullName, issuedAt: new Date().toISOString() };
        s.certs.push(cert);
        save(s);
      }
      return cert;
    },
    async verify(code) {
      const s = load();
      const c = s.certs.find((x) => x.code === code.trim().toUpperCase());
      const co = c && course(c.courseId);
      return c && co ? { name: c.name, courseId: c.courseId, courseTitle: co.title, issuedAt: c.issuedAt, projectApproved: false } : null;
    },
    async myTrackCertificates() {
      const s = load();
      needUser(s);
      return s.trackCerts || [];
    },
    async issueTrackCertificate(trackId) {
      const s = load();
      const u = needUser(s);
      const t = lineById(trackId);
      if (!t) throw new UserError("No such track.");
      if (!t.courses.every((cid) => s.certs.some((x) => x.courseId === cid))) throw new UserError("Finish every course in this track first.");
      s.trackCerts = s.trackCerts || [];
      let cert = s.trackCerts.find((x) => x.trackId === trackId);
      if (!cert) {
        cert = { code: "T" + rid(9), trackId, name: u.fullName, issuedAt: new Date().toISOString() };
        s.trackCerts.push(cert);
        save(s);
      }
      return cert;
    },
    async verifyTrack(code) {
      const s = load();
      const c = (s.trackCerts || []).find((x) => x.code === code.trim().toUpperCase());
      const t = c && lineById(c.trackId);
      return c && t ? { name: c.name, trackId: c.trackId, trackName: t.name, issuedAt: c.issuedAt, courseCount: t.courses.length, approvedCount: 0 } : null;
    },
    async examKey() { return []; },
    learners: staffOnly,
    allSubmissions: staffOnly,
    review: staffOnly,
    setRole: staffOnly,
  };
}
