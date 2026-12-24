import raw from "./curriculum.json";

export type Quiz = { q: string; options: string[]; answer: number; why: string };
export type LessonMeta = { title: string; minutes: number };
export type Lesson = LessonMeta & { body: string; keyPoints: string[]; tryIt: string; quiz: Quiz | null };
export type Course = {
  id: string; title: string; short: string; level: "Starter" | "Practitioner" | "Advanced" | string; hours: number;
  project: string; summary: string; lines: string[]; lessons: LessonMeta[]; exam?: Exam;
};
/** A practical exam: shared practice data, steps, what to submit, and the checks a trainer marks. */
export type Exam = {
  title: string; intro: string; data: { label: string; href: string }[]; steps: string[]; submit: string;
  checks: string[]; answer_key?: string[];
};
export type Line = { id: string; slug: string; name: string; color: string; colorLight: string; blurb: string; who: string; courses: string[] };
export type Goal = { id: string; name: string; route: string[] };

const data = raw as unknown as { lines: Line[]; courses: Record<string, Course>; goals: Goal[]; formats: { name: string; text: string }[] };

export const LINES = data.lines;
export const COURSES = data.courses;
export const GOALS = data.goals;
export const FORMATS = data.formats;

export const lineById = (id: string) => LINES.find((l) => l.id === id);
export const lineBySlug = (slug: string) => LINES.find((l) => l.slug === slug);
export const course = (id: string | undefined) => (id ? COURSES[id] : undefined);
/** The line a course is shown under first (its colour). */
export const homeLine = (c: Course) => lineById(c.lines[0])!;
export const totalLessons = Object.values(COURSES).reduce((n, c) => n + c.lessons.length, 0);

/** Lesson text is fetched per course (public/lessons/<id>.json) the first time a lesson opens. */
const cache = new Map<string, Promise<Lesson[]>>();
export function loadLessons(courseId: string): Promise<Lesson[]> {
  if (!cache.has(courseId)) {
    const p = fetch(`${import.meta.env.BASE_URL}lessons/${encodeURIComponent(courseId)}.json`).then((r) => {
      if (!r.ok) throw new Error("load failed");
      return r.json() as Promise<Lesson[]>;
    });
    p.catch(() => cache.delete(courseId));
    cache.set(courseId, p);
  }
  return cache.get(courseId)!;
}
