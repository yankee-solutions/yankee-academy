import type { SupabaseClient } from "@supabase/supabase-js";
import { UserError, type Backend, type Certificate, type Profile, type Progress, type Role, type Submission, type TrackCertificate } from "./backend";

/** Turns Supabase errors into plain messages a learner can act on. */
function friendly(e: { message?: string } | null | undefined): never {
  const m = (e && e.message) || "Something went wrong. Please try again.";
  const map: [RegExp, string][] = [
    [/invalid login credentials/i, "That email and password don't match. Check them, or reset your password."],
    [/email not confirmed/i, "Please confirm your email first: open the link we sent you."],
    [/already registered|already exists/i, "There's already an account with that email. Sign in instead."],
    [/rate limit|too many/i, "Too many tries. Please wait a minute and try again."],
    [/password should be/i, "Please choose a longer password."],
    [/finish every lesson first|submit the project first|add your name in Account first|sign in first/i, ""],
  ];
  for (const [re, msg] of map) if (re.test(m)) throw new UserError(msg || m.charAt(0).toUpperCase() + m.slice(1) + ".");
  throw new UserError("Something went wrong. Please try again.");
}

const mapSub = (r: Record<string, unknown>): Submission => ({
  id: r.id as string, courseId: r.course_id as string, url: r.url as string, note: (r.note as string) || "",
  status: r.status as Submission["status"], feedback: (r.feedback as string) ?? null, createdAt: r.created_at as string,
  userId: r.user_id as string, learner: (r.profiles as { full_name?: string } | null)?.full_name,
});
const mapTrackCert = (r: Record<string, unknown>): TrackCertificate => ({ code: String(r.code), trackId: String(r.track_id), name: String(r.name), issuedAt: String(r.issued_at) });
const mapCert = (r: Record<string, unknown>): Certificate => ({
  code: r.code as string, courseId: r.course_id as string, name: r.name as string, issuedAt: r.issued_at as string,
});

