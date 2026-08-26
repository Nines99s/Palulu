/**
 * 配种数据生成 — Palworld 1.0 正式版。
 * CombiRank / 特殊配种 / 图鉴编号 → paldb.cc 1.0（权威）
 * blaynem/paldex GitHub 仍为 EA 2024 数据（仅到 #111），仅作 combi_rank 回退。
 * 运行: node scripts/generate-data.mjs
 */
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mirrorPalIcons } from './lib/mirror-icons.mjs';
import {
  filterDeprecatedUniqueBreeds,
  isDeprecatedUniqueBreed,
} from './lib/deprecated-unique-breeds-1_0.mjs';
import {
  loadWikiBreedingRanks,
  resolveBreedingPower,
  resolveSortOrder,
} from './lib/breeding-ranks.mjs';
import {
  mergeUniqueCombos,
  parseBreedUniqueTable,
  parseUniqueComboList,
} from './lib/paldb-unique-parse.mjs';
import {
  loadJsonWithCache,
  deriveFormulaEligible,
  loadCombiRankFromMonsterParameter,
  mergeUniqueBreeds,
  buildSameSpeciesSupplements,
} from './lib/paldex-breeding.mjs';
import { normalizeButcherDropFields } from './fetch-butcher-drops.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(__dirname, '..', 'src', 'data');

const SOURCES = {
  breedingFarm: 'https://paldb.cc/Breeding_Farm',
  breedingFarmCn: 'https://paldb.cc/cn/Breeding_Farm',
  caimoguBreed: 'https://palworld.caimogu.cc/',
};

const PALDB_HTML_CACHE = {
  en: join(__dirname, 'sources', 'breeding-farm-paldb-en.html'),
  cn: join(__dirname, 'sources', 'breeding-farm-paldb.html'),
};

const ICON_BASE = 'https://cdn.paldb.cc/image/Pal/Texture/UI/Main_Menu';

const EMPTY_WORK_SUITABILITY = {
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

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  return res.text();
}

async function loadBreedingFarmHtml(lang = 'en') {
  const url = lang === 'cn' ? SOURCES.breedingFarmCn : SOURCES.breedingFarm;
  const cache = PALDB_HTML_CACHE[lang === 'cn' ? 'cn' : 'en'];
  try {
    return await fetchText(url);
  } catch (err) {
    if (!existsSync(cache)) throw err;
    console.warn(`  Using cached paldb HTML (${lang}): ${err.message}`);
    return readFileSync(cache, 'utf8');
  }
}

function loadPaldbEligibleByName(html) {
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
    byName.set(nameEn.toLowerCase(), cells[2] === 'Yes' ? true : cells[2] === 'No' ? false : undefined);
  }
  return byName;
}

function extractDevFromIcon(iconUrl) {
  if (!iconUrl) return null;
  return iconUrl.match(/\/T_(.+?)_icon_normal\.webp$/)?.[1] ?? null;
}

