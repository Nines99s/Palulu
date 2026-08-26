import type { BreedingChain } from '../types/breeding';
import type { ChainOwnershipFilter } from '../lib/chainFilter';

export interface ChainQueryResult {
  chains: BreedingChain[];
  truncated: boolean;
}

export interface ChainSessionSnapshot {
  result: ChainQueryResult;
  ownedIds: Set<string>;
  ownershipFilter: ChainOwnershipFilter;
  expandedGroups: Set<number>;
}

const sessionCache = new Map<string, ChainSessionSnapshot>();

function sessionKey(startId: string, goalId: string): string {
  return `${startId}|${goalId}`;
}

export function loadChainSession(
  startId: string,
  goalId: string,
): ChainSessionSnapshot | null {
  if (!startId || !goalId) return null;
  const cached = sessionCache.get(sessionKey(startId, goalId));
  if (!cached) return null;
  return {
    result: cached.result,
    ownedIds: new Set(cached.ownedIds),
    ownershipFilter: cached.ownershipFilter,
    expandedGroups: new Set(cached.expandedGroups),
  };
}

export function saveChainSession(
  startId: string,
  goalId: string,
  snapshot: ChainSessionSnapshot,
): void {
  if (!startId || !goalId) return;
  sessionCache.set(sessionKey(startId, goalId), {
    result: snapshot.result,
    ownedIds: new Set(snapshot.ownedIds),
    ownershipFilter: snapshot.ownershipFilter,
    expandedGroups: new Set(snapshot.expandedGroups),
  });
}
