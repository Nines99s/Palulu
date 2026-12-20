// Fetch only into a review candidate. Offline replay accepts a directory of raw responses.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { parseProbe, parseWorkTable, workPages } from './lib/paldb-tables.mjs';

const raw = process.argv[2];
const catalog = JSON.parse(readFileSync(new URL('sources/catalog-1.0.json', import.meta.url)));
const references = {};
const archive = resolve('.tmp', 'responses', new Date().toISOString().replaceAll(':', '-'));
if (!raw) mkdirSync(archive, { recursive: true });
async function request(url) {
  for (let attempt = 0; ; attempt++) {
    let response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (response.ok) return await response.text();
      throw new Error(url + ' HTTP ' + response.status);
    } catch (error) {
      if (attempt >= 2 || (response && response.status < 500 && response.status !== 429)) throw error;
      await delay(1500 * (2 ** attempt));
    }
  }
}
async function obtain(path, file) {
  const url = 'https://paldb.cc/' + path;
  let body;
  if (raw) body = readFileSync(resolve(raw, file), 'utf8');
  else {
    body = await request(url);
    writeFileSync(resolve(archive, file), body, { flag: 'wx' });
    await delay(500);
  }
  references[url] = createHash('sha256').update(body).digest('hex');
  return body;
}

const input = JSON.parse(await obtain('json/iv_cn.json', 'iv_cn.json'));
const ignored = [];
const ids = new Set();
for (const { Code, IgnoreCombi } of input) {
  assert(Code && !ids.has(Code) && typeof IgnoreCombi === 'boolean', 'Invalid calculator species ' + Code);
  ids.add(Code);
  if (IgnoreCombi && catalog[Code]) ignored.push(Code);
}
for (const dev of Object.keys(catalog)) assert(ids.has(dev), 'Missing calculator ID ' + dev);
const outsideCatalog = [...ids].filter((id) => !catalog[id]);
assert.deepEqual(outsideCatalog, ['ChickenPal_Gold'], 'Review changes to the 1.0 catalog');
const work = {};
for (const [page, field] of Object.entries(workPages)) {
  const html = await obtain('cn/' + page, page + '.html');
  assert(html.includes('href="version">v1.0.5<'), 'Review version before importing ' + page);
  const levels = parseWorkTable(html, page);
  for (const id of Object.keys(levels)) {
    assert(ids.has(id), 'Unresolved work ID ' + id);
    if (!catalog[id]) delete levels[id];
  }
  work[field] = levels;
}

const probes = {};
const parents = ['DomeArmorDragon', 'BlueSkyDragon', 'YakushimaMonster001', 'ChickenPal',
  'SheepBall', 'DrillGame', 'DarkFlameFox', 'JetDragon', 'BlackPuppy_Ice', 'WingGolem', 'CatMage', 'FoxMage'];
const excluded = ['KingWhale', 'WorldTreeDragon'];
const mates = Object.keys(catalog).filter((id) => !excluded.includes(id));
for (const parent of parents) {
  const html = await obtain('cn/api/pal_breed_2a?parent2a=' + parent, 'pairs-' + parent);
  const rows = parseProbe(html, parent);
  assert.equal(rows.size, mates.length + outsideCatalog.length);
  probes[parent] = mates.map((mate) => {
    const child = rows.get(mate);
    assert(child && mates.includes(child), 'Unresolved probe ' + parent + '/' + mate);
    return child;
  });
}
const stamp = resolve(raw || archive, 'retrieved.txt');
if (!raw) writeFileSync(stamp, new Date().toISOString().slice(0, 10), { flag: 'wx' });
if (!existsSync(stamp)) {
  throw new Error('Missing retrieved.txt in raw response directory. Supply the original UTC capture date (YYYY-MM-DD).');
}
const candidate = {
  reviewedScope: 'Palulu 1.0', retrieved: readFileSync(stamp, 'utf8').trim(),
  outsideCatalog, excluded, ignored, work, mates, probes, references,
};
if (process.argv[3] === '--verify') {
  const saved = JSON.parse(readFileSync('.tmp/paldb-candidate.json'));
  assert.deepEqual(candidate, saved, 'Candidate differs from raw inputs');
} else {
  mkdirSync('.tmp', { recursive: true });
  writeFileSync('.tmp/paldb-candidate.json', JSON.stringify(candidate, null, 2) + '\n');
  if (!raw) console.log('Raw inputs:', archive);
  console.log('Candidate saved. Run npm run data:diff to review.');
}
