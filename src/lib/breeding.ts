import { findBreedingChains, type ChainOptions, type ChainResult } from './chainPlanner';
export { findBreedingChains } from './chainPlanner';
import type {
  BreedingData,
  BreedingPair,
  BreedingResult,
  Pal,
  Sex,
  ParentConditions,
  UnifiedQueryResult,
  UniqueBreed,
} from '../types/breeding';
import { buildPalSearchIndex } from './palSearch';

const BREEDING_POWER_MIN = 10;
const BREEDING_POWER_MAX = 3500;

export function isValidBreedingPower(rank: number | null): rank is number {
  return rank !== null && rank >= BREEDING_POWER_MIN && rank <= BREEDING_POWER_MAX;
}

export function calcChildRank(rankA: number, rankB: number): number {
  return Math.floor((rankA + rankB + 1) / 2);
}

function makeUniqueKey(a: string, b: string): string {
  return [a, b].sort().join('+');
}

export function findChildByRank(targetRank: number, formulaPals: Pal[]): Pal | null {
  let best: Pal | null = null;
  let bestDistance = Infinity;

  for (const pal of formulaPals) {
    if (pal.combiRank === null || !pal.formulaEligible) continue;
    const distance = Math.abs(pal.combiRank - targetRank);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = pal;
    } else if (distance === bestDistance && best) {
      // 1.0 同距决胜：paldb 配种表顺序（sortOrder）更小者优先
      if (pal.sortOrder < best.sortOrder) best = pal;
    }
  }
  return best;
}

export function sexLabel(sex?: Sex) {
  return sex === 'Male' ? '♂' : sex === 'Female' ? '♀' : '';
}

export function conditionLabel(a: Pal, b: Pal, rule: ParentConditions) {
  return rule.sexA ? `${a.nameZh}${sexLabel(rule.sexA)} × ${b.nameZh}${sexLabel(rule.sexB)}` : '';
}

function swapConditions(rule: ParentConditions): ParentConditions {
  return { sexA: rule.sexB, sexB: rule.sexA, ruleId: rule.ruleId };
}

// Generate the three views from the same resolved rows. Do not collapse sex-specific outcomes.
function buildIndexes(pals: Pal[], rules: UniqueBreed[], byId: Map<string, Pal>) {
  const special = new Map<string, UniqueBreed[]>();
  for (const rule of rules) {
    if (rule.type !== 'unique') continue;
    const key = makeUniqueKey(rule.parentA, rule.parentB);
    special.set(key, [...(special.get(key) ?? []), rule]);
  }

  const formulaPals = pals.filter((p) => p.formulaEligible);
  const byRank = new Map<number, Pal>();
  const forwardEdges = new Map<string, BreedEdge[]>(pals.map((p) => [p.devName, []]));
  const reverse = new Map<string, BreedingPair[]>(pals.map((p) => [p.devName, []]));
  const forward = new Map<string, BreedingResult[]>();

  function resolve(a: Pal, b: Pal): BreedingResult[] {
    const unique = special.get(makeUniqueKey(a.devName, b.devName));
    if (unique) return unique.map((rule) => {
      const cond = rule.parentA === a.devName ? rule : swapConditions(rule);
      const child = byId.get(rule.child);
      if (!child?.canBeChild) throw new Error('Invalid child: ' + rule.child);
      return { child, method: 'unique', ruleId: rule.ruleId, sexA: cond.sexA, sexB: cond.sexB };
    });
    if (a === b) return [{ child: a, method: 'same_species' }];
    const childRank = calcChildRank(a.combiRank!, b.combiRank!);
    const child = byRank.get(childRank) ?? findChildByRank(childRank, formulaPals);
    if (!child) return [];
    byRank.set(childRank, child);
    return [{ child, method: 'formula', childRank }];
  }

  for (let i = 0; i < pals.length; i++) {
    const a = pals[i];
    for (let j = i; j < pals.length; j++) {
      const b = pals[j];
      const results = resolve(a, b);
      forward.set(makeUniqueKey(a.devName, b.devName), results);
      for (const result of results) {
        const { child, method, ruleId, sexA, sexB } = result;
        reverse.get(child.devName)!.push({ parentA: a, parentB: b, isUnique: method === 'unique', ruleId, sexA, sexB });
        forwardEdges.get(a.devName)!.push({ mate: b, ...result });
        if (i !== j) forwardEdges.get(b.devName)!.push({ mate: a, ...result, ...swapConditions(result) });
      }
    }
  }
  for (const pairs of reverse.values()) pairs.sort((a, b) => Number(b.isUnique) - Number(a.isUnique));
  const order = new Map(pals.map((p, i) => [p.devName, i]));
  function breedAll(a: Pal, b: Pal, sexA?: Sex, sexB?: Sex) {
    if (sexA && sexB && sexA === sexB) return [];
    const rows = forward.get(makeUniqueKey(a.devName, b.devName)) ?? [];
    const oriented = order.get(a.devName)! > order.get(b.devName)!
      ? rows.map((r) => ({ ...r, ...swapConditions(r) })) : rows;
    return oriented.filter((r) => (!sexA || !r.sexA || sexA === r.sexA) && (!sexB || !r.sexB || sexB === r.sexB));
  }
  function findPairs(child: Pal, fixed?: Pal): BreedingPair[] {
    const pairs = reverse.get(child.devName) ?? [];
    if (!fixed) return pairs;
    return pairs.filter((p) => p.parentA.devName === fixed.devName || p.parentB.devName === fixed.devName)
      .map((p) => p.parentA.devName === fixed.devName ? p :
        { ...p, parentA: p.parentB, parentB: p.parentA, ...swapConditions(p) });
  }
  return { forwardEdges, breedAll, findPairs };
}

