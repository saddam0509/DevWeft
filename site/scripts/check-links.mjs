// Checks every internal link and image in the built site (dist/).
// Usage: npm run build && npm run check:links
// External links are listed but not fetched; check them with a tool such as lychee.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, posix } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const base = (process.env.BASE_PATH ?? '/DevWeft').replace(/\/$/, '');

const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.html')) files.push(p);
  }
})(dist);

const ids = new Map();
const idsOf = (file) => {
  if (!ids.has(file)) {
    const html = readFileSync(file, 'utf8');
    ids.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  }
  return ids.get(file);
};

const toFile = (urlPath) => {
  if (base && !urlPath.startsWith(base + '/') && urlPath !== base) return null;
  let p = urlPath.slice(base.length) || '/';
  p = decodeURIComponent(p);
  const candidates = p.endsWith('/') ? [p + 'index.html'] : [p, p + '/index.html', p + '.html'];
  for (const c of candidates) {
    const f = join(dist, c);
    if (existsSync(f) && statSync(f).isFile()) return f;
  }
  return undefined;
};

let broken = 0;
const external = new Set();
for (const file of files) {
  const html = readFileSync(file, 'utf8');
  const pagePath = '/' + relative(dist, file).replace(/index\.html$/, '').replace(/\\/g, '/');
  const pageUrl = base + pagePath;
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const raw = m[1].replace(/&amp;/g, '&');
    if (/^(mailto:|data:|javascript:)/.test(raw)) continue;
    if (/^https?:\/\//.test(raw)) { external.add(raw); continue; }
    const [pathPart, hash] = raw.split('#');
    const target = pathPart === '' ? pageUrl : posix.resolve(posix.dirname(pageUrl + 'x'), pathPart) + (pathPart.endsWith('/') ? '/' : '');
    const f = pathPart === '' ? file : toFile(target);
    if (f === null) continue; // outside the site's base path
    if (!f) { console.log(`BROKEN  ${pagePath} -> ${raw}`); broken++; continue; }
    if (hash && f.endsWith('.html') && !idsOf(f).has(decodeURIComponent(hash)) && hash !== '_top') {
      console.log(`ANCHOR  ${pagePath} -> ${raw}`); broken++;
    }
  }
}
console.log(`${files.length} pages checked, ${broken} problem(s), ${external.size} external links not fetched.`);
process.exit(broken ? 1 : 0);
