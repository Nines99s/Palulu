/**
 * 修正 breeding-data.json 中的配种力（combiRank）与 formulaEligible。
 * paldb Breed Combi 表的 CombiRank 列并非公式配种力，需改用 paldex / Wiki 数据。
 * 运行: node scripts/patch-breeding-ranks.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  loadWikiBreedingRanks,
  resolveBreedingPower,
  resolveFormulaEligible,
  resolveSortOrder,
} from './lib/breeding-ranks.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_PATH = join(__dirname, '..', 'src', 'data', 'breeding-data.json');
const PALDB_HTML_PATH = join(__dirname, 'sources', 'breeding-farm-paldb-en.html');

async function fetchPaldexRanks() {
  const url =
    'https://raw.githubusercontent.com/blaynem/paldex/main/data-provider/baked-data/en/pals.json';
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const pals = await res.json();
    const byDev = new Map();
    for (const p of pals) {
      if (!p.pal_dev_name || !p.combi_rank) continue;
      byDev.set(p.pal_dev_name, p.combi_rank);
    }
    return byDev;
  } catch (err) {
    console.warn(`Could not fetch paldex (${err.message}); using Wiki ranks only.`);
    return new Map();
  }
}

function loadPaldbEligibleByName() {
  let html;
  try {
    html = readFileSync(PALDB_HTML_PATH, 'utf8');
  } catch {
    return new Map();
  }

  const section = html.match(/id="BreedCombi"[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/);
  if (!section) return new Map();

  const byName = new Map();
  const trRe = /<tr>([\s\S]*?)<\/tr>/g;
  let m;
  while ((m = trRe.exec(section[1])) !== null) {
    const cells = [...m[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((c) =>
      c[1].replace(/<[^>]+>/g, '').trim(),
    );
    if (cells.length < 3) continue;
    const nameEn = cells[0];
    if (!nameEn) continue;
    byName.set(nameEn.toLowerCase(), cells[2] === 'Yes');
  }
  return byName;
}

async function main() {
  const data = JSON.parse(readFileSync(DATA_PATH, 'utf8'));
  const { byNameEn: wikiByNameEn } = loadWikiBreedingRanks();
  const paldexByDev = await fetchPaldexRanks();
  const paldbEligibleByName = loadPaldbEligibleByName();

  let updatedRank = 0;
  let updatedEligible = 0;
  let updatedSort = 0;

  for (const pal of data.pals) {
    const paldexCombiRank = paldexByDev.get(pal.devName) ?? null;
    const rank = resolveBreedingPower(
      { nameEn: pal.nameEn, paldexCombiRank },
      wikiByNameEn,
    );
    if (rank != null && rank !== pal.combiRank) {
      pal.combiRank = rank;
      updatedRank++;
    }

    const paldbEligible = paldbEligibleByName.get(pal.nameEn.toLowerCase()) ?? pal.formulaEligible;
    const eligible = resolveFormulaEligible(pal, wikiByNameEn, paldbEligible);
    if (eligible !== pal.formulaEligible) {
      pal.formulaEligible = eligible;
      updatedEligible++;
    }

    const sortOrder = resolveSortOrder(pal, wikiByNameEn, pal.sortOrder);
    if (sortOrder !== pal.sortOrder) {
      pal.sortOrder = sortOrder;
      updatedSort++;
    }
  }

  data.meta.formulaEligibleCount = data.pals.filter((p) => p.formulaEligible).length;
  data.meta.patchedBreedingRanksAt = new Date().toISOString();
  data.meta.breedingRankSources = [
    'blaynem/paldex (combi_rank)',
    'palworld.wiki.gg Breeding table',
    'paldb.cc Breed Combi (formulaEligible Yes/No)',
  ];

  writeFileSync(DATA_PATH, JSON.stringify(data, null, 2), 'utf8');
  console.log(`Patched ${DATA_PATH}`);
  console.log(`  combiRank updated: ${updatedRank}`);
  console.log(`  formulaEligible updated: ${updatedEligible}`);
  console.log(`  sortOrder updated: ${updatedSort}`);
  console.log(`  formulaEligible=true: ${data.meta.formulaEligibleCount}`);

  const sekh = data.pals.find((p) => p.devName === 'Sekhmet');
  const dan = data.pals.find((p) => p.devName === 'WingGolem_Fire');
  console.log(`  Sekhmet formulaEligible: ${sekh?.formulaEligible}`);
  console.log(`  丹烽 formulaEligible: ${dan?.formulaEligible}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
