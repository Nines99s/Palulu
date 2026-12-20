// Only used to explain differences. Never load 1.1 recipes into the 1.0 engine.
// https://paldb.cc/en/Breeding_Farm (reviewed 2026-12-19)
const towerChanges = [
  ['ThunderBird', 'GrassPanda', 'ElecPanda'],
  ['FlowerDoll', 'LeafPrincess', 'LilyQueen'],
  ['RedArmorBird', 'SnowPeafowl', 'Horus'],
  ['SkyDragon', 'BlueThunderHorse', 'ThunderDragonMan'],
  ['GhostBeast', 'WhiteShieldDragon', 'BlackGriffon'],
  ['MoonChild', 'GrimGirl', 'MoonQueen'],
  ['SleeveRabbit', 'WhiteTiger', 'SnowTigerBeastman'],
  ['LotusDragon', 'GhostDragon', 'BlueSkyDragon'],
];

export function showTowerNotice(version: string, a: string, b: string, child: string) {
  return version === '1.0' && towerChanges.some(([x, y, z]) =>
    child === z || (a === x && b === y) || (a === y && b === x));
}
