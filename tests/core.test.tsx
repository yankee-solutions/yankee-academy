import { beforeEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { cleanUrl, passwordProblem } from "../src/lib/backend";
import { safeNext } from "../src/pages/Account";
import { Markdown } from "../src/components/Markdown";
import { createDemoBackend } from "../src/lib/demo";
import { COURSES, LINES, totalLessons } from "../src/data/curriculum";

// a tiny localStorage for the demo backend
const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k), clear: () => mem.clear(), key: () => null, length: 0,
};

describe("curriculum", () => {
  it("has six lines and every course on a line", () => {
    expect(LINES).toHaveLength(6);
    for (const l of LINES) for (const id of l.courses) expect(COURSES[id]).toBeTruthy();
    expect(totalLessons).toBeGreaterThan(100);
  });
});

describe("input checks", () => {
  it("passwords need 8+ chars with a letter and a number", () => {
    expect(passwordProblem("short1")).toBeTruthy();
    expect(passwordProblem("longpassword")).toBeTruthy();
    expect(passwordProblem("kenya2027")).toBeNull();
  });
  it("project links must be http(s) with a real host", () => {
    expect(cleanUrl("docs.google.com/x")).toBe("https://docs.google.com/x");
    expect(cleanUrl("javascript:alert(1)")).toBeNull();
    expect(cleanUrl("not a link")).toBeNull();
  });
  it("sign-in redirects stay inside the app", () => {
    expect(safeNext("/courses/sheets")).toBe("/courses/sheets");
    expect(safeNext("//evil.com")).toBe("/home");
    expect(safeNext("/\\evil.com")).toBe("/home");
    expect(safeNext("https://evil.com")).toBe("/home");
    expect(safeNext(null)).toBe("/home");
  });
});

describe("Markdown", () => {
  it("renders basics and never outputs raw HTML from the text", () => {
    const html = renderToStaticMarkup(<Markdown text={"Hello **bold**\n\n- one\n- two\n\n<script>alert(1)</script>"} />);
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<li>one</li>");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});

describe("demo backend certificate rules", () => {
  beforeEach(() => mem.clear());
  it("needs every lesson and a project before issuing", async () => {
    const b = createDemoBackend();
    await b.signUp("Amina Otieno", "amina@example.com", "kenya2027");
    const id = "ai-basics", n = COURSES[id].lessons.length;
    await expect(b.issueCertificate(id)).rejects.toThrow(/lesson/i);
    for (let i = 0; i < n; i++) await b.setLesson(id, i, true);
    await expect(b.issueCertificate(id)).rejects.toThrow(/project/i);
    await b.submit(id, "https://docs.google.com/x", "");
    const cert = await b.issueCertificate(id);
    expect(cert.name).toBe("Amina Otieno");
    const v = await b.verify(cert.code.toLowerCase());
    expect(v?.courseTitle).toBe(COURSES[id].title);
    expect(await b.verify("NOPE")).toBeNull();
  });
  it("new accounts are always learners and staff tools are closed", async () => {
    const b = createDemoBackend();
    await b.signUp("X", "x@example.com", "kenya2027");
    expect((await b.getProfile())?.role).toBe("learner");
    await expect(b.learners()).rejects.toThrow();
  });
});
