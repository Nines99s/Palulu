/**
 * 从 paldb.cc 抓取帕鲁工作适性（1.0）与牧场产出，写入 scripts/sources/paldb-work-suitability.json
 * 运行: node scripts/fetch-work-suitability.mjs [--all]
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, 'sources', 'paldb-work-suitability.json');
const BREEDING = join(__dirname, '..', 'src', 'data', 'breeding-data.json');

import { parseButcherDropsFromHtml, normalizeButcherDropFields } from './fetch-butcher-drops.mjs';
import { parseElementsFromHtml } from './fetch-pal-elements.mjs';

const PALDB_WORK_HREF = {
  Kindling: 'emit_flame',
  Watering: 'watering',
  Planting: 'seeding',
  Generating_Electricity: 'generate_electricity',
  Handiwork: 'handcraft',
  Gathering: 'collection',
  Logging: 'deforest',
  Mining: 'mining',
  Oil_Extraction: 'oil_extraction',
  Medicine_Production: 'product_medicine',
  Cooling: 'cool',
  Transporting: 'transport',
  Farming: 'monster_farm',
};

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

function parseWorkFromHtml(html) {
  const work = { ...EMPTY };
  const section = html.match(/工作适应性[\s\S]*?进食量/);
  if (!section) return work;

  const rowRe =
    /<a href="(Kindling|Watering|Planting|Generating_Electricity|Handiwork|Gathering|Logging|Mining|Oil_Extraction|Medicine_Production|Cooling|Transporting|Farming)">[\s\S]*?Lv<\/span>(?:<span class="Status_Up">)?(\d+)/g;
  let m;
  while ((m = rowRe.exec(section[0])) !== null) {
    const key = PALDB_WORK_HREF[m[1]];
    if (key) work[key] = Number(m[2]);
  }
  return work;
}

function parseFarmDropsFromHtml(html) {
  const section = html.match(/伙伴技能[\s\S]*?工作适应性/);
  if (!section) return [];

  const text = section[0];
  if (!/MonsterFarm|家畜牧场|href="Ranch"/.test(text)) return [];

  const drops = [];
  const seen = new Set();
  const itemRe = /Status_Keyword"><a class="itemname"[^>]*>([^<]+)<\/a><\/span>/g;
  let m;
  while ((m = itemRe.exec(text)) !== null) {
    const name = m[1].trim();
    if (name && !seen.has(name)) {
      seen.add(name);
      drops.push(name);
    }
  }
  return drops;
}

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

async function fetchPalMeta(href) {
  const url = `https://paldb.cc/cn/${href}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const html = await res.text();
  return {
    workSuitability: parseWorkFromHtml(html),
    farmDrops: parseFarmDropsFromHtml(html),
    ...parseButcherDropsFromHtml(html),
    elements: parseElementsFromHtml(html),
  };
}

async function mapConcurrent(items, fn, concurrency = 4) {
  const results = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const i = cursor++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

async function main() {
  const forceAll = process.argv.includes('--all');
  const breeding = JSON.parse(readFileSync(BREEDING, 'utf8'));

  let cached = {};
  if (existsSync(OUT)) {
    cached = JSON.parse(readFileSync(OUT, 'utf8'));
  }

  const targets = breeding.pals.filter((pal) => {
    if (forceAll) return true;
    const entry = normalizeEntry(cached[pal.devName]);
    if (!entry) return true;
    return Object.values(entry.workSuitability).every((v) => v === 0) && entry.farmDrops.length === 0;
  });

  console.log(`Fetching ${targets.length}/${breeding.pals.length} pals from paldb.cc (1.0)...`);

  await mapConcurrent(
    targets,
    async (pal) => {
      const href = pal.nameEn.replace(/\s+/g, '_');
      try {
        const meta = await fetchPalMeta(href);
        cached[pal.devName] = meta;
        const farmHint = meta.farmDrops.length ? ` · 牧场:${meta.farmDrops.join('、')}` : '';
        console.log(`  ✓ ${pal.nameZh}${farmHint}`);
      } catch (err) {
        console.warn(`  ✗ ${pal.nameZh}: ${err.message}`);
      }
      await new Promise((r) => setTimeout(r, 60));
    },
    4,
  );

  writeFileSync(OUT, JSON.stringify(cached, null, 2), 'utf8');
  console.log(`Saved ${Object.keys(cached).length} entries to ${OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
