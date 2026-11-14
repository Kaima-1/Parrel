// Renames Parrel to Parrel across the whole project: text inside files, and file or folder names.
//
// Run it from the project root (the folder that holds package.json):
//   node scripts/rename-to-parrel.mjs            shows what would change, changes nothing
//   node scripts/rename-to-parrel.mjs --apply    makes the changes
//
// Check the preview first. Anything that lives outside this code, such as a Supabase storage bucket name,
// an environment variable name or a live URL, must keep its real name or it will stop working.

import fs from "node:fs";
import path from "node:path";

const APPLY = process.argv.includes("--apply");
const ROOT = process.cwd();
const SKIP_DIRS = new Set(["node_modules", ".next", ".git", "dist", "build", "out", ".vercel", ".turbo", "coverage"]);
const SKIP_FILES = new Set(["package-lock.json", "yarn.lock", "pnpm-lock.yaml"]);
const TEXT_EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".md", ".mdx", ".css", ".html", ".txt", ".sql", ".yml", ".yaml", ".toml", ".env", ".example", ".webmanifest", ".xml", ".svg"]);

const RULES = [
  [/Parrel/g, "Parrel"],
  [/Parrel/g, "Parrel"],
  [/PARREL/g, "PARREL"],
  [/parrel/g, "parrel"],
  [/Parrel/g, "Parrel"],
  [/parrel/g, "parrel"],
  [/parrel/g, "parrel"],
];
const HAS_OLD = /style[\s_-]?sphere/i;
const rewrite = (text) => RULES.reduce((t, [re, to]) => t.replace(re, to), text);

const contentHits = [];
const renames = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { walk(full); }
    else if (!SKIP_FILES.has(entry.name) && (TEXT_EXT.has(path.extname(entry.name).toLowerCase()) || entry.name.startsWith(".env"))) {
      const text = fs.readFileSync(full, "utf8");
      if (HAS_OLD.test(text)) {
        const lines = text.split("\n").map((l, i) => [i + 1, l]).filter(([, l]) => HAS_OLD.test(l));
        contentHits.push({ file: full, count: lines.length, lines });
        if (APPLY) fs.writeFileSync(full, rewrite(text));
      }
    }
    if (HAS_OLD.test(entry.name)) renames.push(full);
  }
}
walk(ROOT);

console.log(APPLY ? "APPLIED\n" : "PREVIEW ONLY (add --apply to make the changes)\n");
console.log(`Text changes in ${contentHits.length} file(s):`);
for (const h of contentHits) {
  console.log(`\n  ${path.relative(ROOT, h.file)} (${h.count} line${h.count === 1 ? "" : "s"})`);
  h.lines.slice(0, 4).forEach(([n, l]) => console.log(`    ${n}: ${l.trim().slice(0, 110)}`));
  if (h.lines.length > 4) console.log(`    ... ${h.lines.length - 4} more`);
}

// Deepest paths first so a folder is renamed after the files inside it
renames.sort((a, b) => b.split(path.sep).length - a.split(path.sep).length);
console.log(`\nFile and folder renames: ${renames.length}`);
for (const from of renames) {
  const to = path.join(path.dirname(from), rewrite(path.basename(from)));
  console.log(`  ${path.relative(ROOT, from)}  ->  ${path.relative(ROOT, to)}`);
  if (APPLY) fs.renameSync(from, to);
}

const risky = contentHits.filter((h) => h.lines.some(([, l]) => /supabase|bucket|process\.env|NEXT_PUBLIC|https?:\/\//i.test(l)));
if (risky.length) {
  console.log("\nCheck these lines before applying. They may point at something outside the code that must keep its name:");
  risky.forEach((h) => console.log(`  ${path.relative(ROOT, h.file)}`));
}
if (!APPLY) console.log("\nNothing was changed.");
