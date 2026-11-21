// Serves the built site (dist/) on Azure App Service, with no dependencies.
// Run with: npm start   (App Service sets PORT)
// - unknown paths return index.html, so refreshing /platform/activity or /me works
// - hashed files in /assets are cached for a year; index.html is never cached, so a new deployment shows up at once
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Next to this file when deployed (the built site is copied beside it); in the repo the built site is in dist/
const here = resolve(fileURLToPath(new URL('.', import.meta.url)));
const root = existsSync(join(here, 'dist', 'index.html')) ? join(here, 'dist') : here;
// Never hand out the server's own files
const hidden = new Set(['server.mjs', 'package.json']);
const port = Number(process.env.PORT || process.env.WEBSITES_PORT || 8080);

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8'
};

const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin'
};

function fileFor(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const full = normalize(join(root, decoded));
  // never leave the dist folder
  if (full !== root && !full.startsWith(root + sep)) return null;
  if (hidden.has(full.slice(root.length + 1))) return null;
  return existsSync(full) && statSync(full).isFile() ? full : null;
}

createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  const urlPath = (req.url || '/').split('?')[0];
  const asset = fileFor(urlPath);
  // A missing file with an extension is a real 404 (e.g. an old script); anything else is a page of the app
  const isPage = !asset && extname(urlPath) === '';
  const file = asset ?? (isPage ? fileFor('/index.html') : null);

  if (!file) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...securityHeaders }).end('Not found');
    return;
  }

  const hashed = urlPath.startsWith('/assets/');
  res.writeHead(200, {
    'Content-Type': types[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : file.endsWith('index.html') ? 'no-cache' : 'public, max-age=3600',
    ...securityHeaders
  });
  if (req.method === 'HEAD') res.end();
  else createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Serving ${root} on port ${port}`));
