/**
 * 从 paldb.cc 抓取帕鲁肢解/击杀掉落物（1.0 Possible Drops），写入 paldb-work-suitability.json
 * 运行: node scripts/fetch-butcher-drops.mjs [--all]
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, 'sources', 'paldb-work-suitability.json');
const BREEDING = join(__dirname, '..', 'src', 'data', 'breeding-data.json');

function parseDropQuantity(qtyRaw) {
  const normalized = qtyRaw.replace(/&ndash;/g, '-').trim();
  if (normalized.includes('-')) {
    const [a, b] = normalized.split('-').map(Number);
    return { minDrop: a, maxDrop: b };
  }
  const qty = Number(normalized);
  return { minDrop: qty, maxDrop: qty };
}

export function parseButcherDropsFromHtml(html) {
  const section = html.match(/Possible Drops[\s\S]*?<\/table>/);
  if (!section) return { normalButcherDrops: [], bossButcherDrops: [] };

  const normalButcherDrops = [];
  const bossButcherDrops = [];
  const rowRe = /<tr>([\s\S]*?)<\/tr>/g;
  let m;

  while ((m = rowRe.exec(section[0])) !== null) {
    const row = m[1];
    if (!row.includes('itemname')) continue;

    const itemMatch = row.match(
      /<a class="itemname"[^>]*>(?:<img[^>]*\/?>)*([^<]+)<\/a>\s*<small class="itemQuantity">([^<]+)<\/small>/,
    );
    if (!itemMatch) continue;

    const probMatch = row.match(/<td>(?:\s*Lv\.(\d+)\s+)?\s*(\d+)%/);
    if (!probMatch) continue;

    const itemName = itemMatch[1].trim();
    const { minDrop, maxDrop } = parseDropQuantity(itemMatch[2]);
    const dropRate = Number(probMatch[2]);
    const minLevel = probMatch[1] ? Number(probMatch[1]) : undefined;

    if (minLevel) {
      bossButcherDrops.push({ itemName, dropRate, minDrop, maxDrop, minLevel });
    } else {
      normalButcherDrops.push({ itemName, dropRate, minDrop, maxDrop });
    }
  }

  return { normalButcherDrops, bossButcherDrops };
}

/** 兼容旧版仅含 butcherDrops 的缓存条目 */
export function normalizeButcherDropFields(raw = {}) {
  const normalButcherDrops = raw.normalButcherDrops?.length
    ? raw.normalButcherDrops
    : raw.butcherDrops ?? [];
  const bossButcherDrops = raw.bossButcherDrops ?? [];
  return { normalButcherDrops, bossButcherDrops };
}

async function fetchButcherDrops(href) {
  const url = `https://paldb.cc/cn/${href}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const html = await res.text();
  return parseButcherDropsFromHtml(html);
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
    const entry = cached[pal.devName];
    return entry?.bossButcherDrops === undefined;
  });

  console.log(`Fetching butcher drops for ${targets.length}/${breeding.pals.length} pals from paldb.cc (1.0)...`);

  await mapConcurrent(
    targets,
    async (pal) => {
      const href = pal.nameEn.replace(/\s+/g, '_');
      try {
        const { normalButcherDrops, bossButcherDrops } = await fetchButcherDrops(href);
        cached[pal.devName] = {
          ...(cached[pal.devName] ?? {}),
          normalButcherDrops,
          bossButcherDrops,
        };
        delete cached[pal.devName].butcherDrops;
        const hint = [
          normalButcherDrops.length ? `普通×${normalButcherDrops.length}` : null,
          bossButcherDrops.length ? `头目×${bossButcherDrops.length}` : null,
        ]
          .filter(Boolean)
          .join(' · ');
        console.log(`  ✓ ${pal.nameZh}${hint ? ` · ${hint}` : ' · 无掉落'}`);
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

const isMain =
  process.argv[1] &&
  fileURLToPath(import.meta.url) === resolve(process.argv[1]);

if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
