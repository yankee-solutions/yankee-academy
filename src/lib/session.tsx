import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "./api";
import { UserError, type Certificate, type Profile, type Progress, type Submission, type TrackCertificate } from "./backend";
import { COURSES } from "../data/curriculum";

type Session = {
  loading: boolean;
  profile: Profile | null;
  progress: Progress;
  subs: Submission[];
  certs: Certificate[];
  trackCerts: TrackCertificate[];
  refresh: () => Promise<void>;
  toggleLesson: (courseId: string, index: number, done: boolean) => Promise<void>;
  toast: (msg: string) => void;
  toastMsg: string;
};

const Ctx = createContext<Session | null>(null);

export function errorText(e: unknown): string {
  return e instanceof UserError ? e.message : "Something went wrong. Please try again.";
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [progress, setProgress] = useState<Progress>({});
  const [subs, setSubs] = useState<Submission[]>([]);
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [trackCerts, setTrackCerts] = useState<TrackCertificate[]>([]);
  const [toastMsg, setToast] = useState("");
  const timer = useRef<number | undefined>(undefined);

  const toast = useCallback((m: string) => {
    setToast(m);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(""), 3200);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const p = await api.getProfile();
      setProfile(p);
      if (p) {
        const [pr, s, c, tc] = await Promise.all([api.progress(), api.mySubmissions(), api.myCertificates(), api.myTrackCertificates().catch(() => [] as TrackCertificate[])]);
        setProgress(pr);
        setSubs(s);
        setCerts(c);
        setTrackCerts(tc);
      } else {
        setProgress({});
        setSubs([]);
        setCerts([]);
        setTrackCerts([]);
      }
    } catch {
      /* network blip: keep what we have */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    return api.onAuthChange(() => refresh());
  }, [refresh]);

  const toggleLesson = useCallback(
    async (courseId: string, index: number, done: boolean) => {
      const before = progress;
      const cur = new Set(progress[courseId] || []);
      if (done) cur.add(index);
      else cur.delete(index);
      setProgress({ ...progress, [courseId]: [...cur].sort((a, b) => a - b) });
      try {
        await api.setLesson(courseId, index, done);
      } catch (e) {
        setProgress(before);
        toast(errorText(e));
      }
    },
    [progress, toast],
  );

  const value = useMemo(
    () => ({ loading, profile, progress, subs, certs, trackCerts, refresh, toggleLesson, toast, toastMsg }),
    [loading, profile, progress, subs, certs, trackCerts, refresh, toggleLesson, toast, toastMsg],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSession outside provider");
  return s;
}

/** Share of a course's lessons done, 0..1 */
export function courseShare(progress: Progress, courseId: string) {
  const c = COURSES[courseId];
  if (!c) return 0;
  const done = new Set(progress[courseId] || []).size;
  return Math.min(1, done / c.lessons.length);
}

/** First course with some progress but not finished, else null */
export function resumePoint(progress: Progress): { courseId: string; lesson: number } | null {
  for (const [id, done] of Object.entries(progress)) {
    const c = COURSES[id];
    if (!c || !done.length) continue;
    const next = c.lessons.findIndex((_, i) => !done.includes(i));
    if (next >= 0) return { courseId: id, lesson: next };
  }
  return null;
}
