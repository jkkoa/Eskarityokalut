/* Eskarityökalut — Shared Deterministic Service Worker Cache Hash Helper
 * Computes a short SHA-256 content hash over all precached CORE_ASSETS + MEDIA_ASSETS
 * so sw.js CACHE_NAME stays atomically in sync with every shipped file, plus one hash per file
 * (ASSET_HASHES) so an update only downloads the files that really changed.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const CACHE_PREFIX = 'eskarityokalut-cache-';

export function parseSwAssets(swText) {
  const coreMatch = swText.match(/const\s+CORE_ASSETS\s*=\s*\[([\s\S]*?)\];/);
  const mediaMatch = swText.match(/const\s+MEDIA_ASSETS\s*=\s*\[([\s\S]*?)\];/);
  if (!coreMatch || !mediaMatch) {
    return null;
  }
  const core = [...coreMatch[1].matchAll(/['"]([^'"]+)['"]/g)].map(m => m[1]);
  const media = [...mediaMatch[1].matchAll(/['"]([^'"]+)['"]/g)].map(m => m[1]);
  return { core, media, all: [...core, ...media] };
}

export function resolveAssetToRelPath(assetUrl) {
  let clean = assetUrl.replace(/^\.\//, '');
  if (clean === '' || clean.endsWith('/')) {
    clean += 'index.html';
  }
  return clean;
}

export function computeSwCacheHash(rootDir, swText) {
  const parsed = parseSwAssets(swText);
  if (!parsed) {
    throw new Error('Could not parse CORE_ASSETS / MEDIA_ASSETS arrays in sw.js');
  }

  const missing = [];
  const fileMap = new Map();

  for (const url of parsed.all) {
    const rel = resolveAssetToRelPath(url);
    const abs = path.join(rootDir, rel);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
      missing.push({ url, rel });
      continue;
    }
    fileMap.set(rel, abs);
  }

  const hash = crypto.createHash('sha256');
  // Hash the manifest URL list itself so adding/removing entries always bumps the cache name
  hash.update('ASSETS\n');
  for (const url of [...parsed.all].sort()) {
    hash.update(`${url}\n`);
  }
  // Hash each unique precached file's canonical relative path + exact bytes
  hash.update('FILES\n');
  for (const rel of [...fileMap.keys()].sort()) {
    const bytes = fs.readFileSync(fileMap.get(rel));
    hash.update(`${rel}\0${bytes.length}\0`);
    hash.update(bytes);
    hash.update('\n');
  }

  const assetHashes = {};
  for (const rel of [...fileMap.keys()].sort()) {
    const bytes = fs.readFileSync(fileMap.get(rel));
    assetHashes[`./${rel}`] = crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  }

  const digest = hash.digest('hex').slice(0, 10);
  return {
    hash: digest,
    cacheName: `${CACHE_PREFIX}${digest}`,
    missing,
    parsed,
    assetHashes
  };
}

export const ASSET_HASHES_RE = /const\s+ASSET_HASHES\s*=\s*\{[\s\S]*?\};/;

export function formatAssetHashes(assetHashes) {
  const lines = Object.entries(assetHashes).map(([url, h]) => `  '${url}': '${h}'`);
  return `const ASSET_HASHES = {\n${lines.join(',\n')}\n};`;
}