function parseCombiTable(html, lang = 'en') {
  const section = html.match(/id="BreedCombi"[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/);
  if (!section) throw new Error(`Could not parse Breed Combi table from paldb.cc (${lang})`);

  const rows = [];
  const trRe = /<tr>([\s\S]*?)<\/tr>/g;
  let m;
  while ((m = trRe.exec(section[1])) !== null) {
    const row = m[1];
    const hrefMatch = row.match(/href="([^"]+)"/);
    const cells = [...m[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((c) =>
      c[1].replace(/<[^>]+>/g, '').trim(),
    );
    if (cells.length < 2) continue;
    const name = cells[0];
    const combiRank = Number(cells[1]);
    if (!name || !Number.isFinite(combiRank)) continue;
    const iconMatch = m[1].match(/src="(https:\/\/cdn\.paldb\.cc\/image\/Pal\/Texture\/PalIcon\/Normal\/[^"]+)"/);
    rows.push({
      href: hrefMatch?.[1] ?? null,
      name: name.trim(),
      combiRank,
      formulaEligible: cells[2] === 'Yes',
      iconUrl: iconMatch?.[1] ?? null,
      devName: extractDevFromIcon(iconMatch?.[1] ?? null),
    });
  }
  return rows;
}

function mergeCombiRows(enRows, cnRows) {
  const merged = [];
  for (let i = 0; i < enRows.length; i++) {
    const en = enRows[i];
    const cn = cnRows[i];
    const devName = en.devName ?? cn?.devName;
    merged.push({
      href: en.href,
      nameEn: en.name,
      nameZh: cn?.name ?? null,
      combiRank: en.combiRank,
      formulaEligible: en.formulaEligible,
      iconUrl: en.iconUrl ?? cn?.iconUrl,
      devName,
      tableOrder: i,
    });
  }
  return merged;
}

function resolveNameZh(devName, nameEn, zhByDev, combi) {
  return combi?.nameZh ?? zhByDev.get(devName) ?? nameEn;
}

function parsePaldbPageMeta(html) {
  const nameZh =
    html.match(/class="itemname"[^>]*>(?:<img[^>]*>)?([^<#]+)/)?.[1]?.trim()
    ?? html.match(/[\u4e00-\u9fff][^<#]*?(?=#\d)/)?.[0]?.trim()
    ?? null;

  const zukan = html.match(/ZukanIndex<\/div>\s*<div>(-?\d+)<\/div>/)?.[1];
  const suffix = html.match(/ZukanIndexSuffix<\/div>\s*<div>([A-Z])<\/div>/)?.[1];
  let index = null;
  if (zukan && zukan !== '-1') {
    index = suffix ? `${zukan}${suffix}` : zukan;
  } else {
    index = html.match(/[\u4e00-\u9fff][^<#]*#(\d+B?)/)?.[1] ?? null;
  }

  return { nameZh, index };
}

async function fetchPaldbCnMeta(href) {
  try {
    const res = await fetch(`https://paldb.cc/cn/${href}`, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return null;
    return parsePaldbPageMeta(await res.text());
  } catch {
    return null;
  }
}

async function fetchCaimoguIndexByZh() {
  const html = await fetchText(SOURCES.caimoguBreed);
  const map = new Map();
  for (const m of html.matchAll(/value="\d+"[^>]*>([^<]+)/g)) {
    const hit = m[1].match(/^(00-1|\d{1,3}B?)：(.+)$/);
    if (hit) map.set(hit[2].trim(), hit[1]);
  }
  return map;
}

function buildHrefByDev(combiRows) {
  const hrefByDev = new Map();
  for (const row of combiRows) {
    if (row.devName && row.href) hrefByDev.set(row.devName, row.href);
  }
  return hrefByDev;
}

async function mapConcurrent(items, fn, concurrency = 8) {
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

async function fetchPaldbCnName(href) {
  const meta = await fetchPaldbCnMeta(href);
  return meta?.nameZh ?? null;
}

function extractItemLinks(cellHtml) {
  const links = [];
  const re = /href="([^"]+)"[^>]*>(?:<img[^>]*\/>)?([^<]+)<\/a>/g;
  let m;
  while ((m = re.exec(cellHtml)) !== null) {
    links.push({ slug: m[1], nameEn: m[2].trim() });
  }
  return links;
}

function parseUniqueTable(html) {
  const section = html.match(/id="BreedUnique"[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/);
  if (!section) throw new Error('Could not parse Breed Unique table from paldb.cc');

  const combos = [];
  const trRe = /<tr>([\s\S]*?)<\/tr>/g;
  let m;
  while ((m = trRe.exec(section[1])) !== null) {
    const cells = [...m[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((c) => c[1]);
    if (cells.length < 2) continue;

    const parents = extractItemLinks(cells[0]);
    const children = extractItemLinks(cells[1]);
    if (parents.length < 1 || children.length < 1) continue;

    const childNameEn = children[0].nameEn;

    if (parents.length === 1 || (parents.length === 2 && parents[0].slug === parents[1].slug)) {
      combos.push({
        type: 'same_species',
        parentANameEn: parents[0].nameEn,
        parentBNameEn: parents[0].nameEn,
        childNameEn,
      });
      continue;
    }

    if (parents.length === 2) {
      combos.push({
        type: 'unique',
        parentANameEn: parents[0].nameEn,
        parentBNameEn: parents[1].nameEn,
        childNameEn,
      });
    }
  }
  return combos;
}

function parseIndexOrder(index) {
  if (!index || index === '?') return 99998;
  if (index === '00-1') return 0;
  const m = String(index).match(/^(\d+)(B)?$/i);
  if (!m) return 99998;
  return Number(m[1]) * 10 + (m[2] ? 1 : 0);
}

function iconUrl(devName) {
  return `${ICON_BASE}/T_${devName}_icon_normal.webp`;
}

function isBossPal(devName) {
  return /^BOSS_/i.test(devName);
}

function normalizePal(raw, nameZh) {
  if (!raw.is_pal || !raw.is_available_ingame) return null;
  if (isBossPal(raw.pal_dev_name)) return null;
  const rank = raw.combi_rank;
  if (rank <= 0 || rank >= 9999) return null;

  return {
    devName: raw.pal_dev_name,
    index: raw.pal_index,
    nameEn: raw.pal_name,
    nameZh: nameZh || raw.pal_name,
    elements: raw.elements ?? [],
    iconUrl: iconUrl(raw.pal_dev_name),
    indexOrder: parseIndexOrder(raw.pal_index),
    paldexCombiRank: rank,
  };
}

function buildNameMaps(pals) {
  const byEn = new Map();
  const byDev = new Map();
  for (const p of pals) {
    byEn.set(p.nameEn.toLowerCase(), p);
    byDev.set(p.devName, p);
  }
  return { byEn, byDev };
}

function resolveByName(nameEn, byEn) {
  const key = nameEn.toLowerCase();
  if (byEn.has(key)) return byEn.get(key);

  // Fuzzy: strip spaces
  for (const [k, v] of byEn) {
    if (k.replace(/\s/g, '') === key.replace(/\s/g, '')) return v;
  }
  return null;
}

async function main() {
  console.log('Fetching paldex (解包) source data...');
  const fetchJson = async (url) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(120000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  };

  let palsEnRaw;
  let palsZhRaw;
  try {
    [palsEnRaw, palsZhRaw] = await Promise.all([
      loadJsonWithCache('palsEn', fetchJson),
      loadJsonWithCache('palsZh', fetchJson),
    ]);
  } catch (err) {
    console.warn(`  pals.json unavailable (${err.message}); using monster parameter fallback`);
    const existingPath = join(OUT_DIR, 'breeding-data.json');
    const existingPals = existsSync(existingPath)
      ? JSON.parse(readFileSync(existingPath, 'utf8')).pals
      : [];
    const monsterPath = join(__dirname, 'sources', 'paldex-monster-parameter.json');
    const { supplementalRaw } = loadCombiRankFromMonsterParameter(monsterPath, existingPals);
    palsEnRaw = supplementalRaw.map((p) => {
      const prev = existingPals.find((x) => x.devName === p.pal_dev_name);
      return {
        ...p,
        pal_name: prev?.nameEn ?? p.pal_name,
        combi_rank: prev?.combiRank ?? p.combi_rank,
        elements: prev?.elements ?? [],
      };
    });
    palsZhRaw = [];
  }

  const [breedingHtml, breedingHtmlCn] = await Promise.all([
    loadBreedingFarmHtml('en'),
    loadBreedingFarmHtml('cn'),
  ]);

  const paldbEligibleByName = loadPaldbEligibleByName(breedingHtml);

  const zhByDev = new Map();
  for (const p of palsZhRaw) {
    if (p.pal_dev_name && p.pal_name && !p.pal_name.includes('Text')) {
      zhByDev.set(p.pal_dev_name, p.pal_name.trim());
    }
  }

  const workByDev = new Map();
  for (const raw of palsEnRaw) {
    if (raw.pal_dev_name && raw.work_suitability) {
      workByDev.set(raw.pal_dev_name, raw.work_suitability);
    }
  }

  const paldbWorkPath = join(__dirname, 'sources', 'paldb-work-suitability.json');
  const paldbWorkByDev = existsSync(paldbWorkPath)
    ? JSON.parse(readFileSync(paldbWorkPath, 'utf8'))
    : {};

  const combiEnRows = parseCombiTable(breedingHtml, 'en');
  const combiCnRows = parseCombiTable(breedingHtmlCn, 'cn');
  const combiRows = mergeCombiRows(combiEnRows, combiCnRows);

  // paldb.cn 配种表中文名（优先级最高，覆盖 paldex 旧译名）
  for (const row of combiRows) {
    if (row.devName && row.nameZh) {
      zhByDev.set(row.devName, row.nameZh);
    }
  }

  const basePals = [];
  const baseByDev = new Map();
  for (const raw of palsEnRaw) {
    const pal = normalizePal(raw, zhByDev.get(raw.pal_dev_name));
    if (pal) {
      basePals.push(pal);
      baseByDev.set(pal.devName, pal);
    }
  }

  const combiRowsMerged = combiRows;
  const hrefByDev = buildHrefByDev(combiRowsMerged);
  const caimoguIndexByZh = await fetchCaimoguIndexByZh();
  const { byNameEn: wikiByNameEn } = loadWikiBreedingRanks();

  const combiByDev = new Map();
  for (const row of combiRowsMerged) {
    const key = row.devName ?? row.nameEn.toLowerCase();
    if (!combiByDev.has(key)) {
      combiByDev.set(key, row);
    }
  }

  const pals = [];
  const paldbOnly = [];

  function resolvePaldbWorkEntry(devName) {
    const raw = paldbWorkByDev[devName];
    if (!raw) return null;
    const { normalButcherDrops, bossButcherDrops } = normalizeButcherDropFields(raw);
    if (raw.workSuitability) {
      return {
        workSuitability: { ...EMPTY_WORK_SUITABILITY, ...raw.workSuitability },
        farmDrops: raw.farmDrops?.length ? raw.farmDrops : undefined,
        normalButcherDrops: normalButcherDrops.length ? normalButcherDrops : undefined,
        bossButcherDrops: bossButcherDrops.length ? bossButcherDrops : undefined,
        elements: raw.elements?.length ? raw.elements : undefined,
      };
    }
    return {
      workSuitability: { ...EMPTY_WORK_SUITABILITY, ...raw },
      farmDrops: undefined,
      normalButcherDrops: undefined,
      bossButcherDrops: undefined,
      elements: undefined,
    };
  }

  function toBreedingPal(pal, extra) {
    const { paldexCombiRank: _drop, ...base } = pal;
    const paldbWork = resolvePaldbWorkEntry(pal.devName);
    const elements =
      paldbWork?.elements?.length ? paldbWork.elements : pal.elements?.length ? pal.elements : [];
    return {
      ...base,
      elements,
      workSuitability:
        paldbWork?.workSuitability ??
        workByDev.get(pal.devName) ??
        { ...EMPTY_WORK_SUITABILITY },
      ...(paldbWork?.farmDrops ? { farmDrops: paldbWork.farmDrops } : {}),
      ...(paldbWork?.normalButcherDrops ? { normalButcherDrops: paldbWork.normalButcherDrops } : {}),
      ...(paldbWork?.bossButcherDrops ? { bossButcherDrops: paldbWork.bossButcherDrops } : {}),
      ...extra,
    };
  }

  function enrichBreedingMeta(pal, combi, uniqueBreedsForEligible) {
    const nameEn = combi?.nameEn ?? pal.nameEn;
    const breedingRank = resolveBreedingPower(
      { nameEn, paldexCombiRank: pal.paldexCombiRank },
      wikiByNameEn,
      combi?.combiRank,
    );
    const combiRank = breedingRank ?? null;
    const paldbEligible = paldbEligibleByName.get(nameEn.toLowerCase());
    const wikiEligible = wikiByNameEn.get(nameEn.toLowerCase())?.formulaEligible;
    return {
      nameEn,
      nameZh: resolveNameZh(pal.devName, nameEn, zhByDev, combi),
      combiRank,
      sortOrder: combi?.tableOrder ?? pal.indexOrder ?? resolveSortOrder({ nameEn }, wikiByNameEn, null),
      formulaEligible: deriveFormulaEligible(
        { devName: pal.devName, combiRank, nameEn },
        uniqueBreedsForEligible,
        paldbEligible,
        wikiEligible,
      ),
    };
  }

  for (const pal of basePals) {
    const combi = combiByDev.get(pal.devName) ?? combiByDev.get(pal.nameEn.toLowerCase());
    if (combi) {
      const breeding = enrichBreedingMeta(pal, combi, []);
      pals.push(toBreedingPal(pal, {
        ...breeding,
        canBeChild: true,
        iconUrl: combi.iconUrl ?? pal.iconUrl,
      }));
      combiByDev.delete(pal.devName);
      if (combi.devName) combiByDev.delete(combi.devName);
      combiByDev.delete(combi.nameEn.toLowerCase());
    }
  }

  for (const [, combi] of combiByDev) {
    const nameEn = combi.nameEn;
    const devName = combi.devName ?? nameEn.replace(/[\s']/g, '');
    const existing = baseByDev.get(devName);
    const breeding = enrichBreedingMeta(
      {
        devName,
        nameEn,
        paldexCombiRank: existing?.paldexCombiRank ?? null,
        indexOrder: existing?.indexOrder ?? 99998,
      },
      combi,
      [],
    );
    pals.push(toBreedingPal(
      {
        devName,
        index: existing?.index ?? '?',
        nameEn,
        elements: existing?.elements ?? [],
        iconUrl: combi.iconUrl ?? iconUrl(devName),
        indexOrder: existing?.indexOrder ?? 99998,
        paldexCombiRank: existing?.paldexCombiRank ?? null,
      },
      {
        ...breeding,
        canBeChild: true,
      },
    ));
    paldbOnly.push(nameEn);
  }

  // Pals in paldex but not in paldb combi table — still include if they exist
  for (const pal of basePals) {
    if (isBossPal(pal.devName)) continue;
    if (!pals.find((p) => p.devName === pal.devName)) {
      const breedingRank = resolveBreedingPower(pal, wikiByNameEn);
      const breeding = enrichBreedingMeta(pal, null, []);
      pals.push(toBreedingPal(pal, {
        ...breeding,
        combiRank: breedingRank,
        formulaEligible: breeding.formulaEligible && breedingRank != null,
        canBeChild: canBeBreedingParent(breedingRank),
      }));
    }
  }

  const filteredPals = pals.filter((p) => !isBossPal(p.devName));
  pals.length = 0;
  pals.push(...filteredPals);

  // 对仍缺中文名的帕鲁，从 paldb.cn 个体页补全
  const missingZh = pals.filter((p) => p.nameZh === p.nameEn || /^[A-Za-z0-9\s.'-]+$/.test(p.nameZh));
  if (missingZh.length) {
    console.log(`  Fetching ${missingZh.length} Chinese names from paldb.cn...`);
    for (const pal of missingZh) {
      const href = hrefByDev.get(pal.devName) ?? pal.nameEn.replace(/\s+/g, '_');
      const nameZh = await fetchPaldbCnName(href);
      if (nameZh && nameZh !== pal.nameEn) {
        pal.nameZh = nameZh;
        zhByDev.set(pal.devName, nameZh);
      }
      await new Promise((r) => setTimeout(r, 60));
    }
  }

  const stillMissingZh = pals.filter((p) => p.nameZh === p.nameEn || /^[A-Za-z0-9\s.'-]+$/.test(p.nameZh));

  // 1.0 图鉴编号以 paldb.cn ZukanIndex 为准（paldex GitHub 仍为 EA 旧编号如 108→198）
  console.log(`  Refreshing ${pals.length} pal indices from paldb.cn (1.0)...`);
  await mapConcurrent(pals, async (pal) => {
    const href = hrefByDev.get(pal.devName) ?? pal.nameEn.replace(/\s+/g, '_');
    const meta = await fetchPaldbCnMeta(href);
    let index = meta?.index ?? caimoguIndexByZh.get(pal.nameZh) ?? null;
    if (!index) {
      index = caimoguIndexByZh.get(pal.nameZh.replace(/\s+/g, '')) ?? null;
    }
    if (index) {
      pal.index = index;
      pal.indexOrder = parseIndexOrder(index);
    }
  }, 8);

  const stillMissingIndex = pals.filter((p) => p.index === '?');
  pals.sort((a, b) => a.indexOrder - b.indexOrder);

  const { byEn } = buildNameMaps(pals);

  // 1.0 特殊配种：仅以 paldb.cc Breed Unique 1.0 表为准（paldex DT 含已移除旧组合）
  const uniqueFromPaldb = mergeUniqueCombos(
    parseBreedUniqueTable(breedingHtml),
    parseUniqueComboList(breedingHtml),
  );
  const uniqueBreeds = [];
  for (const combo of uniqueFromPaldb) {
    const parentA = resolveByName(combo.parentANameEn, byEn);
    const parentB = resolveByName(combo.parentBNameEn, byEn);
    const child = resolveByName(combo.childNameEn, byEn);
    if (!parentA || !parentB || !child) {
      console.warn(`  Unmatched paldb unique combo: ${combo.parentANameEn} + ${combo.parentBNameEn} -> ${combo.childNameEn}`);
      continue;
    }
    uniqueBreeds.push({
      type: combo.type,
      parentA: parentA.devName,
      parentB: parentB.devName,
      child: child.devName,
    });
  }

  const validDevNames = new Set(pals.map((p) => p.devName));
  const prunedUniqueBreeds = filterDeprecatedUniqueBreeds(
    uniqueBreeds.filter(
      (entry) =>
        validDevNames.has(entry.parentA) &&
        validDevNames.has(entry.parentB) &&
        validDevNames.has(entry.child) &&
        !isDeprecatedUniqueBreed(entry),
    ),
  );
  console.log(`  Unique combos (paldb 1.0): ${prunedUniqueBreeds.length}`);

  // 用完整 special combo 列表重新计算 formulaEligible
  for (const pal of pals) {
    const paldbEligible = paldbEligibleByName.get(pal.nameEn.toLowerCase());
    const wikiEligible = wikiByNameEn.get(pal.nameEn.toLowerCase())?.formulaEligible;
    pal.formulaEligible = deriveFormulaEligible(pal, prunedUniqueBreeds, paldbEligible, wikiEligible);
  }

  const sameSpeciesSupplements = buildSameSpeciesSupplements(pals);
  const mergedUniqueBreeds = mergeUniqueBreeds(prunedUniqueBreeds, sameSpeciesSupplements);
  console.log(
    `  Same-species supplements (formula-ineligible variants): ${sameSpeciesSupplements.length}, total uniqueBreeds: ${mergedUniqueBreeds.length}`,
  );

  const data = {
    meta: {
      version: '1.0',
      generatedAt: new Date().toISOString(),
      sources: [
        'paldb.cc/Breeding_Farm (1.0 CombiRank, unique combos, metadata)',
        'paldb.cc/cn/Breeding_Farm (1.0 ZukanIndex, 中文名)',
        'blaynem/paldex (combi_rank fallback; GitHub 仍为 EA 2024 数据)',
        'blaynem/paldex (work_suitability)',
        'paldb.cc (work_suitability fallback)',
        'palworld.wiki.gg (formulaEligible fallback)',
        'palworld.caimogu.cc',
      ],
      formula: 'Math.floor((parentA.combiRank + parentB.combiRank + 1) / 2)',
      palCount: pals.length,
      breedableCount: pals.filter((p) => p.canBeChild).length,
      formulaEligibleCount: pals.filter((p) => p.formulaEligible).length,
      uniqueBreedCount: mergedUniqueBreeds.length,
      paldbOnlyNames: paldbOnly,
      missingZhNames: stillMissingZh.map((p) => ({ devName: p.devName, nameEn: p.nameEn })),
      missingIndexNames: stillMissingIndex.map((p) => ({ devName: p.devName, nameEn: p.nameEn, nameZh: p.nameZh })),
    },
    pals,
    uniqueBreeds: mergedUniqueBreeds,
  };

  console.log('Mirroring pal icons to public/icons/...');
  await mirrorPalIcons(pals);

  mkdirSync(OUT_DIR, { recursive: true });
  const outPath = join(OUT_DIR, 'breeding-data.json');
  writeFileSync(outPath, JSON.stringify(data, null, 2), 'utf-8');
  console.log(`Generated ${outPath}`);
  console.log(`  Pals: ${pals.length}, Breedable: ${data.meta.breedableCount}, Unique combos: ${mergedUniqueBreeds.length}`);
  if (paldbOnly.length) {
    console.log(`  Paldb-only pals (${paldbOnly.length}):`, paldbOnly.slice(0, 5).join(', '), '...');
  }
  if (stillMissingZh.length) {
    console.log(`  Still missing Chinese names (${stillMissingZh.length}):`, stillMissingZh.slice(0, 8).map((p) => p.nameEn).join(', '), stillMissingZh.length > 8 ? '...' : '');
  } else {
    console.log('  All pal names have Chinese translations.');
  }
  if (stillMissingIndex.length) {
    console.log(`  Still missing indices (${stillMissingIndex.length}):`, stillMissingIndex.slice(0, 8).map((p) => p.nameEn).join(', '), stillMissingIndex.length > 8 ? '...' : '');
  } else {
    console.log('  All pal indices are filled.');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
