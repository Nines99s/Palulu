import type { BreedingChain, Pal } from '../types/breeding';

export type ChainOwnershipFilter = 'all' | 'fully_owned' | 'uses_owned';

export interface ChainOwnershipInfo {
  missingMates: Pal[];
  ownedMates: Pal[];
  allMatesOwned: boolean;
  usesOwnedMaterials: boolean;
}

export function analyzeChainOwnership(
  chain: BreedingChain,
  ownedDevNames: Set<string>,
  startDevName: string,
): ChainOwnershipInfo {
  const effectiveOwned = new Set(ownedDevNames);
  effectiveOwned.add(startDevName);

  const missingMates: Pal[] = [];
  const ownedMates: Pal[] = [];

  for (const mate of chain.requiredMates) {
    if (effectiveOwned.has(mate.devName)) {
      ownedMates.push(mate);
    } else {
      missingMates.push(mate);
    }
  }

  return {
    missingMates,
    ownedMates,
    allMatesOwned: missingMates.length === 0,
    usesOwnedMaterials: ownedMates.some((mate) => mate.devName !== startDevName && ownedDevNames.has(mate.devName)),
  };
}

export interface FilteredChain {
  chain: BreedingChain;
  ownership: ChainOwnershipInfo;
}
