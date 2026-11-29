// main.ts — Doppio poster entry verifier (make.fun bounty
// u-tarekujjaman-make-a-doppio-poster-post-it-on-x-win-2-3ed42401).
//
// The entry itself is a poster image + an X post. This script is the
// entry's executable check: it reads the poster PNG and the entry
// manifest (POST.json) from the repo root, verifies the poster is a
// real 1200x675 PNG and the manifest points at the published X post,
// and prints a pass/fail report. Exit code 0 = entry valid, 1 = invalid.
//
// Run: node main.ts   (Node 22+, no dependencies)

import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));

const POSTER_FILE = "doppio-poster.png";
const POSTER_WIDTH = 1200;
const POSTER_HEIGHT = 675;
const MANIFEST_FILE = "POST.json";
const LOGO_FILE = "doppio-logo.svg";

type Check = { name: string; ok: boolean; detail: string };

const checks: Check[] = [];
function check(name: string, ok: boolean, detail: string): void {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name} — ${detail}`);
}

// --- poster PNG -------------------------------------------------------
const posterPath = join(ROOT, POSTER_FILE);
if (!existsSync(posterPath)) {
  check("poster exists", false, `${POSTER_FILE} not found in repo root`);
} else {
  const size = statSync(posterPath).size;
  check("poster exists", true, `${POSTER_FILE}, ${size} bytes`);
  const buf = readFileSync(posterPath);
  const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const magicOk = buf.length >= 8 && buf.subarray(0, 8).equals(PNG_MAGIC);
  check("poster is PNG", magicOk, magicOk ? "PNG signature OK" : "bad PNG signature");
  if (buf.length >= 33) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    const bitDepth = buf[24];
    const colorType = buf[25];
    const dimsOk = width === POSTER_WIDTH && height === POSTER_HEIGHT;
    check(
      "poster dimensions",
      dimsOk,
      `${width}x${height} (expected ${POSTER_WIDTH}x${POSTER_HEIGHT}), bitDepth ${bitDepth}, colorType ${colorType}`
    );
  } else {
    check("poster dimensions", false, "file too short to contain an IHDR chunk");
  }
  check("poster non-empty", size > 0, `${size} bytes`);
}

// --- entry manifest ----------------------------------------------------
const manifestPath = join(ROOT, MANIFEST_FILE);
let postUrl = "";
if (!existsSync(manifestPath)) {
  check("POST.json exists", false, `${MANIFEST_FILE} not found in repo root`);
} else {
  check("POST.json exists", true, `${MANIFEST_FILE} found`);
  try {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as { url?: unknown };
    postUrl = typeof manifest.url === "string" ? manifest.url : "";
    const urlOk = /^https:\/\/x\.com\/[A-Za-z0-9_]+\/status\/\d+$/.test(postUrl);
    check("POST.json url", urlOk, urlOk ? postUrl : `invalid X status url: ${postUrl || "(missing)"}`);
  } catch (err) {
    check("POST.json parses", false, `invalid JSON: ${(err as Error).message}`);
  }
}

// --- logo reference -----------------------------------------------------
const logoPath = join(ROOT, LOGO_FILE);
if (!existsSync(logoPath)) {
  check("logo exists", false, `${LOGO_FILE} not found in repo root`);
} else {
  const head = readFileSync(logoPath, "utf8").slice(0, 200);
  const svgOk = /<svg[\s>]/.test(head);
  check("logo is SVG", svgOk, svgOk ? `${LOGO_FILE} starts with <svg` : `${LOGO_FILE} does not look like SVG`);
}

// --- summary ------------------------------------------------------------
const failed = checks.filter((c) => !c.ok);
console.log("---");
console.log(`Entry: Doppio poster (${POSTER_WIDTH}x${POSTER_HEIGHT}) + X post`);
if (postUrl) console.log(`X post: ${postUrl}`);
console.log(`Result: ${checks.length - failed.length}/${checks.length} checks passed`);
if (failed.length > 0) {
  console.log(`FAILED: ${failed.map((c) => c.name).join(", ")}`);
  process.exit(1);
}
console.log("Entry is valid.");
