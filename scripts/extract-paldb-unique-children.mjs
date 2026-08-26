/**
 * 从 paldb 配种页解析特殊配种（BreedUnique 表 + 页面 Unique Combo 列表）
 * 运行: node scripts/extract-paldb-unique-children.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  mergeUniqueCombos,
  parseBreedUniqueTable,
  parseUniqueComboList,
} from './lib/paldb-unique-parse.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function fetchHtml(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function main() {
  const enHtml = await fetchHtml('https://paldb.cc/Breeding_Farm');
  const cachePath = join(__dirname, 'sources', 'breeding-farm-paldb-en.html');
  writeFileSync(cachePath, enHtml, 'utf8');

  const tableCombos = parseBreedUniqueTable(enHtml);
  const listCombos = parseUniqueComboList(enHtml);
  const merged = mergeUniqueCombos(tableCombos, listCombos);

  const childNames = new Set();
  for (const c of merged) {
    if (c.type === 'unique') childNames.add(c.childNameEn.toLowerCase());
  }

  writeFileSync(
    join(__dirname, 'sources', 'paldb-unique-combos.json'),
    JSON.stringify(merged, null, 2),
    'utf8',
  );
  writeFileSync(
    join(__dirname, 'sources', 'paldb-unique-child-names.json'),
    JSON.stringify([...childNames].sort(), null, 2),
    'utf8',
  );

  console.log(`Combos: table=${tableCombos.length} list=${listCombos.length} merged=${merged.length}`);
  console.log(`Unique child names: ${childNames.size}, Sekhmet: ${childNames.has('sekhmet')}`);
  const sekh = merged.filter((c) => c.childNameEn.toLowerCase() === 'sekhmet');
  console.log('Sekhmet combos:', sekh);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
