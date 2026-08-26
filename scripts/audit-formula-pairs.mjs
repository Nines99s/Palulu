/**
 * 审计 formulaEligible 与公式反查组合数量
 * 运行: node scripts/audit-formula-pairs.mjs
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadWikiBreedingRanks, isValidBreedingPower } from './lib/breeding-ranks.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_PATH = join(__dirname, '..', 'src', 'data', 'breeding-data.json');

function calcChildRank(a, b) {
  return Math.floor((a + b + 1) / 2);
}

function findChildByRank(targetRank, formulaPals, exactOnly = false) {
  let best = null;
  let bestDistance = Infinity;
  for (const pal of formulaPals) {
    if (pal.combiRank === null || !pal.formulaEligible) continue;
    const distance = Math.abs(pal.combiRank - targetRank);
    if (exactOnly && distance !== 0) continue;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = pal;
    } else if (distance === bestDistance && best && pal.sortOrder < best.sortOrder) {
      best = pal;
    }
  }
  return best;
}

function countPairs(data, targetDev, exactOnly = false) {
  const formulaPals = data.pals.filter(
    (p) => p.formulaEligible && isValidBreedingPower(p.combiRank),
  );
  const breedable = data.pals.filter(
    (p) => p.canBeChild && isValidBreedingPower(p.combiRank),
  );
  let n = 0;
  for (let i = 0; i < breedable.length; i++) {
    for (let j = i + 1; j < breedable.length; j++) {
      const rank = calcChildRank(breedable[i].combiRank, breedable[j].combiRank);
      const child = findChildByRank(rank, formulaPals, exactOnly);
      if (child?.devName === targetDev) n++;
    }
  }
  return n;
}

const data = JSON.parse(readFileSync(DATA_PATH, 'utf8'));
const { byNameEn: wikiByNameEn } = loadWikiBreedingRanks();
const uniqueChildDevs = new Set(
  data.uniqueBreeds.filter((u) => u.type === 'unique').map((u) => u.child),
);

const rows = [];
for (const pal of data.pals) {
  if (!pal.formulaEligible) continue;
  const inWiki = wikiByNameEn.has(pal.nameEn.toLowerCase());
  rows.push({
    nameZh: pal.nameZh,
    devName: pal.devName,
    combiRank: pal.combiRank,
    inWiki,
    uniqueChild: uniqueChildDevs.has(pal.devName),
    pairs: countPairs(data, pal.devName, false),
    exactPairs: countPairs(data, pal.devName, true),
  });
}

rows.sort((a, b) => b.pairs - a.pairs);
console.log('Top formula pair counts:');
for (const r of rows.slice(0, 15)) {
  console.log(
    `${r.pairs} (${r.exactPairs} exact) ${r.nameZh} wiki=${r.inWiki} uniq=${r.uniqueChild}`,
  );
}

const suspects = rows.filter((r) => !r.inWiki && r.pairs >= 50);
console.log(`\nNot in wiki, >=50 pairs: ${suspects.length}`);
for (const r of suspects) {
  console.log(`  ${r.pairs} ${r.nameZh} uniqChild=${r.uniqueChild}`);
}
