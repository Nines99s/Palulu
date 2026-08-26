/**
 * 配种基础数据层
 *
 * combiRank → blaynem/paldex pals.json（游戏 CombiRank，用于公式计算）
 * 特殊配种 → paldb.cc 1.0 Breed Unique 表（generate-data 中解析，非本模块合并）
 *
 * 注意：paldex DT_PalCombiUnique 仍含 1.0 已移除组合（如叶胖达+花丽娜→百合女王），不可用于 1.0。
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BREEDING_POWER_MIN,
  BREEDING_POWER_MAX,
  isValidBreedingPower,
  loadFormulaIneligibleVariants,
} from './breeding-ranks.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SOURCES_DIR = join(__dirname, '..', 'sources');

export const PALDEX_URLS = {
  palsEn: 'https://raw.githubusercontent.com/blaynem/paldex/main/data-provider/baked-data/en/pals.json',
  palsZh: 'https://raw.githubusercontent.com/blaynem/paldex/main/data-provider/baked-data/zh-Hans/pals.json',
  uniqueBreedsEn:
    'https://raw.githubusercontent.com/blaynem/paldex/main/data-provider/baked-data/en/unique_breeds.json',
  combiUniqueDt:
    'https://raw.githubusercontent.com/blaynem/paldex/main/data-provider/palworld-assets/DataTable/Character/DT_PalCombiUnique.json',
};

const CACHE_FILES = {
  palsEn: 'paldex-pals-en.json',
  palsZh: 'paldex-pals-zh.json',
  uniqueBreedsEn: 'paldex-unique-breeds-en.json',
  combiUniqueDt: 'paldex-combi-unique.json',
};

function cachePath(name) {
  return join(SOURCES_DIR, CACHE_FILES[name]);
}

export async function loadJsonWithCache(key, fetchJson) {
  const url = PALDEX_URLS[key];
  const local = cachePath(key);
  try {
    const data = await fetchJson(url);
    mkdirSync(SOURCES_DIR, { recursive: true });
    writeFileSync(local, JSON.stringify(data), 'utf8');
    return data;
  } catch (err) {
    if (!existsSync(local)) throw new Error(`Failed to fetch ${url} and no cache at ${local}: ${err.message}`);
    try {
      return JSON.parse(readFileSync(local, 'utf8'));
    } catch (parseErr) {
      throw new Error(`Cached ${CACHE_FILES[key]} is corrupt (${parseErr.message}); delete it and retry.`);
    }
  }
}

/** 当 pals.json 不可用时，从 DT_PalMonsterParameter + 现有 breeding-data 构建 combi_rank 映射 */
export function loadCombiRankFromMonsterParameter(monsterParamPath, existingPals = []) {
  if (!existsSync(monsterParamPath)) return new Map();
  const raw = JSON.parse(readFileSync(monsterParamPath, 'utf8'));
  const rows = raw?.[0]?.Rows ?? {};
  const byDev = new Map(existingPals.map((p) => [p.devName, p]));
  const ranks = new Map();
  for (const [devName, row] of Object.entries(rows)) {
    if (!row.IsPal) continue;
    const rank = row.CombiRank;
    if (rank <= 0 || rank >= 9999) continue;
    ranks.set(devName, rank);
    if (!byDev.has(devName)) {
      byDev.set(devName, {
        pal_dev_name: devName,
        pal_name: devName,
        combi_rank: rank,
        is_pal: true,
        is_available_ingame: true,
        pal_index: row.ZukanIndexSuffix ? `${row.ZukanIndex}${row.ZukanIndexSuffix}` : String(row.ZukanIndex ?? '?'),
        elements: [],
      });
    }
  }
  return { ranks, supplementalRaw: [...byDev.values()] };
}

function stripTribeId(value) {
  if (!value) return null;
  return value.replace(/^EPalTribeID::/, '');
}

/** 解析 DT_PalCombiUnique.json（解包原始格式） */
export function parseCombiUniqueDt(raw) {
  const rows = raw?.[0]?.Rows ?? {};
  const combos = [];
  for (const row of Object.values(rows)) {
    const parentA = stripTribeId(row.ParentTribeA);
    const parentB = stripTribeId(row.ParentTribeB);
    const child = row.ChildCharacterID;
    if (!parentA || !parentB || !child) continue;
    combos.push({
      type: parentA === parentB ? 'same_species' : 'unique',
      parentA,
      parentB,
      child,
    });
  }
  return combos;
}

