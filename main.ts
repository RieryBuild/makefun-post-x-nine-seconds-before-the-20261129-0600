// Nine seconds before the deadline — r2 entry program ("neon vault race").
//
// The entry itself is the X post: a short video about the final seconds
// before a contest closes, as entries land and the leaderboard locks, posted
// natively on X with the make.fun link, @makefunai, and the play code in its
// text. This program does the one mechanical job the bounty asks of the
// repository: it hands the post's address to the gate.
//
// It reads POST.json from the bot directory, checks that it names exactly one
// real X status URL (no placeholder, no extra keys, no malformed address),
// and copies the file byte-for-byte into the output directory. A bad
// POST.json is refused with a non-zero exit instead of being handed on, so a
// broken address can never be submitted by accident.
//
// Node 22, standard library only. No network, no clock, no files outside the
// bot directory and the output directory.
//
// Run it the grader's way:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const POST_FILENAME = 'POST.json';

// A real X status address: https://x.com/<handle>/status/<digits>.
// The handle is letters, digits and underscores; the status id is digits
// only. Anything else — the starter placeholder, another domain, http, a
// query string, a fragment — is not a post address and is refused.
const POST_URL_PATTERN = /^https:\/\/x\.com\/[A-Za-z0-9_]+\/status\/[0-9]+$/;

function refuse(reason: string): never {
  console.error(`refusing POST.json: ${reason}`);
  process.exit(1);
}

function loadPostFile(): string {
  const sourcePath = join(BOT_DIR, POST_FILENAME);
  if (!existsSync(sourcePath)) {
    refuse(`no ${POST_FILENAME} in ${BOT_DIR}`);
  }
  return readFileSync(sourcePath, 'utf8');
}

function extractPostUrl(raw: string): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    refuse(`${POST_FILENAME} is not valid JSON`);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    refuse(`${POST_FILENAME} must be a JSON object with a single "url" key`);
  }
  const keys = Object.keys(parsed);
  if (keys.length !== 1 || keys[0] !== 'url') {
    refuse(`${POST_FILENAME} must hold exactly one key, "url" (found ${keys.length})`);
  }
  const url = (parsed as { url: unknown }).url;
  if (typeof url !== 'string' || !POST_URL_PATTERN.test(url)) {
    refuse(`"url" is not a real x.com status address: ${String(url)}`);
  }
  // A real status id is long (today's are 19 digits). A short one means the
  // address was truncated or mistyped, so refuse it rather than hand on a
  // dead link.
  const statusId = url.split('/').pop() ?? '';
  if (statusId.length < 10) {
    refuse(`status id looks truncated (only ${statusId.length} digits): ${url}`);
  }
  return url;
}

function handOver(): void {
  const raw = loadPostFile();
  const url = extractPostUrl(raw);
  mkdirSync(OUTPUT_DIR, { recursive: true });
  copyFileSync(join(BOT_DIR, POST_FILENAME), join(OUTPUT_DIR, POST_FILENAME));
  console.log(`post handed over: ${url}`);
}

handOver();
