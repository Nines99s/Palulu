import { useState } from 'react';
import type { ChainOwnershipFilter } from './chainFilter';
import type { ChainOrder } from './chainPlanner';

interface Preferences {
  owned: Set<string>;
  filter: ChainOwnershipFilter;
  order: ChainOrder;
}

// Keep only preferences across tabs. Results belong to the versioned engine cache.
let session: Preferences = { owned: new Set(), filter: 'all', order: 'materials' };

export function useChainPreferences() {
  const [prefs, setPrefs] = useState(session);
  function change(update: Partial<Preferences>) {
    session = { ...prefs, ...update };
    setPrefs(session);
  }
  return { ...prefs, change };
}
