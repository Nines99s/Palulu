/**
 * Palworld 1.0 已从特殊配种表移除的组合（paldb.cc Breed Unique 1.0 中不存在）。
 * blaynem/paldex 的 DT_PalCombiUnique 仍保留旧版条目，不可作为 1.0 权威来源。
 * @see https://paldb.cc/cn/Breeding_Farm — 百合女王仅同种自交，无叶胖达+花丽娜
 */

/** @typedef {{ parentA: string; parentB: string; child: string; type?: string }} UniqueEntry */

/** @type {UniqueEntry[]} */
export const DEPRECATED_UNIQUE_BREEDS_1_0 = [
  { parentA: 'GrassPanda', parentB: 'FlowerDoll', child: 'LilyQueen' },
  { parentA: 'GrassPanda', parentB: 'ThunderDog', child: 'ElecPanda' },
  { parentA: 'AmaterasuWolf', parentB: 'BlackMetalDragon', child: 'BlackGriffon' },
  { parentA: 'BirdDragon', parentB: 'Anubis', child: 'Horus' },
  { parentA: 'ElecPanda', parentB: 'LazyDragon', child: 'ThunderDragonMan' },
  { parentA: 'IceHorse', parentB: 'Anubis', child: 'Bastigor' },
  { parentA: 'CaptainPenguin', parentB: 'Kitsunebi', child: 'Anubis' },
];

function comboKey(parentA, parentB, child) {
  return `${[parentA, parentB].sort().join('+')}->${child}`;
}

const DEPRECATED_KEYS = new Set(
  DEPRECATED_UNIQUE_BREEDS_1_0.map((e) => comboKey(e.parentA, e.parentB, e.child)),
);

/** @param {UniqueEntry} entry */
export function isDeprecatedUniqueBreed(entry) {
  if (entry.type === 'same_species') return false;
  return DEPRECATED_KEYS.has(comboKey(entry.parentA, entry.parentB, entry.child));
}

/** @param {UniqueEntry[]} entries */
export function filterDeprecatedUniqueBreeds(entries) {
  return entries.filter((e) => !isDeprecatedUniqueBreed(e));
}

/** 1.0 塔 Boss 等仅能同种自交、不能跨物种配出 */
export const SAME_SPECIES_ONLY_CHILDREN_1_0 = [
  'LilyQueen',
  'ElecPanda',
  'Horus',
  'Horus_Water',
  'ThunderDragonMan',
  'BlackGriffon',
  'IceHorse',
  'IceHorse_Dark',
  'JetDragon',
  'SaintCentaur',
  'BlackCentaur',
  'Bellanoir',
  'KingBahamut',
  'Bastigor',
  'Selyne',
  'Neptilius',
  'Hartalis',
];