export function resolveUnifiedQuery(
  parentA: Pal | undefined,
  parentB: Pal | undefined,
  child: Pal | undefined,
  ctx: Pick<BreedingContext, 'breedAll' | 'findPairs'>,
  sexA?: Sex,
  sexB?: Sex,
): UnifiedQueryResult {
  const hasA = !!parentA;
  const hasB = !!parentB;
  const hasC = !!child;

  if (hasA && hasB) {
    const outcomes = ctx.breedAll(parentA, parentB, sexA, sexB);
    return { kind: 'forward', outcomes,
      mismatch: hasC && !outcomes.some((r) => r.child.devName === child.devName) };
  }

  if (hasA && hasC && !hasB) {
    return { kind: 'find_parent_b', pairs: ctx.findPairs(child, parentA) };
  }

  if (hasB && hasC && !hasA) {
    return { kind: 'find_parent_a', pairs: ctx.findPairs(child, parentB) };
  }

  if (hasC && !hasA && !hasB) {
    return { kind: 'find_all_pairs', pairs: ctx.findPairs(child) };
  }

  return { kind: 'incomplete' };
}

/** 从配种对中取出与固定父母不同的另一方 */
export function getOtherParent(pair: BreedingPair, fixed: Pal): Pal {
  return pair.parentA.devName === fixed.devName ? pair.parentB : pair.parentA;
}

export interface BreedEdge extends BreedingResult {
  mate: Pal;
}

export function createBreedingContext(data: BreedingData) {
  const palByDev = new Map(data.pals.map((p) => [p.devName, p]));
  const breedablePals = data.pals.filter(
    (p) => p.canParent && isValidBreedingPower(p.combiRank),
  );
  const { forwardEdges, breedAll, findPairs } = buildIndexes(breedablePals, data.uniqueBreeds, palByDev);
  const allSearchIndex = buildPalSearchIndex(data.pals);
  const eligible = new Set(breedablePals);
  const palSearchIndex = allSearchIndex.filter(({ pal }) => eligible.has(pal));
  const chainCache = new Map<string, ChainResult>();

  function chainCacheKey(start: Pal, goal: Pal, maxSteps = 5, options: ChainOptions = {}) {
    return JSON.stringify([data.meta.dataVersion, start.devName, goal.devName, maxSteps,
      options.filter ?? 'all', options.order ?? 'steps', [...(options.owned ?? [])].sort()]);
  }

  function findChains(start: Pal, goal: Pal, maxSteps = 5, options: ChainOptions = {}) {
    const key = chainCacheKey(start, goal, maxSteps, options);
    const cached = chainCache.get(key);
    if (cached) return cached;
    const result = findBreedingChains(start, goal, forwardEdges, maxSteps, 80, options);
    if (chainCache.size >= 32) chainCache.delete(chainCache.keys().next().value!);
    chainCache.set(key, result);
    return result;
  }

  return {
    data,
    palByDev,
    breedablePals,
    parentCandidates: breedablePals,
    forwardEdges,
    allSearchIndex,
    palSearchIndex,
    breedAll,
    breed(a: Pal, b: Pal, sexA?: Sex, sexB?: Sex) {
      const results = breedAll(a, b, sexA, sexB);
      return results.length === 1 ? results[0] : null;
    },
    findPairs,
    findChains,
    hasCachedChains: (start: Pal, goal: Pal, maxSteps?: number, options?: ChainOptions) =>
      chainCache.has(chainCacheKey(start, goal, maxSteps, options)),
  };
}

export type BreedingContext = ReturnType<typeof createBreedingContext>;

export function getDisplayName(pal: Pal, locale: 'zh' | 'en' = 'zh'): string {
  return locale === 'zh' ? pal.nameZh : pal.nameEn;
}
