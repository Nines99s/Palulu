import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const WIKI_RANKS_PATH = join(__dirname, '..', 'sources', 'breeding-ranks-wiki.json');
const VARIANTS_PATH = join(__dirname, '..', 'sources', 'formula-ineligible-variants.json');

/** 配种公式使用的 breeding power 有效区间（Palworld 1.0：常见帕鲁 ~3100，传说 ~10） */
export const BREEDING_POWER_MIN = 10;
export const BREEDING_POWER_MAX = 3500;

let wikiRanksCache = null;
let variantDevsCache = null;

export function loadWikiBreedingRanks() {
  if (wikiRanksCache) return wikiRanksCache;
  const raw = JSON.parse(readFileSync(WIKI_RANKS_PATH, 'utf8'));
  const byNameEn = new Map();
  for (const row of raw) {
    byNameEn.set(row.nameEn.toLowerCase(), row);
  }
  wikiRanksCache = { rows: raw, byNameEn };
  return wikiRanksCache;
}

export function loadFormulaIneligibleVariants() {
  if (variantDevsCache) return variantDevsCache;
  try {
    const devNames = JSON.parse(readFileSync(VARIANTS_PATH, 'utf8'));
    variantDevsCache = new Set(devNames);
  } catch {
    variantDevsCache = new Set();
  }
  return variantDevsCache;
}

export function isValidBreedingPower(rank) {
  return Number.isFinite(rank) && rank >= BREEDING_POWER_MIN && rank <= BREEDING_POWER_MAX;
}

/**
 * 1.0 配种力优先级：paldb Breed Combi 表 > paldex combi_rank > Wiki 回退。
 * blaynem/paldex GitHub 仍停留在 EA（2024），不可作为 1.0 combiRank 权威来源。
 */
export function resolveBreedingPower(pal, wikiByNameEn, paldbRank) {
  if (isValidBreedingPower(paldbRank)) return paldbRank;
  if (isValidBreedingPower(pal.paldexCombiRank)) return pal.paldexCombiRank;
  const wiki = wikiByNameEn.get(pal.nameEn.toLowerCase());
  if (wiki && isValidBreedingPower(wiki.combiRank)) return wiki.combiRank;
  return null;
}

/**
 * @deprecated 请使用 paldex-breeding.deriveFormulaEligible（需传入 uniqueBreeds）
 * 保留给 patch 脚本兼容。
 */
export function resolveFormulaEligible(pal, wikiByNameEn, paldbEligible) {
  const rank = pal.combiRank ?? pal.paldexCombiRank ?? null;
  if (rank != null && !isValidBreedingPower(rank)) return false;

  const wiki = wikiByNameEn.get(pal.nameEn.toLowerCase());
  if (wiki) return wiki.formulaEligible;

  if (loadFormulaIneligibleVariants().has(pal.devName)) return false;

  return paldbEligible ?? false;
}

export function resolveSortOrder(pal, wikiByNameEn, paldbSortOrder) {
  const wiki = wikiByNameEn.get(pal.nameEn.toLowerCase());
  if (wiki?.sortOrder != null) return wiki.sortOrder;
  return paldbSortOrder;
}
