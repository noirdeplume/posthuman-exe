// Builds the site into the "dist" folder. Netlify runs this automatically on every change.
// You don't need to edit this file — just add posts to the "posts" folder.
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const OUT = path.join(ROOT, "dist");

function parsePost(file) {
  const raw = fs.readFileSync(path.join(ROOT, "posts", file), "utf8").replace(/\r\n/g, "\n");
  const split = raw.indexOf("\n---");
  const head = split >= 0 ? raw.slice(0, split) : "";
  const body = split >= 0 ? raw.slice(raw.indexOf("\n", split + 1) + 1) : raw;
  const meta = {};
  head.split("\n").forEach((line) => {
    const m = /^\s*([a-zA-Z]+)\s*:\s*(.*)$/.exec(line);
    if (m) meta[m[1].toLowerCase()] = m[2].trim();
  });
  // date: "2026-11-30" or "2026-11-30 14:05"
  const d = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(meta.date || "");
  const createdAt = d
    ? Date.UTC(+d[1], +d[2] - 1, +d[3], +(d[4] || 12), +(d[5] || 0))
    : fs.statSync(path.join(ROOT, "posts", file)).mtimeMs;
  const images = (meta.images || meta.image || "")
    .split(",").map((s) => s.trim()).filter(Boolean)
    .map((name) => "images/" + encodeURIComponent(name));
  return {
    id: file.replace(/\.(md|txt)$/i, "").replace(/[^A-Za-z0-9_-]/g, "-"),
    createdAt,
    title: meta.title || "",
    body: body.trim(),
    images,
  };
}

const posts = fs.readdirSync(path.join(ROOT, "posts"))
  .filter((f) => /\.(md|txt)$/i.test(f) && !f.startsWith("_"))
  .map(parsePost);

// Warn (but don't fail) if a post names an image that isn't uploaded.
posts.forEach((p) => p.images.forEach((src) => {
  if (!fs.existsSync(path.join(ROOT, decodeURIComponent(src)))) console.warn(`Missing image: ${src} (post "${p.id}")`);
}));

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.cpSync(path.join(ROOT, "images"), path.join(OUT, "images"), { recursive: true });

const data = JSON.stringify(posts).replace(/</g, "\\u003c");
const html = fs.readFileSync(path.join(ROOT, "src", "template.html"), "utf8").replace("__DATA__", () => data);
fs.writeFileSync(path.join(OUT, "index.html"), html);
console.log(`Built ${posts.length} post(s).`);
