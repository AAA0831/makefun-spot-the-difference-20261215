// Sword Over the Cloud Sea — entrypoint (Node 22, TypeScript as-is).
//
// The game itself is a single offline page at game/index.html: every scene
// is generated as inline SVG by its own code, with no image files, no
// fonts and no network requests. Running this file validates the entry
// and assembles out/ — the playable game, its screenshots, and a
// dossier.json describing the entry for the judges.
//
//   node main.ts           build out/
//   node main.ts --check   validate only, write nothing

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync,
         rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const checkOnly = process.argv.includes("--check");

const TITLE = "Sword Over the Cloud Sea — Spot the Difference";
const DESCRIPTION =
  "An original spot-the-difference game over an eastern-fantasy cloud sea: " +
  "a swordsman rides his flying sword past a pagoda, pine cliffs and a " +
  "waterfall while two near-identical scenes hide 5, then 7, then 9 " +
  "differences across dawn, dusk and night. Every scene is drawn in code " +
  "as inline SVG — no image files, no network — and it plays offline in a " +
  "desktop browser with mouse, touch or keyboard. Found differences are " +
  "ringed in gold on both pictures, a large counter shows how many remain, " +
  "wrong clicks add five seconds, and three hints per level pulse around " +
  "a hidden difference.";

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// ---- validate the entry -------------------------------------------------
const gameFile = join(root, "game", "index.html");
if (!existsSync(gameFile)) fail("game/index.html is missing");
const game = readFileSync(gameFile, "utf8");

// Offline guarantee: the page must not reach the network. (The SVG
// xmlns="http://www.w3.org/2000/svg" namespace string is not a request.)
const gameNoNs = game.replaceAll('xmlns="http://www.w3.org/2000/svg"', "");
for (const pattern of [/https?:\/\//, /<script[^>]+src=/, /<link[^>]+href=/,
                       /url\(\s*['"]?(?!#)/, /fetch\(/, /XMLHttpRequest/, /WebSocket/]) {
  if (pattern.test(gameNoNs)) fail(`game/index.html matches ${pattern} — it must play offline`);
}
// The three levels and their difference counts are part of the entry.
for (const needle of ["Level 1", "Level 2", "Level 3", "differences left",
                      "sceneSVG", "DIFFS"]) {
  if (!game.includes(needle)) fail(`game/index.html is missing ${JSON.stringify(needle)}`);
}

const shotsDir = join(root, "screenshots");
const screenshots = existsSync(shotsDir)
  ? readdirSync(shotsDir).filter(f => /\.(png|jpe?g)$/.test(f)).sort()
  : [];
if (screenshots.length < 3 || screenshots.length > 4)
  fail(`expected 3 or 4 screenshots, found ${screenshots.length}`);
for (const shot of screenshots) {
  const size = statSync(join(shotsDir, shot)).size;
  if (size > 262144) fail(`screenshots/${shot} is ${size} bytes, over the 256 KiB cap`);
}

if (!existsSync(join(root, "LICENSE"))) fail("LICENSE is missing");

console.log(`${TITLE}`);
console.log(`  game/index.html  ${statSync(gameFile).size} bytes, offline, no external requests`);
console.log(`  screenshots      ${screenshots.join(", ")}`);
if (checkOnly) {
  console.log("  check            ok");
  process.exit(0);
}

// ---- assemble output ----------------------------------------------------
// In the grader this is /output; locally MAKEFUN_OUTPUT_DIR stands in.
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(out, { recursive: true });
cpSync(join(root, "game"), join(out, "game"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
cpSync(shotsDir, join(out, "screenshots"), { recursive: true });

// Hand in through the vendored make.fun library, as the kit starter does:
// the gate rebuilds dossier.json with its own copy and compares bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
console.log(`  ${out}             game/, screenshots/, dossier.json (${TITLE})`);
console.log(`  ${DESCRIPTION}`);
