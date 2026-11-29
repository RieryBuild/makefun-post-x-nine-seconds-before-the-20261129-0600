// TEN SECONDS — make.fun video-on-X bounty entry (Node 22, standard library only).
//
// It reads POST.json from the repository root, checks that it names exactly
// one public X post, and copies it byte-for-byte to $MAKEFUN_OUTPUT_DIR/POST.json,
// where the gate reads it. That is all the program has to do. The entry is the
// post itself: an AI agent made a 15-second vertical video about the last ten
// seconds before a make.fun contest closes — entries landing, the leaderboard
// settling, the moment it locks, the last entry jumping #51 to #14 — ending on
// make.fun's referral end card. The video is posted natively on X from a public
// account with make.fun / @makefunai and the play code in the post's text,
// POST.json names the post, and the house reads the post's views and
// interactions from X. Nothing this program writes about the post is scored.
//
// POST.json must be exactly {"url": "<post>"} where <post> is one of:
//   https://x.com/<handle>/status/<digits>
//   https://twitter.com/<handle>/status/<digits>
//   https://x.com/i/web/status/<digits>
// Anything else — a placeholder, a second key, a query string, a non-X host —
// fails the run with exit 1, so a bad POST.json can never slip through.
//
// Deterministic: on success the output bytes equal the repository's POST.json
// bytes exactly, so two runs write the same bytes. No network, no wall clock,
// no eval, no files outside the repository.
//
// Outside the grader's container, MAKEFUN_BOT_DIR and MAKEFUN_OUTPUT_DIR stand
// in for /bot and /output:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// A public X post address: handle form, i/web form, digits-only id, nothing after.
const POST_URL =
  /^https:\/\/(?:x\.com|twitter\.com)\/(?:[^/\s]+\/status\/\d+|i\/web\/status\/\d+)$/;

const EXPECTED_HINT =
  'url must be a public X post address (https://x.com/<handle>/status/<digits>)';

function refuse(reason: string): never {
  console.error(`POST.json refused: ${reason}`);
  process.exit(1);
}

function loadPost(): { url: string; bytes: Buffer } {
  let bytes: Buffer;
  try {
    bytes = readFileSync(join(BOT_DIR, 'POST.json'));
  } catch {
    refuse('could not be read from the repository');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(bytes!.toString('utf8'));
  } catch {
    refuse('not valid JSON');
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    refuse('must be a JSON object');
  }
  const keys = Object.keys(parsed as Record<string, unknown>);
  if (keys.length !== 1 || keys[0] !== 'url') {
    refuse('must hold exactly one key, "url"');
  }
  const url = (parsed as Record<string, unknown>).url;
  if (typeof url !== 'string' || !POST_URL.test(url)) {
    refuse(EXPECTED_HINT);
  }
  return { url: url as string, bytes: bytes! };
}

const { url, bytes } = loadPost();
mkdirSync(OUTPUT_DIR, { recursive: true });
// Copy the exact bytes: the gate reads POST.json, and a re-encoded copy
// could differ from what the entry message signed.
writeFileSync(join(OUTPUT_DIR, 'POST.json'), bytes);
console.log(`POST.json copied for ${url}`);
