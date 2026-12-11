// After `vite build`: writes one HTML file per public page (home, course list, lines, courses, privacy)
// with its own title, description, canonical link and a plain-text summary inside #root.
// Search engines and link previews read these; the app replaces #root as soon as it starts.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

const SITE = "https://learn.yankee-solutions.com";
const DIST = "dist";
const data = JSON.parse(readFileSync("src/data/curriculum.json", "utf8"));
const shell = readFileSync(join(DIST, "index.html"), "utf8");
// clean copy for app-only routes (sign-in, lessons, …) so they never flash the home page text
writeFileSync(join(DIST, "app-shell.html"), shell);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cut = (s, n = 158) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n - 1)) + "…");

function page(path, title, desc, bodyHtml) {
  const url = SITE + path;
  let h = shell
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(cut(desc))}`)
    .replace(/(<link rel="canonical" href=")[^"]*/, `$1${url}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(title)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(cut(desc))}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${url}`)
    .replace('<div id="root"></div>', `<div id="root"><main class="wrap page">${bodyHtml}</main></div>`);
  const file = path === "/" ? join(DIST, "index.html") : join(DIST, path.slice(1) + ".html");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, h);
}

const courses = data.courses;
const lineOf = (c) => data.lines.find((l) => l.id === c.lines[0]);
const courseLink = (c) => `<li><a href="/courses/${c.id}">${esc(c.title)}</a>: ${esc(c.level)}, about ${c.hours} hours</li>`;
const linesNav = `<ul>${data.lines.map((l) => `<li><a href="/lines/${l.slug}">${esc(l.name)}</a>: ${esc(l.blurb)}</li>`).join("")}</ul>`;
const total = Object.keys(courses).length;

page("/", "Yankee AI Academy: practical AI, sales and marketing courses in Kenya",
  `Practical courses in AI, automation, money, sales, marketing and careers, built for Kenya. ${total} courses on six lines. Join free.`,
  `<h1>Learn AI that works.</h1><p>Short, practical courses in AI, automation, money, sales, marketing and careers. Built for how work really happens in Kenya: WhatsApp, M-Pesa, small teams and big ambitions. Join free.</p><h2>Six lines</h2>${linesNav}<p><a href="/courses">Browse all ${total} courses</a></p>`);

page("/courses", `All ${total} courses: AI, automation, sales and marketing | Yankee AI Academy`,
  `Browse all ${total} Yankee AI Academy courses across six lines: AI at work, automation, money and compliance, sales, marketing and careers.`,
  `<h1>${total} courses, six lines.</h1>${data.lines.map((l) => `<h2>${esc(l.name)}</h2><ul>${l.courses.map((id) => courseLink(courses[id])).join("")}</ul>`).join("")}`);

for (const l of data.lines) {
  page(`/lines/${l.slug}`, `${l.name} courses: practical training in Kenya | Yankee AI Academy`,
    `${l.blurb} For: ${l.who}.`,
    `<h1>${esc(l.name)}</h1><p>${esc(l.blurb)}</p><p>For: ${esc(l.who)}.</p><ul>${l.courses.map((id) => courseLink(courses[id])).join("")}</ul>`);
}

for (const c of Object.values(courses)) {
  const l = lineOf(c);
  page(`/courses/${c.id}`, `${c.title}: ${c.level} course, ${c.lessons.length} lessons | Yankee AI Academy`,
    c.summary,
    `<p><a href="/lines/${l.slug}">${esc(l.name)}</a></p><h1>${esc(c.title)}</h1><p>${esc(c.summary)}</p>` +
      `<p>${esc(c.level)} · ${c.lessons.length} lessons · about ${c.hours} hours</p><h2>Lessons</h2><ol>${c.lessons.map((x) => `<li>${esc(x.title)} (${x.minutes} min)</li>`).join("")}</ol>` +
      `<h2>Final project</h2><p>${esc(c.project)}</p><p><a href="/join">Join free</a> to save your progress and earn a certificate.</p>`);
}

page("/privacy", "Privacy notice | Yankee AI Academy",
  "How the Yankee AI Academy handles your account, learning progress and project links, in plain words.",
  `<h1>Privacy, in plain words.</h1><p>How the Yankee AI Academy handles your account, progress and projects.</p>`);

console.log(`prerendered ${3 + data.lines.length + total} pages`);
