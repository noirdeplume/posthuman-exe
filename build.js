// Builds the site into the "dist" folder. Netlify runs this automatically on every change.
// You don't need to edit this file.
//
// Posts:    any .md file (except README.md and files starting with "_"),
//           either at the top of the repository or inside a "posts" folder.
// Pictures: .jpg / .jpeg / .png / .gif / .webp files,
//           either at the top of the repository or inside an "images" folder.
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const OUT = path.join(ROOT, "dist");
const IMG_RE = /\.(jpe?g|png|gif|webp|avif)$/i;
const POST_RE = /\.(md|txt)$/i;
const SKIP = new Set(["readme.md"]);

const list = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).map((f) => path.join(dir, f)) : []);
const isFile = (p) => fs.statSync(p).isFile();

function parsePost(file) {
  const raw = fs.readFileSync(file, "utf8").replace(/^﻿/, "").replace(/\r\n/g, "\n");
  const split = raw.search(/\n---\s*(\n|$)/);
  const head = split >= 0 ? raw.slice(0, split) : "";
  const body = split >= 0 ? raw.slice(split).replace(/^\n---\s*\n?/, "") : raw;
  const meta = {};
  head.split("\n").forEach((line) => {
    const m = /^\s*([a-zA-Z]+)\s*:\s*(.*)$/.exec(line);
    if (m) meta[m[1].toLowerCase()] = m[2].trim();
  });
  // date: "2026-11-30" or "2026-11-30 14:05"
  const d = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(meta.date || "");
  const createdAt = d
    ? Date.UTC(+d[1], +d[2] - 1, +d[3], +(d[4] || 12), +(d[5] || 0))
    : fs.statSync(file).mtimeMs;
  const images = (meta.images || meta.image || "")
    .split(",").map((s) => s.trim()).filter(Boolean)
    .map((name) => "images/" + encodeURIComponent(path.basename(name)));
  return {
    id: path.basename(file).replace(POST_RE, "").replace(/[^A-Za-z0-9_-]/g, "-"),
    createdAt,
    title: meta.title || "",
    body: body.trim(),
    images,
  };
}

const posts = [...list(ROOT), ...list(path.join(ROOT, "posts"))]
  .filter((p) => isFile(p) && POST_RE.test(p))
  .filter((p) => !path.basename(p).startsWith("_") && !SKIP.has(path.basename(p).toLowerCase()))
  .map(parsePost);

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "images"), { recursive: true });
const copied = new Set();
for (const p of [...list(ROOT), ...list(path.join(ROOT, "images"))]) {
  if (isFile(p) && IMG_RE.test(p)) {
    fs.copyFileSync(p, path.join(OUT, "images", path.basename(p)));
    copied.add(path.basename(p));
  }
}

// Warn (but don't fail) if a post names a picture that isn't uploaded.
posts.forEach((p) => p.images.forEach((src) => {
  const name = decodeURIComponent(src.slice(7));
  if (!copied.has(name)) console.warn(`Missing picture: ${name} (in post "${p.id}")`);
}));

const tpl = [path.join(ROOT, "src", "template.html"), path.join(ROOT, "template.html")].find((p) => fs.existsSync(p));
if (!tpl) throw new Error("template.html is missing");
const data = JSON.stringify(posts).replace(/</g, "\\u003c");
const html = fs.readFileSync(tpl, "utf8").replace("__DATA__", () => data);
fs.writeFileSync(path.join(OUT, "index.html"), html);
console.log(`Built ${posts.length} post(s), ${copied.size} picture(s).`);
