/**
 * 用本地 paldb 缓存 + deriveFormulaEligible 重算 formulaEligible
 * 运行: node scripts/patch-formula-eligible-local.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deriveFormulaEligible } from './lib/paldex-breeding.mjs';
import { loadWikiBreedingRanks } from './lib/breeding-ranks.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_PATH = join(__dirname, '..', 'src', 'data', 'breeding-data.json');
const PALDB_EN = join(__dirname, 'sources', 'breeding-farm-paldb-en.html');

function parsePaldbCombiRows(html) {
  const section = html.match(/id="BreedCombi"[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/);
  if (!section) throw new Error('BreedCombi table not found');
  const rows = [];
  const trRe = /<tr>([\s\S]*?)<\/tr>/g;
  let m;
  while ((m = trRe.exec(section[1])) !== null) {
    const cells = [...m[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((c) =>
      c[1].replace(/<[^>]+>/g, '').trim(),
    );
    if (cells.length < 2) continue;
    const nameEn = cells[0];
    const combiRank = Number(cells[1]);
    if (!nameEn || !Number.isFinite(combiRank)) continue;
    rows.push({
      nameEn,
      combiRank,
      formulaEligible: cells[2] === 'Yes',
    });
  }
  return rows;
}

function main() {
  const html = readFileSync(PALDB_EN, 'utf8');
  const combiRows = parsePaldbCombiRows(html);
  const paldbEligibleByName = new Map(
    combiRows.map((r) => [r.nameEn.toLowerCase(), r.formulaEligible]),
  );
  const { byNameEn: wikiByNameEn } = loadWikiBreedingRanks();

  const data = JSON.parse(readFileSync(DATA_PATH, 'utf8'));
  let changed = 0;
  for (const pal of data.pals) {
    const paldbEligible = paldbEligibleByName.get(pal.nameEn.toLowerCase());
    const wikiEligible = wikiByNameEn.get(pal.nameEn.toLowerCase())?.formulaEligible;
    const next = deriveFormulaEligible(pal, data.uniqueBreeds, paldbEligible, wikiEligible);
    if (pal.formulaEligible !== next) {
      pal.formulaEligible = next;
      changed++;
    }
  }

  data.meta.formulaEligibleCount = data.pals.filter((p) => p.formulaEligible).length;
  writeFileSync(DATA_PATH, JSON.stringify(data, null, 2), 'utf8');
  console.log(`Updated formulaEligible for ${changed} pals (${data.meta.formulaEligibleCount} total eligible)`);
}

main();
