/**
 * 将 paldb-unique-combos.json 中尚未收录的特殊配种合并进 breeding-data.json
 * 运行: node scripts/merge-paldb-unique-combos.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  filterDeprecatedUniqueBreeds,
  isDeprecatedUniqueBreed,
} from './lib/deprecated-unique-breeds-1_0.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_PATH = join(__dirname, '..', 'src', 'data', 'breeding-data.json');
const COMBOS_PATH = join(__dirname, 'sources', 'paldb-unique-combos.json');

function buildNameMaps(pals) {
  const byEn = new Map();
  for (const p of pals) {
    byEn.set(p.nameEn.toLowerCase(), p);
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

function comboKey(entry) {
  return [entry.parentA, entry.parentB].sort().join('+') + '->' + entry.child;
}

function main() {
  const data = JSON.parse(readFileSync(DATA_PATH, 'utf8'));
  const parsed = JSON.parse(readFileSync(COMBOS_PATH, 'utf8'));
  const byEn = buildNameMaps(data.pals);
  const seen = new Set(data.uniqueBreeds.map(comboKey));
  let added = 0;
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
    if (isDeprecatedUniqueBreed(entry)) continue;
    const key = comboKey(entry);
    if (seen.has(key)) continue;
    seen.add(key);
    data.uniqueBreeds.push(entry);
    added++;
  }

  data.uniqueBreeds = filterDeprecatedUniqueBreeds(data.uniqueBreeds);
  data.meta.uniqueBreedCount = data.uniqueBreeds.length;
  data.meta.sources = [...new Set([...(data.meta.sources ?? []), 'paldb.cc/Unique_Combo_list_1.0'])];

  writeFileSync(DATA_PATH, JSON.stringify(data, null, 2), 'utf8');
  console.log(`Merged ${added} unique combo(s); total ${data.meta.uniqueBreedCount}`);
  if (unmatched.length) {
    console.log(`Unmatched (${unmatched.length}):`, unmatched.slice(0, 5).map((u) => u.childNameEn).join(', '));
  }
}

main();
