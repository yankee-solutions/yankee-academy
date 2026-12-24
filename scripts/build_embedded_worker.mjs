// Packs dist/ into a single Worker script (no separate asset upload).
// Use only when the normal `wrangler deploy` asset upload can't run, e.g. from a
// restricted network. Output: .embedded/worker.js and .embedded/wrangler.jsonc
//   node scripts/build_embedded_worker.mjs && npx wrangler deploy -c .embedded/wrangler.jsonc
import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync } from "node:fs";
import { join, relative, extname } from "node:path";

const DIST = "dist";
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json", ".txt": "text/plain; charset=utf-8", ".csv": "text/csv; charset=utf-8",
  ".xml": "application/xml; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon",
  ".svg": "image/svg+xml", ".woff2": "font/woff2",
};

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

// _headers: "/*" block for every response, "/assets/*" block for hashed files
const headerBlocks = {};
let cur = null;
for (const line of readFileSync(join(DIST, "_headers"), "utf8").split("\n")) {
  if (/^\S/.test(line)) { cur = line.trim(); headerBlocks[cur] = {}; }
  else if (cur && line.includes(":")) { const i = line.indexOf(":"); headerBlocks[cur][line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
}

const files = {};
for (const p of walk(DIST)) {
  const rel = "/" + relative(DIST, p).split("\\").join("/");
  const ext = extname(p);
  if (rel === "/_headers" || !TYPES[ext]) continue; // .woff is skipped: every browser we support uses .woff2
  files[rel] = [TYPES[ext], readFileSync(p).toString("base64")];
}

const worker = `const FILES = ${JSON.stringify(files)};
const ALL = ${JSON.stringify(headerBlocks["/*"] || {})};
const ASSETS = ${JSON.stringify(headerBlocks["/assets/*"] || {})};
const cache = new Map();
function body(path) {
  if (!cache.has(path)) cache.set(path, Uint8Array.from(atob(FILES[path][1]), (c) => c.charCodeAt(0)));
  return cache.get(path);
}
export default {
  async fetch(req) {
    const url = new URL(req.url);
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    let path = decodeURIComponent(url.pathname);
    if (path.endsWith("/index.html")) return Response.redirect(url.origin + path.slice(0, -10), 301);
    if (path.endsWith(".html") && FILES[path]) return Response.redirect(url.origin + path.slice(0, -5), 301);
    if (path === "/") path = "/index.html";
    else if (!FILES[path]) path = FILES[path + ".html"] ? path + ".html" : FILES["/app-shell.html"] ? "/app-shell.html" : "/index.html"; // single-page app: other paths load the app
    const h = new Headers({ "Content-Type": FILES[path][0], ...ALL });
    if (path.startsWith("/assets/")) for (const [k, v] of Object.entries(ASSETS)) h.set(k, v);
    else h.set("Cache-Control", "public, max-age=300");
    return new Response(req.method === "HEAD" ? null : body(path), { headers: h });
  },
};
`;

mkdirSync(".embedded", { recursive: true });
writeFileSync(".embedded/worker.js", worker);
const base = JSON.parse(readFileSync("wrangler.jsonc", "utf8").replace(/^\s*\/\/.*$/gm, ""));
writeFileSync(".embedded/wrangler.jsonc", JSON.stringify({ name: base.name, main: "worker.js", compatibility_date: base.compatibility_date }, null, 2));
console.log(`packed ${Object.keys(files).length} files, worker.js ${(worker.length / 1024).toFixed(0)} KB`);