/** 解析 paldex baked unique_breeds.json */
export function parsePaldexUniqueBreeds(raw) {
  const combos = [];
  for (const row of raw) {
    const parentA = row.parent1_dev_name;
    const parentB = row.parent2_dev_name;
    const child = row.child_dev_name;
    if (!parentA || !parentB || !child) continue;
    // 跳过 localization 占位
    if (parentA.includes('Text') || child.includes('Text')) continue;
    if (row.parent1_name === 'en_text' || row.child_name === 'en_text') continue;
    combos.push({
      type: parentA === parentB ? 'same_species' : 'unique',
      parentA,
      parentB,
      child,
    });
  }
  return combos;
}

export function loadPaldexUniqueBreeds(rawUniqueBreeds, rawCombiDt) {
  const fromBaked = parsePaldexUniqueBreeds(rawUniqueBreeds ?? []);
  if (fromBaked.length > 0) return fromBaked;
  return parseCombiUniqueDt(rawCombiDt ?? []);
}

function comboKey(entry) {
  return `${entry.type}|${[entry.parentA, entry.parentB].sort().join('+')}|${entry.child}`;
}

/** 合并 paldex 解包特殊配种 + paldb 1.0 补充；paldex 优先 */
export function mergeUniqueBreeds(paldexCombos, supplementCombos = []) {
  const merged = [];
  const seen = new Set();

  function add(entry) {
    const key = comboKey(entry);
    if (seen.has(key)) return;
    seen.add(key);
    merged.push(entry);
  }

  for (const combo of paldexCombos) add(combo);
  for (const combo of supplementCombos) add(combo);

  return merged;
}

/**
 * 为不可公式配种的变体帕鲁补全同种自交条目。
 * paldb Breed Unique 表仅收录部分 Boss/特殊帕鲁，1.0 变体（如 Horus_Water）需自动推导。
 */
export function buildSameSpeciesSupplements(pals) {
  const supplements = [];
  for (const pal of pals) {
    if (!pal.canBeChild) continue;
    if (!isValidBreedingPower(pal.combiRank)) continue;
    if (pal.formulaEligible !== false) continue;
    supplements.push({
      type: 'same_species',
      parentA: pal.devName,
      parentB: pal.devName,
      child: pal.devName,
    });
  }
  return supplements;
}

export function isBossPal(devName) {
  return /^BOSS_/i.test(devName);
}

/** 从 paldex pals.json 规范化配种用帕鲁基础数据 */
export function normalizePaldexPal(raw, nameZh) {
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
    paldexCombiRank: rank,
    biologicalGrade: raw.biological_grade ?? 0,
    rarity: raw.rarity ?? 0,
    isTowerBoss: raw.is_tower_boss ?? false,
  };
}

/**
 * 是否可通过标准配种力公式成为子代。
 *
 * 规则（paldb 1.0 Breed Combi 表 Yes 列 + Wiki 回退）：
 * - combiRank 不在 [10, 3500] → 否
 * - 1.0 亚种变体（formula-ineligible-variants.json）→ 否
 * - Wiki / paldb Yes 列 → 权威来源
 *
 * 注意：存在特殊配种子代仍可公式产出（如沁莲龙 rank 230 标 Yes）。
 * 特殊配种仅在对应父母组合时覆盖公式，不应因此禁用公式反查。
 * uniqueBreeds 参数保留以兼容 generate-data 调用签名。
 */
export function deriveFormulaEligible(pal, _uniqueBreeds, paldbEligible, wikiEligible) {
  if (!isValidBreedingPower(pal.combiRank)) return false;

  if (loadFormulaIneligibleVariants().has(pal.devName)) return false;

  if (wikiEligible != null) return wikiEligible;
  if (paldbEligible != null) return paldbEligible;

  return true;
}

export function resolveCombiRank(paldexCombiRank, wikiRank) {
  if (isValidBreedingPower(paldexCombiRank)) return paldexCombiRank;
  if (isValidBreedingPower(wikiRank)) return wikiRank;
  return null;
}

export function canBeBreedingParent(combiRank) {
  return isValidBreedingPower(combiRank);
}

export { BREEDING_POWER_MIN, BREEDING_POWER_MAX, isValidBreedingPower };
