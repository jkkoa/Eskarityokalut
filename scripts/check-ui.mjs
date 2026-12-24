#!/usr/bin/env node
/* Eskarityökalut — guardrails without dependencies, adapted from Eskaripelit
 * Usage: node scripts/check-ui.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeSwCacheHash, formatAssetHashes, ASSET_HASHES_RE } from './sw-hash.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PALETTE = 'shared/palette.css';
const errors = [];
const fail = msg => errors.push(msg);

const files = fs.readdirSync(ROOT, { recursive: true, withFileTypes: true })
  .filter(f => f.isFile())
  .map(f => path.relative(ROOT, path.join(f.parentPath, f.name)).split(path.sep).join('/'))
  .filter(f => !/(^|\/)\./.test(f));
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const eachLine = (text, fn) => text.split('\n').forEach((line, i) => fn(line, i + 1));
const withoutComments = css => css.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));

/* 1. Colours, durations and corner radii come from palette.css */
for (const f of files.filter(f => /\.(css|js|html)$/.test(f) && f !== PALETTE && f !== 'sw.js')) {
  eachLine(read(f), (line, n) => {
    if (/<meta name="theme-color"/.test(line)) return;
    const hex = line.match(/(?<![\w-])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/i);
    if (hex) fail(`Raw colour ${hex[0]} in ${f}:${n}`);
  });
}
for (const f of files.filter(f => f.endsWith('.css') && f !== PALETTE)) {
  const css = withoutComments(read(f));
  eachLine(css, (line, n) => {
    const time = line.match(/(?<![\w.-])\d*\.?\d+m?s\b/);
    if (time) fail(`Raw duration ${time[0]} in ${f}:${n}`);
    const radius = line.match(/border-radius:\s*([^;]+);/);
    if (radius && !/^(var\(--radius-[a-z-]+\)|50%|0)$/.test(radius[1])) fail(`Raw border-radius ${radius[1]} in ${f}:${n}`);
  });
  if (css.split('{').length !== css.split('}').length) fail(`Unbalanced braces in ${f}`);
}

/* 2. Every token that is used exists */
const palette = read(PALETTE);
for (const f of files.filter(f => /\.(css|js|html)$/.test(f))) {
  const text = read(f);
  for (const [, token] of text.matchAll(/var\((--[a-z0-9-]+)[,)]/g)) {
    if (!palette.includes(`${token}:`) && !text.includes(`${token}:`) && !read('shared/style.css').includes(`${token}:`)
      && !files.some(js => js.endsWith('.js') && read(js).includes(`'${token}'`))) fail(`Unknown token ${token} in ${f}`);
  }
}

/* 3. Storage keys carry this app's prefix, because Eskaripelit shares the same storage */
for (const f of files.filter(f => /\.(js|html)$/.test(f) && f !== 'shared/ui.js' && f !== 'testi.html')) {
  if (/\blocalStorage\b|\bsessionStorage\b/.test(read(f))) fail(`${f} must use UI.store instead of localStorage`);
}

/* 4. Nothing is loaded from other sites */
for (const f of files.filter(f => /\.(css|js|html)$/.test(f))) {
  eachLine(read(f), (line, n) => {
    if (/(?:src|href)=["']https?:|url\(["']?https?:|import\s.*https?:/.test(line)) fail(`External file in ${f}:${n}`);
  });
}

/* 5. The service worker precaches every shipped file, its hashes are current, and it leaves other apps' caches alone */
const sw = read('sw.js');
const { cacheName, missing, assetHashes, parsed } = computeSwCacheHash(ROOT, sw);
const shipped = files.filter(f => !/^(scripts\/|sw\.js$|.*\.md$)/.test(f)).map(f => `./${f}`);
for (const f of shipped) if (!parsed.all.includes(f)) fail(`sw.js does not precache ${f}`);
for (const m of missing) fail(`sw.js lists a missing file ${m.url}`);
if (sw.match(ASSET_HASHES_RE)?.[0] !== formatAssetHashes(assetHashes) || !sw.includes(`const CACHE_NAME = '${cacheName}';`)) {
  fail('sw.js is out of date: run "node scripts/sync-sw-cache.mjs"');
}
if (!sw.includes('k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME')) fail('sw.js may delete the caches of other apps');

if (errors.length) {
  console.error(`[check-ui] ${errors.length} problem(s):\n${errors.map(e => `  - ${e}`).join('\n')}`);
  process.exit(1);
}
console.log('[check-ui] All checks passed.');
