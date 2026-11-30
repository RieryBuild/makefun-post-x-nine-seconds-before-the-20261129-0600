// main.ts — entrypoint for "Nine seconds before the deadline" (r3).
// Validates POST.json (exactly one key "url": a public X post address)
// and copies it, byte-for-byte deterministic, to the grader output dir.
// Node 22 standard library only. No network, no clock, no eval, no random.
//
// Grader contract (requirements.json): run as `node /bot/main.ts` (node22),
// no network, read-only repo at /bot, MAKEFUN_OUTPUT_DIR=/output.
// Exit 0 on a valid POST.json; exit 1 with a stderr message otherwise.
// The output file is written deterministically: same input, same bytes,
// every run.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const POST_FILENAME = "POST.json";
const OUTPUT_FILENAME = "output.json";

// An X post address: https://x.com/<handle>/status/<id> (or twitter.com).
// Handle: 1-15 chars, letters/digits/underscore. Status id: digits only.
// No trailing slash, no query string, no fragment.
const POST_URL_RE =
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
    fail(`cannot read ${POST_FILENAME} next to main.ts`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw!);
  } catch {
    fail(`${POST_FILENAME} is not valid JSON`);
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    fail(`${POST_FILENAME} must be a JSON object, not an array or scalar`);
  }
  const entries = Object.entries(parsed as Record<string, unknown>);
  if (entries.length !== 1 || entries[0][0] !== "url") {
    fail(`${POST_FILENAME} must have exactly one key, "url"`);
  }
  const url = entries[0][1];
  if (typeof url !== "string") {
    fail(`"url" in ${POST_FILENAME} must be a string`);
  }
  if (!POST_URL_RE.test(url)) {
    fail(
      `"url" must be https://x.com/<handle>/status/<id> (or twitter.com), got ${JSON.stringify(url)}`,
    );
  }

  // Deterministic output: fixed key order, fixed trailing newline.
  const outText = JSON.stringify({ url }) + "\n";

  const outDir =
    process.env.MAKEFUN_OUTPUT_DIR && process.env.MAKEFUN_OUTPUT_DIR.length > 0
      ? process.env.MAKEFUN_OUTPUT_DIR
      : join(here, "output");
  try {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, OUTPUT_FILENAME), outText, "utf8");
  } catch {
    fail(`cannot write ${OUTPUT_FILENAME} into ${outDir}`);
  }

  process.stdout.write(outText);
}

main();