export function createLiveBackend(url: string, key: string): Backend {
  // The Supabase library loads in the background so the first page paints sooner.
  let client: SupabaseClient | null = null;
  const ready = import("@supabase/supabase-js").then(({ createClient }) => {
    client = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    return client;
  });
  const sb = new Proxy({} as SupabaseClient, {
    get(_t, prop) {
      if (!client) throw new Error("supabase not ready");
      const v = (client as unknown as Record<string | symbol, unknown>)[prop];
      return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(client) : v;
    },
  });
  const uid = async () => {
    const { data } = await sb.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new UserError("Please sign in first.");
    return id;
  };
  const origin = typeof location !== "undefined" ? location.origin : "https://learn.yankee-solutions.com";

  const backend: Backend = {
    mode: "live",
    async getProfile(): Promise<Profile | null> {
      const { data } = await sb.auth.getSession();
      const user = data.session?.user;
      if (!user) return null;
      const { data: p } = await sb.from("profiles").select("id, full_name, role").eq("id", user.id).maybeSingle();
      return { id: user.id, email: user.email || "", fullName: p?.full_name || "", role: (p?.role as Role) || "learner" };
    },
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange(() => cb());
      return () => data.subscription.unsubscribe();
    },
    async signUp(fullName, email, password) {
      // No role is sent: the database makes every new account a learner.
      const { data, error } = await sb.auth.signUp({
        email, password, options: { data: { full_name: fullName.trim().slice(0, 80) }, emailRedirectTo: origin + "/home" },
      });
      if (error) friendly(error);
      return { needsConfirm: !data.session };
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) friendly(error);
    },
    async signOut() {
      await sb.auth.signOut();
    },
    async sendReset(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: origin + "/reset-password" });
      if (error) friendly(error);
    },
    async updatePassword(password) {
      const { error } = await sb.auth.updateUser({ password });
      if (error) friendly(error);
    },
    async updateName(fullName) {
      const id = await uid();
      const { error } = await sb.from("profiles").update({ full_name: fullName.trim().slice(0, 80) }).eq("id", id);
      if (error) friendly(error);
    },
    async progress(): Promise<Progress> {
      const id = await uid();
      const { data, error } = await sb.from("lesson_progress").select("course_id, lesson_index").eq("user_id", id);
      if (error) friendly(error);
      const out: Progress = {};
      for (const r of data || []) (out[r.course_id] ||= []).push(r.lesson_index);
      return out;
    },
    async setLesson(courseId, index, done) {
      const id = await uid();
      const q = done
        ? sb.from("lesson_progress").upsert({ user_id: id, course_id: courseId, lesson_index: index }, { ignoreDuplicates: true })
        : sb.from("lesson_progress").delete().match({ user_id: id, course_id: courseId, lesson_index: index });
      const { error } = await q;
      if (error) friendly(error);
    },
    async mySubmissions() {
      const id = await uid();
      const { data, error } = await sb.from("submissions").select("*").eq("user_id", id).order("created_at", { ascending: false });
      if (error) friendly(error);
      return (data || []).map(mapSub);
    },
    async submit(courseId, link, note) {
      const id = await uid();
      const { error } = await sb.from("submissions").insert({ user_id: id, course_id: courseId, url: link, note: note.slice(0, 2000) });
      if (error) friendly(error);
    },
    async myCertificates() {
      const id = await uid();
      const { data, error } = await sb.from("certificates").select("code, course_id, name, issued_at").eq("user_id", id);
      if (error) friendly(error);
      return (data || []).map(mapCert);
    },
    async issueCertificate(courseId) {
      const { data, error } = await sb.rpc("issue_certificate", { course: courseId });
      if (error) friendly(error);
      return mapCert(data as Record<string, unknown>);
    },
    async verify(code) {
      const { data, error } = await sb.rpc("verify_certificate", { cert_code: code });
      if (error || !data || !data.length) return null;
      const r = data[0];
      return { name: r.name, courseId: r.course_id, courseTitle: r.course_title, issuedAt: r.issued_at, projectApproved: r.project_approved };
    },
    async myTrackCertificates() {
      const id = await uid();
      const { data, error } = await sb.from("track_certificates").select("code, track_id, name, issued_at").eq("user_id", id);
      if (error) friendly(error);
      return (data || []).map(mapTrackCert);
    },
    async issueTrackCertificate(trackId) {
      const { data, error } = await sb.rpc("issue_track_certificate", { track: trackId });
      if (error) friendly(error);
      return mapTrackCert(data as Record<string, unknown>);
    },
    async verifyTrack(code) {
      const { data, error } = await sb.rpc("verify_track_certificate", { cert_code: code });
      if (error || !data || !data.length) return null;
      const r = data[0];
      return { name: r.name, trackId: r.track_id, trackName: r.track_name, issuedAt: r.issued_at, courseCount: Number(r.course_count), approvedCount: Number(r.approved_count) };
    },
    async examKey(courseId) {
      const { data, error } = await sb.from("exam_keys").select("items").eq("course_id", courseId).maybeSingle();
      if (error || !data) return [];
      return (data.items as string[]) || [];
    },
    async learners() {
      const { data, error } = await sb.rpc("staff_list_learners");
      if (error) friendly(error);
      return (data || []).map((r: Record<string, unknown>) => ({
        id: r.id as string, fullName: (r.full_name as string) || "", email: (r.email as string) || "", role: r.role as Role,
        createdAt: r.created_at as string, lessonsDone: Number(r.lessons_done), certificates: Number(r.certificates),
      }));
    },
    async allSubmissions() {
      const { data, error } = await sb.from("submissions").select("*, profiles!submissions_user_id_fkey(full_name)").order("created_at", { ascending: false }).limit(200);
      if (error) friendly(error);
      return (data || []).map(mapSub);
    },
    async review(id, status, feedback) {
      const { error } = await sb.rpc("review_submission", { sub_id: id, new_status: status, new_feedback: feedback });
      if (error) friendly(error);
    },
    async setRole(userId, role) {
      const { error } = await sb.rpc("set_role", { target: userId, new_role: role });
      if (error) friendly(error);
    },
  };
  // Every call waits until the library has loaded.
  for (const k of Object.keys(backend) as (keyof Backend)[]) {
    const f = backend[k];
    if (typeof f !== "function" || k === "onAuthChange") continue;
    (backend as unknown as Record<string, unknown>)[k] = async (...a: unknown[]) => { await ready; return (f as (...x: unknown[]) => unknown)(...a); };
  }
  const onAuth = backend.onAuthChange;
  backend.onAuthChange = (cb) => {
    let off: (() => void) | null = null, dead = false;
    ready.then(() => { if (!dead) off = onAuth(cb); });
    return () => { dead = true; off?.(); };
  };
  return backend;
}
