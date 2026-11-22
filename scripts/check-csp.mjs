// Fails the build when the Content-Security-Policy in public/_headers does not allow the page's inline scripts.
// The policy lists each inline <script> by its SHA-256 hash, so editing one of those scripts in index.html
// changes its hash: without this check the site would deploy and silently lose that script.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const html = readFileSync('dist/index.html', 'utf8');
const headers = readFileSync('public/_headers', 'utf8');

const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const missing = inline
  .map((code) => 'sha256-' + createHash('sha256').update(code).digest('base64'))
  .filter((hash) => !headers.includes(`'${hash}'`));

if (missing.length > 0) {
  console.error('\nThe Content-Security-Policy in public/_headers is missing these inline-script hashes:');
  for (const hash of missing) console.error(`  '${hash}'`);
  console.error('Add them to script-src (or move the script into a file) and build again.\n');
  process.exit(1);
}
console.log(`CSP check passed (${inline.length} inline scripts allowed).`);
