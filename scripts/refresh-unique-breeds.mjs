/**
 * 从 paldb.cc Breed Unique 表刷新 uniqueBreeds，剔除 1.0 已废弃组合
 * 运行: node scripts/refresh-unique-breeds.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  filterDeprecatedUniqueBreeds,
  isDeprecatedUniqueBreed,
} from './lib/deprecated-unique-breeds-1_0.mjs';
import { mergeUniqueBreeds, buildSameSpeciesSupplements } from './lib/paldex-breeding.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_PATH = join(__dirname, '..', 'src', 'data', 'breeding-data.json');

function extractItemLinks(cellHtml) {
  const links = [];
  const re = /href="([^"]+)"[^>]*>(?:<img[^>]*\/>)?([^<]+)<\/a>/g;
  let m;
  while ((m = re.exec(cellHtml)) !== null) {
    links.push({ slug: m[1], nameEn: m[2].trim() });
  }
  return links;
}

function parseUniqueTable(html) {
  const section = html.match(/id="BreedUnique"[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/);
  if (!section) throw new Error('Could not parse Breed Unique table');

  const combos = [];
  const trRe = /<tr>([\s\S]*?)<\/tr>/g;
  let m;
  while ((m = trRe.exec(section[1])) !== null) {
    const cells = [...m[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((c) => c[1]);
    if (cells.length < 2) continue;

    const parents = extractItemLinks(cells[0]);
    const children = extractItemLinks(cells[1]);
    if (parents.length < 1 || children.length < 1) continue;

    const childNameEn = children[0].nameEn;

    if (parents.length === 1 || (parents.length === 2 && parents[0].slug === parents[1].slug)) {
      combos.push({
        type: 'same_species',
        parentANameEn: parents[0].nameEn,
        parentBNameEn: parents[0].nameEn,
        childNameEn,
      });
      continue;
    }

    if (parents.length === 2) {
      combos.push({
        type: 'unique',
        parentANameEn: parents[0].nameEn,
        parentBNameEn: parents[1].nameEn,
        childNameEn,
      });
    }
  }
  return combos;
}

function buildNameMaps(pals) {
  const byEn = new Map();
  for (const p of pals) {
    byEn.set(p.nameEn.toLowerCase(), p);
    // 模糊：去空格
    byEn.set(p.nameEn.toLowerCase().replace(/\s/g, ''), p);
  }
  return byEn;
}

function resolveByName(nameEn, byEn) {
  const key = nameEn.toLowerCase();
  if (byEn.has(key)) return byEn.get(key);
  const compact = key.replace(/\s/g, '');
  if (byEn.has(compact)) return byEn.get(compact);
  for (const [k, v] of byEn) {
    if (k.replace(/\s/g, '') === compact) return v;
  }
  return null;
}

async function fetchBreedingHtml() {
  for (const url of ['https://paldb.cc/Breeding_Farm', 'https://paldb.cc/cn/Breeding_Farm']) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (res.ok) return res.text();
    } catch {
      /* retry */
    }
  }
  throw new Error('Failed to fetch paldb Breeding Farm');
}

async function main() {
  const data = JSON.parse(readFileSync(DATA_PATH, 'utf8'));
  const before = data.uniqueBreeds.length;
  const removedBefore = data.uniqueBreeds.filter(isDeprecatedUniqueBreed);

  console.log(`Current uniqueBreeds: ${before} (${removedBefore.length} deprecated still present)`);

  const html = await fetchBreedingHtml();
  const parsed = parseUniqueTable(html);
  console.log(`Parsed ${parsed.length} combos from paldb Breed Unique`);

  const byEn = buildNameMaps(data.pals);
  const uniqueBreeds = [];
  const seen = new Set();
  const unmatched = [];

  for (const combo of parsed) {
    const parentA = resolveByName(combo.parentANameEn, byEn);
    const parentB = resolveByName(combo.parentBNameEn, byEn);
    const child = resolveByName(combo.childNameEn, byEn);
    if (!parentA || !parentB || !child) {
      unmatched.push(combo);
      continue;
    }
    const entry = {
      type: combo.type,
      parentA: parentA.devName,
      parentB: parentB.devName,
      child: child.devName,
    };
    const key = [entry.parentA, entry.parentB].sort().join('+') + '->' + entry.child;
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueBreeds.push(entry);
  }

  const filtered = filterDeprecatedUniqueBreeds(uniqueBreeds);
  const sameSpeciesSupplements = buildSameSpeciesSupplements(data.pals);
  const merged = mergeUniqueBreeds(filtered, sameSpeciesSupplements);
  const deprecatedInPaldb = uniqueBreeds.filter(isDeprecatedUniqueBreed);

  data.uniqueBreeds = merged;
  data.meta.uniqueBreedCount = merged.length;
  data.meta.sources = [...new Set([...(data.meta.sources ?? []), 'paldb.cc/Breed_Unique_1.0'])];

  writeFileSync(DATA_PATH, JSON.stringify(data, null, 2), 'utf8');

  console.log(`Written ${merged.length} uniqueBreeds (${sameSpeciesSupplements.length} same-species supplements)`);
  if (unmatched.length) {
    console.log(`Unmatched (${unmatched.length}):`, unmatched.slice(0, 5).map((u) => u.childNameEn).join(', '));
  }
  if (deprecatedInPaldb.length) {
    console.log(`Deprecated filtered from paldb: ${deprecatedInPaldb.length}`);
  }
  if (removedBefore.length) {
    console.log(
      'Removed deprecated 1.0 combos:',
      removedBefore.map((e) => `${e.parentA}+${e.parentB}→${e.child}`).join(', '),
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
