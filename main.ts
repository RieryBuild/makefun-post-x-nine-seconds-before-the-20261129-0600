// main.ts — entrypoint for "Nine seconds before the deadline" (r3).
//
// Validates POST.json (the X post's address) and copies its URL,
// byte-for-byte deterministic, to the grader output dir as output.json.
// Node 22 standard library only: no network, no clock, no eval, no random.
// Grader contract: run as `node /bot/main.ts` (node22) with a read-only
// repo at /bot and MAKEFUN_OUTPUT_DIR=/output.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const POST_FILENAME = "POST.json";
const OUTPUT_FILENAME = "output.json";

// An X post's address: https://x.com/<handle>/status/<id> (or twitter.com).
// Handle is 1-15 chars (letters, digits, underscore); status id is digits
// only; no trailing slash, no query string, no fragment.
const URL_RE =
  /^https:\/\/(x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/([0-9]+)$/;

function fail(message: string): never {
  process.stderr.write(`main.ts: ${message}\n`);
  process.exit(1);
}

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const postPath = join(here, POST_FILENAME);

  let raw: string;
  try {
    raw = readFileSync(postPath, "utf8");
  } catch {
    fail("cannot read POST.json next to main.ts");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    fail("POST.json is not valid JSON");
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    fail("POST.json must be a JSON object, not an array or scalar");
  }

  // Validation: POST.json must be a single-key object {"url": "<x post>"}.
  // Anything else (array, scalar, extra keys, a missing "url") is refused
  // here, before the URL itself is ever looked at.
  const entries = Object.entries(parsed as Record<string, unknown>);
  if (entries.length !== 1) {
    fail('POST.json must have exactly one key, "url"');
  }
  const [key, value] = entries[0];
  if (key !== "url") {
    fail('POST.json must have exactly one key, "url"');
  }

  const url = value;
  if (typeof url !== "string") {
    fail('"url" in POST.json must be a string');
  }

  if (!URL_RE.test(url)) {
    fail(
      `"url" must be https://x.com/<handle>/status/<id> (or twitter.com), got ${JSON.stringify(url)}`,
    );
  }

  // Deterministic output: the URL alone, re-serialized, one line.
  const outText = JSON.stringify({ url }) + "\n";

  const envDir = process.env.MAKEFUN_OUTPUT_DIR;
  const outDir =
    envDir !== undefined && envDir !== "" ? envDir : join(here, "output");
  try {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, OUTPUT_FILENAME), outText, "utf8");
  } catch {
    fail(`cannot write output.json into ${outDir}`);
  }

  process.stdout.write(outText);
}

main();
