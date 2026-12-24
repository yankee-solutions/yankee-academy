/** One interface for the Academy's data. "live" talks to Supabase; "demo" keeps everything in this browser. */
export type Role = "learner" | "trainer" | "admin";
export type Profile = { id: string; fullName: string; role: Role; email: string };
export type Progress = Record<string, number[]>; // course id -> completed lesson indexes
export type SubmissionStatus = "submitted" | "approved" | "changes_requested";
export type Submission = {
  id: string; courseId: string; url: string; note: string; status: SubmissionStatus;
  feedback: string | null; createdAt: string; userId?: string; learner?: string;
};
export type Certificate = { code: string; courseId: string; name: string; issuedAt: string };
export type PublicCertificate = { name: string; courseId: string; courseTitle: string; issuedAt: string; projectApproved: boolean };
export type TrackCertificate = { code: string; trackId: string; name: string; issuedAt: string };
export type PublicTrackCertificate = { name: string; trackId: string; trackName: string; issuedAt: string; courseCount: number; approvedCount: number };
export type LearnerRow = { id: string; fullName: string; email: string; role: Role; createdAt: string; lessonsDone: number; certificates: number };

export interface Backend {
  mode: "live" | "demo";
  getProfile(): Promise<Profile | null>;
  onAuthChange(cb: () => void): () => void;
  signUp(fullName: string, email: string, password: string): Promise<{ needsConfirm: boolean }>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  sendReset(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  updateName(fullName: string): Promise<void>;
  progress(): Promise<Progress>;
  setLesson(courseId: string, index: number, done: boolean): Promise<void>;
  mySubmissions(): Promise<Submission[]>;
  submit(courseId: string, url: string, note: string): Promise<void>;
  myCertificates(): Promise<Certificate[]>;
  issueCertificate(courseId: string): Promise<Certificate>;
  verify(code: string): Promise<PublicCertificate | null>;
  myTrackCertificates(): Promise<TrackCertificate[]>;
  issueTrackCertificate(trackId: string): Promise<TrackCertificate>;
  verifyTrack(code: string): Promise<PublicTrackCertificate | null>;
  /** Answer key for a course's practical exam. Staff only; others get an empty list. */
  examKey(courseId: string): Promise<string[]>;
  // trainers and admins
  learners(): Promise<LearnerRow[]>;
  allSubmissions(): Promise<Submission[]>;
  review(id: string, status: "approved" | "changes_requested", feedback: string): Promise<void>;
  setRole(userId: string, role: Role): Promise<void>;
}

export class UserError extends Error {}

export const MIN_PASSWORD = 8;
export function passwordProblem(pw: string): string | null {
  if (pw.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return "Use letters and at least one number.";
  return null;
}

export function cleanUrl(u: string): string | null {
  const s = u.trim();
  if (s.length > 500) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s);
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}
