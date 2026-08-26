import { pinyin } from 'pinyin-pro';
import { getPalElementSearchTerms } from '../data/palElements';
import type { BreedingPair, Pal } from '../types/breeding';

export interface PalSearchEntry {
  pal: Pal;
  searchText: string;
}

export function buildPalSearchIndex(pals: Pal[]): PalSearchEntry[] {
  return pals.map((pal) => {
    const fullPinyin = pinyin(pal.nameZh, { toneType: 'none', type: 'array' }).join('');
    const initials = pinyin(pal.nameZh, { pattern: 'first', toneType: 'none', type: 'array' }).join('');
    const dropTerms = [
      ...(pal.farmDrops ?? []),
      ...(pal.normalButcherDrops?.map((d) => d.itemName) ?? []),
      ...(pal.bossButcherDrops?.map((d) => d.itemName) ?? []),
    ];
    const elementTerms = getPalElementSearchTerms(pal.elements);
    const searchText = [
      pal.nameZh,
      pal.nameEn,
      pal.index,
      pal.devName,
      fullPinyin,
      initials,
      ...dropTerms,
      ...elementTerms,
    ]
      .join(' ')
      .toLowerCase();
    return { pal, searchText };
  });
}

export function filterPalSearch(entries: PalSearchEntry[], query: string): Pal[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, '');
  if (!q) return entries.map((e) => e.pal);

  return entries
    .filter((e) => {
      const compact = e.searchText.replace(/\s+/g, '');
      return e.searchText.includes(q) || compact.includes(q);
    })
    .map((e) => e.pal);
}

export function formatPalOption(pal: Pal, locale: 'zh' | 'en' = 'zh'): string {
  const name = locale === 'zh' ? pal.nameZh : pal.nameEn;
  return `#${pal.index} ${name}`;
}

/** 按父母帕鲁名称筛选配种方案（中文 / 英文 / 拼音 / 编号） */
export function filterBreedingPairsByPalSearch(
  pairs: BreedingPair[],
  searchIndex: PalSearchEntry[],
  query: string,
): BreedingPair[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, '');
  if (!q) return pairs;

  const searchByDev = new Map(searchIndex.map((e) => [e.pal.devName, e.searchText]));

  return pairs.filter((pair) => {
    const textA = searchByDev.get(pair.parentA.devName);
    const textB = searchByDev.get(pair.parentB.devName);
    return (
      (textA != null && matchesPalSearchText(textA, q)) ||
      (textB != null && matchesPalSearchText(textB, q))
    );
  });
}

function matchesPalSearchText(searchText: string, q: string): boolean {
  const compact = searchText.replace(/\s+/g, '');
  return searchText.includes(q) || compact.includes(q);
}
