/**
 * 将 paldb-work-suitability.json 合并进 breeding-data.json
 * 运行: node scripts/merge-work-into-breeding.mjs
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeButcherDropFields } from './fetch-butcher-drops.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BREEDING = join(__dirname, '..', 'src', 'data', 'breeding-data.json');
const PALDB = join(__dirname, 'sources', 'paldb-work-suitability.json');

const EMPTY = {
  emit_flame: 0,
  watering: 0,
  seeding: 0,
  generate_electricity: 0,
  handcraft: 0,
  collection: 0,
  deforest: 0,
  mining: 0,
  oil_extraction: 0,
  product_medicine: 0,
  cool: 0,
  transport: 0,
  monster_farm: 0,
};

function normalizeEntry(raw) {
  if (!raw) return null;
  const { normalButcherDrops, bossButcherDrops } = normalizeButcherDropFields(raw);
  if (raw.workSuitability) {
    return {
      workSuitability: { ...EMPTY, ...raw.workSuitability },
      farmDrops: raw.farmDrops ?? [],
      normalButcherDrops,
      bossButcherDrops,
      elements: raw.elements?.length ? raw.elements : undefined,
    };
  }
  return {
    workSuitability: { ...EMPTY, ...raw },
    farmDrops: [],
    normalButcherDrops,
    bossButcherDrops,
    elements: undefined,
  };
}

const data = JSON.parse(readFileSync(BREEDING, 'utf8'));
const paldb = existsSync(PALDB) ? JSON.parse(readFileSync(PALDB, 'utf8')) : {};

let merged = 0;
for (const pal of data.pals) {
  const entry = normalizeEntry(paldb[pal.devName]);
  if (entry) {
    pal.workSuitability = entry.workSuitability;
    pal.farmDrops = entry.farmDrops.length ? entry.farmDrops : undefined;
    pal.normalButcherDrops = entry.normalButcherDrops.length ? entry.normalButcherDrops : undefined;
    pal.bossButcherDrops = entry.bossButcherDrops.length ? entry.bossButcherDrops : undefined;
    delete pal.butcherDrops;
    if (entry.elements?.length) pal.elements = entry.elements;
    merged++;
  } else {
    pal.workSuitability = pal.workSuitability ?? { ...EMPTY };
    delete pal.farmDrops;
    delete pal.normalButcherDrops;
    delete pal.bossButcherDrops;
    delete pal.butcherDrops;
  }
}

writeFileSync(BREEDING, JSON.stringify(data, null, 2), 'utf8');
console.log(`Merged work data for ${merged}/${data.pals.length} pals`);
