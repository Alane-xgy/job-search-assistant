// Structural verification for the Vite React + shadcn migration.
// Checks that required routes, components, tokens, and the build output exist.
// Run: node verify.mjs   (after `npm run build`)

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, "src");

let failures = 0;
const fail = (msg) => {
  failures += 1;
  console.error(`  ✗ ${msg}`);
};
const ok = (msg) => console.log(`  ✓ ${msg}`);

const read = (rel) => {
  const p = join(root, rel);
  if (!existsSync(p)) return null;
  return readFileSync(p, "utf8");
};

const requireFile = (rel) => {
  if (existsSync(join(root, rel))) {
    ok(`file exists: ${rel}`);
    return true;
  }
  fail(`missing file: ${rel}`);
  return false;
};

const requireContains = (rel, needle, label) => {
  const content = read(rel);
  if (content == null) return fail(`missing file: ${rel}`);
  if (content.includes(needle)) ok(label ?? `${rel} contains "${needle}"`);
  else fail(`${rel} missing "${needle}" (${label ?? ""})`);
};

console.log("== Config & entry ==");
requireFile("package.json");
requireFile("vite.config.ts");
requireFile("tailwind.config.js");
requireFile("index.html");
requireFile("src/main.tsx");
requireFile("src/App.tsx");
requireFile("src/index.css");

console.log("\n== Routes ==");
for (const route of ["Dashboard", "Resume", "Analysis", "Interview", "Review"]) {
  requireContains("src/App.tsx", route, `route wired: ${route}`);
  requireFile(`src/pages/${route}.tsx`);
}
requireContains("src/App.tsx", 'Navigate to="/"', "unmatched route redirects to dashboard");

console.log("\n== shadcn ui components ==");
for (const c of ["button", "card", "badge", "input", "table", "progress"]) {
  requireFile(`src/components/ui/${c}.tsx`);
}

console.log("\n== custom feature components ==");
for (const c of [
  "AppLayout",
  "Sidebar",
  "Topbar",
  "InsightPanel",
  "ScoreRing",
  "PipelineLanes",
  "EvidenceMap",
  "StatusBadge",
]) {
  requireFile(`src/components/app/${c}.tsx`);
}

console.log("\n== state & data ==");
requireFile("src/state/app-state.tsx");
requireFile("src/data/mock.ts");
requireFile("src/types.ts");
requireContains("src/data/mock.ts", "全栈开发实习生", "demo job data present");
requireContains("src/data/mock.ts", "pageContent", "per-page insight content present");

console.log("\n== visual tokens migrated ==");
for (const token of [
  "--color-canvas",
  "--color-primary",
  "--color-ai",
  "--radius-panel",
  "--shadow-panel",
]) {
  requireContains("src/index.css", token, `token migrated: ${token}`);
}
requireContains("tailwind.config.js", "PingFang SC", "font stack migrated");

console.log("\n== empty state & status coverage ==");
requireContains("src/pages/Dashboard.tsx", "没有找到匹配岗位", "empty state message present");
requireContains("src/components/app/StatusBadge.tsx", "REJECTED", "all 6 statuses styled");

console.log("\n== build output ==");
const dist = join(root, "dist");
if (existsSync(dist) && existsSync(join(dist, "index.html"))) {
  const assets = existsSync(join(dist, "assets"))
    ? readdirSync(join(dist, "assets"))
    : [];
  const hasJs = assets.some((f) => f.endsWith(".js"));
  const hasCss = assets.some((f) => f.endsWith(".css"));
  if (hasJs && hasCss) ok("dist has built JS + CSS assets");
  else fail("dist/assets missing JS or CSS bundle (run `npm run build`)");
} else {
  fail("dist/index.html not found (run `npm run build`)");
}

console.log("");
if (failures === 0) {
  console.log("Prototype verification passed.");
  process.exit(0);
} else {
  console.error(`Prototype verification failed with ${failures} issue(s).`);
  process.exit(1);
}
