import type {
  BreedingChain,
  BreedingData,
  BreedingPair,
  BreedingResult,
  BreedingStep,
  Pal,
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

function buildUniqueMap(uniqueBreeds: UniqueBreed[]): Map<string, UniqueBreed> {
  const map = new Map<string, UniqueBreed>();
  for (const combo of uniqueBreeds) {
    if (combo.type === 'same_species') continue;
    map.set(makeUniqueKey(combo.parentA, combo.parentB), combo);
  }
  return map;
}

function buildChildToParentsMap(uniqueBreeds: UniqueBreed[]): Map<string, UniqueBreed[]> {
  const map = new Map<string, UniqueBreed[]>();
  for (const combo of uniqueBreeds) {
    const list = map.get(combo.child) ?? [];
    list.push(combo);
    map.set(combo.child, list);
  }
  return map;
}

function buildSameSpeciesSet(uniqueBreeds: UniqueBreed[]): Set<string> {
  const set = new Set<string>();
  for (const combo of uniqueBreeds) {
    if (combo.type === 'same_species') set.add(combo.child);
  }
  return set;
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

export function breedParents(
  parentA: Pal,
  parentB: Pal,
  data: BreedingData,
  uniqueMap: Map<string, UniqueBreed>,
  formulaPals: Pal[],
  sameSpeciesSet: Set<string>,
): BreedingResult | null {
  const uniqueKey = makeUniqueKey(parentA.devName, parentB.devName);
  const unique = uniqueMap.get(uniqueKey);
  if (unique) {
    const child = data.pals.find((p) => p.devName === unique.child);
    if (child) return { child, method: 'unique' };
  }

  if (parentA.devName === parentB.devName) {
    if (sameSpeciesSet.has(parentA.devName)) return { child: parentA, method: 'same_species' };
    if (
      parentA.formulaEligible !== false &&
      parentA.canBeChild &&
      isValidBreedingPower(parentA.combiRank)
    ) {
      return { child: parentA, method: 'formula', childRank: parentA.combiRank };
    }
    return null;
  }

  if (
    !isValidBreedingPower(parentA.combiRank) ||
    !isValidBreedingPower(parentB.combiRank)
  ) {
    return null;
  }

  const childRank = calcChildRank(parentA.combiRank, parentB.combiRank);
  const child = findChildByRank(childRank, formulaPals);
  if (!child) return null;

  return { child, method: 'formula', childRank };
}

export function findAllPairsForChild(
  target: Pal,
  data: BreedingData,
  childToParents: Map<string, UniqueBreed[]>,
  breedablePals: Pal[],
  formulaPals: Pal[],
  uniqueMap: Map<string, UniqueBreed>,
  sameSpeciesSet: Set<string>,
  fixedParent?: Pal,
): BreedingPair[] {
  const pairs: BreedingPair[] = [];
  const seen = new Set<string>();

  function addPair(a: Pal, b: Pal, isUnique: boolean) {
    const key = makeUniqueKey(a.devName, b.devName);
    if (seen.has(key)) return;
    seen.add(key);
    pairs.push({ parentA: a, parentB: b, isUnique });
  }

  const uniqueCombos = childToParents.get(target.devName) ?? [];
  for (const combo of uniqueCombos) {
    const pa = data.pals.find((p) => p.devName === combo.parentA);
    const pb = data.pals.find((p) => p.devName === combo.parentB);
    if (!pa || !pb) continue;

    if (fixedParent) {
      if (pa.devName === fixedParent.devName) addPair(pa, pb, combo.type === 'unique');
      else if (pb.devName === fixedParent.devName) addPair(pb, pa, combo.type === 'unique');
    } else {
      addPair(pa, pb, combo.type === 'unique');
    }
  }

  if (target.canBeChild && sameSpeciesSet.has(target.devName)) {
    if (!fixedParent) addPair(target, target, false);
    else if (fixedParent.devName === target.devName) addPair(target, target, false);
  }

  if (
    target.formulaEligible &&
    target.canBeChild &&
    isValidBreedingPower(target.combiRank)
  ) {
    if (!fixedParent) addPair(target, target, false);
    else if (fixedParent.devName === target.devName) addPair(target, target, false);

    if (fixedParent) {
      for (const b of breedablePals) {
        if (!isValidBreedingPower(b.combiRank) || b.devName === fixedParent.devName) continue;
        const result = breedParents(fixedParent, b, data, uniqueMap, formulaPals, sameSpeciesSet);
        if (result?.child.devName === target.devName) addPair(fixedParent, b, false);
      }
    } else {
      for (let i = 0; i < breedablePals.length; i++) {
        const a = breedablePals[i];
        if (!isValidBreedingPower(a.combiRank)) continue;
        for (let j = i + 1; j < breedablePals.length; j++) {
          const b = breedablePals[j];
          if (!isValidBreedingPower(b.combiRank)) continue;
          const result = breedParents(a, b, data, uniqueMap, formulaPals, sameSpeciesSet);
          if (result?.child.devName === target.devName) addPair(a, b, false);
        }
      }
    }
  }

  return pairs;
}

export function resolveUnifiedQuery(
  parentA: Pal | undefined,
  parentB: Pal | undefined,
  child: Pal | undefined,
  ctx: Pick<BreedingContext, 'breed' | 'findPairs'>,
): UnifiedQueryResult {
  const hasA = !!parentA;
  const hasB = !!parentB;
  const hasC = !!child;

  if (hasA && hasB) {
    const forward = ctx.breed(parentA, parentB);
    if (hasC) {
      const mismatch = forward?.child.devName !== child.devName;
      return { kind: 'forward', forward, mismatch };
    }
    return { kind: 'forward', forward };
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

function chainKey(steps: BreedingStep[]): string {
  return steps
    .map((s) => `${s.lineage.devName}+${s.mate.devName}=${s.child.devName}`)
    .join('|');
}

function buildChain(steps: BreedingStep[]): BreedingChain {
  const mateSeen = new Set<string>();
  const requiredMates: Pal[] = [];
  for (const step of steps) {
    if (!mateSeen.has(step.mate.devName)) {
      mateSeen.add(step.mate.devName);
      requiredMates.push(step.mate);
    }
  }
  return { steps, length: steps.length, requiredMates };
}

export interface BreedEdge {
  mate: Pal;
  child: Pal;
  method: BreedingResult['method'];
  childRank?: number;
}

function buildForwardEdges(
  parentCandidates: Pal[],
  breed: (parentA: Pal, parentB: Pal) => BreedingResult | null,
): Map<string, BreedEdge[]> {
  const edges = new Map<string, BreedEdge[]>();
  for (const lineage of parentCandidates) {
    const lineageEdges: BreedEdge[] = [];
    for (const mate of parentCandidates) {
      const result = breed(lineage, mate);
      if (!result) continue;
      lineageEdges.push({
        mate,
        child: result.child,
        method: result.method,
        childRank: result.childRank,
      });
    }
    if (lineageEdges.length > 0) {
      edges.set(lineage.devName, lineageEdges);
    }
  }
  return edges;
}

const DEFAULT_MAX_CHAIN_STEPS = 5;
const MAX_CHAIN_RESULTS = 80;

interface SearchNode {
  current: Pal;
  parent: SearchNode | null;
  edge: BreedEdge | null;
  depth: number;
}

function reconstructSteps(node: SearchNode): BreedingStep[] {
  const steps: BreedingStep[] = [];
  let cur: SearchNode | null = node;
  while (cur?.parent && cur.edge) {
    const { mate, child, method, childRank } = cur.edge;
    steps.unshift({ lineage: cur.parent.current, mate, child, method, childRank });
    cur = cur.parent;
  }
  return steps;
}

function shouldPruneIntermediate(
  current: Pal,
  child: Pal,
  goal: Pal,
  method: BreedingResult['method'],
): boolean {
  if (method !== 'formula') return false;
  if (current.combiRank === null || child.combiRank === null || goal.combiRank === null) {
    return false;
  }
  const curDist = Math.abs(current.combiRank - goal.combiRank);
  const childDist = Math.abs(child.combiRank - goal.combiRank);
  return childDist > curDist + 8;
}

export function findBreedingChains(
  start: Pal,
  goal: Pal,
  forwardEdges: Map<string, BreedEdge[]>,
  maxSteps: number = DEFAULT_MAX_CHAIN_STEPS,
  maxResults: number = MAX_CHAIN_RESULTS,
): { chains: BreedingChain[]; truncated: boolean } {
  if (start.devName === goal.devName) {
    return { chains: [], truncated: false };
  }

  const chains: BreedingChain[] = [];
  const seenChains = new Set<string>();
  const bestDepth = new Map<string, number>();
  const queue: SearchNode[] = [{ current: start, parent: null, edge: null, depth: 0 }];
  bestDepth.set(start.devName, 0);

  let truncated = false;

  while (queue.length > 0) {
    const node = queue.shift()!;
    if (node.depth >= maxSteps) continue;

    const edges = forwardEdges.get(node.current.devName) ?? [];
    for (const edge of edges) {
      const { child, method } = edge;

      if (child.devName === goal.devName) {
        const nextNode: SearchNode = { current: child, parent: node, edge, depth: node.depth + 1 };
        const nextSteps = reconstructSteps(nextNode);
        const key = chainKey(nextSteps);
        if (!seenChains.has(key)) {
          seenChains.add(key);
          chains.push(buildChain(nextSteps));
          if (chains.length >= maxResults) {
            truncated = true;
            return { chains: chains.sort((a, b) => a.length - b.length), truncated };
          }
        }
        continue;
      }

      const nextDepth = node.depth + 1;
      if (nextDepth >= maxSteps) continue;
      if (shouldPruneIntermediate(node.current, child, goal, method)) continue;

      const prevBest = bestDepth.get(child.devName);
      if (prevBest !== undefined && prevBest < nextDepth) continue;

      bestDepth.set(child.devName, nextDepth);
      queue.push({ current: child, parent: node, edge, depth: nextDepth });
    }
  }

  chains.sort((a, b) => a.length - b.length);
  return { chains, truncated };
}

export function createBreedingContext(data: BreedingData) {
  const palByDev = new Map(data.pals.map((p) => [p.devName, p]));
  const breedablePals = data.pals.filter(
    (p) => p.canBeChild && isValidBreedingPower(p.combiRank),
  );
  const formulaPals = breedablePals.filter((p) => p.formulaEligible !== false);
  const uniqueMap = buildUniqueMap(data.uniqueBreeds);
  const childToParents = buildChildToParentsMap(data.uniqueBreeds);
  const sameSpeciesSet = buildSameSpeciesSet(data.uniqueBreeds);
  const parentCandidates = breedablePals;
  const breedFn = (parentA: Pal, parentB: Pal) =>
    breedParents(parentA, parentB, data, uniqueMap, formulaPals, sameSpeciesSet);
  const forwardEdges = buildForwardEdges(parentCandidates, breedFn);
  const palSearchIndex = buildPalSearchIndex(breedablePals);
  const chainCache = new Map<string, { chains: BreedingChain[]; truncated: boolean }>();

  function chainCacheKey(start: Pal, goal: Pal, maxSteps?: number): string {
    return `${start.devName}|${goal.devName}|${maxSteps ?? DEFAULT_MAX_CHAIN_STEPS}`;
  }

  function findChains(start: Pal, goal: Pal, maxSteps?: number) {
    const key = chainCacheKey(start, goal, maxSteps);
    const cached = chainCache.get(key);
    if (cached) return cached;
    const result = findBreedingChains(start, goal, forwardEdges, maxSteps);
    chainCache.set(key, result);
    return result;
  }

  return {
    data,
    palByDev,
    breedablePals,
    parentCandidates,
    forwardEdges,
    palSearchIndex,
    uniqueMap,
    childToParents,
    breed: breedFn,
    findPairs: (target: Pal, fixedParent?: Pal) =>
      findAllPairsForChild(
        target,
        data,
        childToParents,
        breedablePals,
        formulaPals,
        uniqueMap,
        sameSpeciesSet,
        fixedParent,
      ),
    findChains,
    hasCachedChains: (start: Pal, goal: Pal, maxSteps?: number) =>
      chainCache.has(chainCacheKey(start, goal, maxSteps)),
  };
}

export type BreedingContext = ReturnType<typeof createBreedingContext>;

export function getDisplayName(pal: Pal, locale: 'zh' | 'en' = 'zh'): string {
  return locale === 'zh' ? pal.nameZh : pal.nameEn;
}
