/**
 * 从 paldb.cc 抓取帕鲁属性（1.0 ElementType），写入 paldb-work-suitability.json
 * 运行: node scripts/fetch-pal-elements.mjs [--all]
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, 'sources', 'paldb-work-suitability.json');
const BREEDING = join(__dirname, '..', 'src', 'data', 'breeding-data.json');

const PALDB_ELEMENT_TYPE = {
  Normal: 'Neutral',
  Fire: 'Fire',
  Water: 'Water',
  Leaf: 'Grass',
  Electric: 'Electric',
  Electricity: 'Electric',
  Ice: 'Ice',
  Earth: 'Ground',
  Dark: 'Dark',
  Dragon: 'Dragon',
};

const INDEX_TO_ELEMENT = {
  '00': 'Neutral',
  '01': 'Fire',
  '02': 'Water',
  '03': 'Electric',
  '04': 'Grass',
  '05': 'Dark',
  '06': 'Dragon',
  '07': 'Ground',
  '08': 'Ice',
};

export function parseElementsFromHtml(html) {
  const fromStats = [];
  for (const key of ['ElementType1', 'ElementType2']) {
    const m = html.match(new RegExp(`${key}<\\/div>\\s*<div>(\\w+)<\\/div>`));
    if (m?.[1] && m[1] !== 'None' && PALDB_ELEMENT_TYPE[m[1]]) {
      fromStats.push(PALDB_ELEMENT_TYPE[m[1]]);
    }
  }
  if (fromStats.length) return [...new Set(fromStats)];

  const headerEnd = html.indexOf('Partner Skill');
  const header = headerEnd > 0 ? html.slice(0, headerEnd) : html.slice(0, 50000);
  const elements = [];
  const re = /palstatus_element_(\d+)\.webp[^>]*><span[^>]*>([^<]+)<\/span>/g;
  let m;
  while ((m = re.exec(header)) !== null) {
    const el = INDEX_TO_ELEMENT[m[1]];
    if (el && !elements.includes(el)) elements.push(el);
  }
  return elements;
}

async function fetchPalElements(href) {
  const url = `https://paldb.cc/cn/${href}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const html = await res.text();
  return parseElementsFromHtml(html);
}

async function fetchPalElementsForPal(pal) {
  const hrefs = [
    pal.nameEn.replace(/\s+/g, '_'),
    pal.devName,
  ].filter((v, i, a) => v && a.indexOf(v) === i);

  let lastErr;
  for (const href of hrefs) {
    try {
      return await fetchPalElements(href);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error('No element data');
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
    const cachedEls = cached[pal.devName]?.elements;
    const jsonEls = pal.elements ?? [];
    return !jsonEls.length && !(cachedEls?.length);
  });

  console.log(`Fetching elements for ${targets.length}/${breeding.pals.length} pals from paldb.cc (1.0)...`);

  await mapConcurrent(
    targets,
    async (pal) => {
      try {
        const elements = await fetchPalElementsForPal(pal);
        cached[pal.devName] = {
          ...(cached[pal.devName] ?? {}),
          elements,
        };
        const hint = elements.length ? ` · ${elements.join('+')}` : ' · 无属性';
        console.log(`  ✓ ${pal.nameZh}${hint}`);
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

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}