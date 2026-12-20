import type { BreedingChain, BreedingPair, BreedingResult, Pal, ParentConditions } from '../types/breeding';
import type { ChainFavorite, FavoriteInput, SinglePairFavorite } from '../types/favorites';

export function favoriteId(input: FavoriteInput): string {
  if (input.kind === 'single_pair') {
    const [a, b] = [input.parentADevName, input.parentBDevName].sort();
    return `pair:${a}+${b}=${input.resultDevName}`;
  }
  const stepsKey = input.steps
    .map((s) => `${s.lineageDevName}+${s.mateDevName}=${s.childDevName}`)
    .join('|');
  return `chain:${input.startDevName}->${input.goalDevName}:${stepsKey}`;
}

export function createSinglePairFavorite(
  parentA: Pal,
  parentB: Pal,
  result: Pal,
  isUnique: boolean,
  method?: BreedingResult['method'],
  conditions?: ParentConditions,
): FavoriteInput {
  return {
    kind: 'single_pair',
    resultDevName: result.devName,
    resultNameZh: result.nameZh,
    resultNameEn: result.nameEn,
    parentADevName: parentA.devName,
    parentBDevName: parentB.devName,
    parentANameZh: parentA.nameZh,
    parentBNameZh: parentB.nameZh,
    parentANameEn: parentA.nameEn,
    parentBNameEn: parentB.nameEn,
    isUnique,
    method,
    ruleId: conditions?.ruleId,
    sexA: conditions?.sexA,
    sexB: conditions?.sexB,
  };
}

export function createChainFavorite(start: Pal, goal: Pal, chain: BreedingChain): FavoriteInput {
  return {
    kind: 'chain',
    resultDevName: goal.devName,
    resultNameZh: goal.nameZh,
    resultNameEn: goal.nameEn,
    startDevName: start.devName,
    goalDevName: goal.devName,
    startNameZh: start.nameZh,
    goalNameZh: goal.nameZh,
    length: chain.length,
    steps: chain.steps.map((step) => ({
      lineageDevName: step.lineage.devName,
      mateDevName: step.mate.devName,
      childDevName: step.child.devName,
      lineageNameZh: step.lineage.nameZh,
      mateNameZh: step.mate.nameZh,
      childNameZh: step.child.nameZh,
      method: step.method,
      ruleId: step.ruleId, sexA: step.sexA, sexB: step.sexB,
    })),
  };
}

export function formatSinglePairLabel(fav: SinglePairFavorite): string {
  return `${fav.parentANameZh} + ${fav.parentBNameZh} → ${fav.resultNameZh}`;
}

export function formatChainLabel(fav: ChainFavorite): string {
  return `${fav.startNameZh} → … → ${fav.goalNameZh}（${fav.length} 步）`;
}

export function favoriteFromPair(pair: BreedingPair, result: Pal, method?: BreedingResult['method']): FavoriteInput {
  return createSinglePairFavorite(pair.parentA, pair.parentB, result, pair.isUnique, method, pair);
}
