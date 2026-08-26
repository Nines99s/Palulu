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
    usesOwnedMaterials: ownedMates.length > 0,
  };
}

export interface FilteredChain {
  chain: BreedingChain;
  ownership: ChainOwnershipInfo;
}

export function filterChainsByOwnership(
  chains: BreedingChain[],
  ownedDevNames: Set<string>,
  startDevName: string,
  filter: ChainOwnershipFilter,
): FilteredChain[] {
  const result = chains.map((chain) => ({
    chain,
    ownership: analyzeChainOwnership(chain, ownedDevNames, startDevName),
  }));

  const filtered =
    filter === 'fully_owned'
      ? result.filter((item) => item.ownership.allMatesOwned)
      : filter === 'uses_owned'
        ? result.filter((item) => item.ownership.usesOwnedMaterials)
        : result;

  return filtered.sort((a, b) => {
    if (filter === 'uses_owned') {
      const ownedDiff = b.ownership.ownedMates.length - a.ownership.ownedMates.length;
      if (ownedDiff !== 0) return ownedDiff;
    }
    const missingDiff = a.ownership.missingMates.length - b.ownership.missingMates.length;
    if (missingDiff !== 0) return missingDiff;
    return a.chain.length - b.chain.length;
  });
}
