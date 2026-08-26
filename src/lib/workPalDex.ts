import type { WorkType } from '../data/workSuitability';
import { getPalWorkSuitability } from '../data/workSuitability';
import type { Pal } from '../types/breeding';
import { filterPalSearch, type PalSearchEntry } from './palSearch';

export type WorkDexSort = 'index' | 'level' | 'name';

export function filterAndSortWorkPals(
  searchIndex: PalSearchEntry[],
  query: string,
  workFilter: WorkType | 'all',
  sort: WorkDexSort,
): Pal[] {
  let pals = filterPalSearch(searchIndex, query);

  if (workFilter !== 'all') {
    pals = pals.filter((pal) => getPalWorkSuitability(pal)[workFilter] > 0);
  }

  const sorted = [...pals];
  sorted.sort((a, b) => {
    if (sort === 'level' && workFilter !== 'all') {
      const levelDiff = getPalWorkSuitability(b)[workFilter] - getPalWorkSuitability(a)[workFilter];
      if (levelDiff !== 0) return levelDiff;
    }
    if (sort === 'name') {
      const nameDiff = a.nameZh.localeCompare(b.nameZh, 'zh');
      if (nameDiff !== 0) return nameDiff;
    }
    return a.indexOrder - b.indexOrder;
  });

  return sorted;
}
