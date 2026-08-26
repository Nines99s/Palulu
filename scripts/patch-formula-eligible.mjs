/**
 * 从 paldb Breed Combi 表解析「是否可作为公式子代」(Yes 列)，写入 breeding-data.json
 * 注意：paldb 的 CombiRank 列不是公式配种力；配种力请用 patch-breeding-ranks.mjs 或 generate-data.mjs
 * 运行: node scripts/patch-formula-eligible.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_PATH = join(__dirname, '..', 'src', 'data', 'breeding-data.json');

async function fetchCombiRows() {
  const urls = ['https://paldb.cc/Breeding_Farm', 'https://paldb.cc/cn/Breeding_Farm'];
  for (const url of urls) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) continue;
      const html = await res.text();
      const section = html.match(/id="BreedCombi"[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/);
      if (!section) continue;

      const rows = [];
      const trRe = /<tr>([\s\S]*?)<\/tr>/g;
      let m;
      while ((m = trRe.exec(section[1])) !== null) {
        const cells = [...m[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((c) =>
          c[1].replace(/<[^>]+>/g, '').trim(),
        );
        if (cells.length < 3) continue;
        const rank = Number(cells[1]);
        if (!Number.isFinite(rank)) continue;
        rows.push({
          nameEn: cells[0],
          combiRank: rank,
          formulaEligible: cells[2] === 'Yes',
        });
      }
      if (rows.length > 0) return rows;
    } catch {
      /* try next url */
    }
  }
  throw new Error('Could not fetch paldb Breed Combi table');
}

function patchFromLocalMarkdown(data) {
  const mdPath = join(__dirname, 'sources', 'breeding-combi-paldb.md');
  try {
    const md = readFileSync(mdPath, 'utf8');
    const byRank = new Map();
    for (const line of md.split('\n')) {
      const m = line.match(/^\| ([^|]+) \| (\d+) \| (Yes|) \|/);
      if (!m) continue;
      byRank.set(Number(m[2]), m[3] === 'Yes');
    }
    if (byRank.size === 0) return false;

    let patched = 0;
    for (const pal of data.pals) {
      if (pal.combiRank == null) {
        pal.formulaEligible = false;
        continue;
      }
      const eligible = byRank.get(pal.combiRank);
      if (eligible === undefined) continue;
      pal.formulaEligible = eligible;
      patched++;
    }
    console.log(`Patched ${patched} pals from local markdown (${byRank.size} combi rows)`);
    return patched > 0;
  } catch {
    return false;
  }
}

async function main() {
  const data = JSON.parse(readFileSync(DATA_PATH, 'utf8'));
  let combiRows;

  try {
    combiRows = await fetchCombiRows();
    console.log(`Fetched ${combiRows.length} combi rows from paldb`);
  } catch (err) {
    console.warn(String(err.message), '- falling back to local markdown');
    if (!patchFromLocalMarkdown(data)) throw err;
    writeFileSync(DATA_PATH, JSON.stringify(data, null, 2), 'utf8');
    return;
  }

  const byRank = new Map(combiRows.map((r) => [r.combiRank, r.formulaEligible]));
  let patched = 0;
  for (const pal of data.pals) {
    if (pal.combiRank == null) {
      pal.formulaEligible = false;
      continue;
    }
    const eligible = byRank.get(pal.combiRank);
    pal.formulaEligible = eligible ?? false;
    if (eligible !== undefined) patched++;
  }

  writeFileSync(DATA_PATH, JSON.stringify(data, null, 2), 'utf8');
  const yes = data.pals.filter((p) => p.formulaEligible).length;
  console.log(`Updated ${DATA_PATH}: formulaEligible=true for ${yes} pals`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
