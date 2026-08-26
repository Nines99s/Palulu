import type { BreedingChain, BreedingPair, BreedingResult, Pal } from '../types/breeding';
import type { ChainFavorite, Favorite, FavoriteInput, SinglePairFavorite } from '../types/favorites';

const STORAGE_KEY = 'palu-favorites-v1';

export function loadFavorites(): Favorite[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Favorite[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFavorites(favorites: Favorite[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
}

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
  return createSinglePairFavorite(pair.parentA, pair.parentB, result, pair.isUnique, method);
}
