/**
 * 从 paldb.cc map_data_cn.js 提取地图标点 → src/data/map-pois.json
 * 运行: node scripts/generate-map-pois.mjs
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = join(__dirname, '..', 'src', 'data', 'map-pois.json');
const MAP_DATA_URL = 'https://paldb.cc/js/map_data_cn.js';

const MAP_TEXTURE_SIZE = 8192;
const MAIN_MAP_BOUNDS = {
  min: { x: -1_099_400, y: -724_400 },
  max: { x: 349_400, y: 724_400 },
};

const GAME_COORD_TRANSLATION_X = 123_930;
const GAME_COORD_TRANSLATION_Y = 157_935;
const GAME_COORD_SCALE = 459;

const EFFIGY_TYPES = new Set([
  'Lifmunk Effigy',
  'Lamball Effigy',
  'Pengullet Effigy',
  'Munchill Effigy',
  'Rooby Effigy',
  'Herbil Effigy',
  'Tanzee Effigy',
  'Depresso Effigy',
  'Cattiva Effigy',
  'Lunaris Effigy',
  'Relaxaurus Effigy',
  'Yakumo Effigy',
  'Mimog Effigy',
]);

/** paldb 敌人据点 item → 中文名 */
const ENEMY_CAMP_ITEM_LABELS = {
  Believer_02_01_C: '帕鲁保护团体据点',
  Desert_Hunter_C: '盗猎团据点（沙漠）',
  FireCult_02_01_C: '永炎同心会据点',
  Forest1_C: '盗猎团据点（森林）',
  Grass2_C: '盗猎团据点（草原）',
  Grass_C: '盗猎团据点（草原）',
  Hunter_SeaBase_01_01_C: '盗猎团海上据点',
  Hunter_SeaBase_01_02_C: '盗猎团海上据点',
  Hunter_SeaBase_01_04_C: '盗猎团海上据点',
  Hunter_SeaBase_02_01_C: '盗猎团海上据点',
  Hunter_SeaBase_02_02_C: '盗猎团海上据点',
  Hunter_SeaBase_02_03_C: '盗猎团海上据点',
  Ninja_01_01_C: '天阴会据点',
  Ninja_02_02_C: '天阴会据点',
  Ninja_C: '天阴会据点',
  Scientist_C: '基因研究部队据点',
};

/** paldb 技能果树 Spawn → 中文区域名 */
const FRUIT_SPAWN_LABELS = {
  Fruits_Grass_1: '技能果树（草原）',
  Fruits_Desert_1: '技能果树（沙漠）',
  Fruits_Volcano_1: '技能果树（火山）',
  Fruits_Snow_1: '技能果树（雪山）',
  Fruits_Sakurajima_1: '技能果树（樱岛）',
  Fruits_DarkIsland_1: '技能果树（暗岛）',
  Fruits_SkyIsland_1: '技能果树（天坠岛）',
};

function worldToMapPixel(worldX, worldY) {
  const { min, max } = MAIN_MAP_BOUNDS;
  if (worldX < min.x || worldX > max.x || worldY < min.y || worldY > max.y) return null;
  const cm = (max.x - min.x) / MAP_TEXTURE_SIZE;
  const px = (worldY - min.y) / cm;
  const pyUp = (worldX - min.x) / cm;
  return {
    mapX: Math.round((px / MAP_TEXTURE_SIZE) * 16384 * 100) / 100,
    mapY: Math.round((1 - pyUp / MAP_TEXTURE_SIZE) * 16384 * 100) / 100,
  };
}

function gameToWorld(gameX, gameY) {
  return {
    worldX: gameY * GAME_COORD_SCALE - GAME_COORD_TRANSLATION_X,
    worldY: gameX * GAME_COORD_SCALE + GAME_COORD_TRANSLATION_Y,
  };
}

function pushMarker(markers, marker, counters) {
  markers.push(marker);
  counters[marker.category] = (counters[marker.category] ?? 0) + 1;
}

async function main() {
  console.log(`Fetching ${MAP_DATA_URL} ...`);
  const res = await fetch(MAP_DATA_URL, {
    headers: { 'User-Agent': 'Palulu/1.0 (map-poi generator)' },
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const js = await res.text();

  const ctx = {};
  vm.runInNewContext(js, ctx);
  const fixedDungeon = ctx.fixedDungeon;
  if (!Array.isArray(fixedDungeon)) throw new Error('fixedDungeon not found');

  const markers = [];
  const counters = {};
  let skipped = 0;

  for (const entry of fixedDungeon) {
    let category = null;
    if (entry.type === 'Journals') category = 'journal';
    else if (EFFIGY_TYPES.has(entry.type) || /Effigy$/.test(entry.type ?? '')) category = 'effigy';
    else if (entry.type === 'Fruit Tree') category = 'skill_fruit';

    if (!category || !entry.pos) continue;

    const worldX = entry.pos.X;
    const worldY = entry.pos.Y;
    const pixel = worldToMapPixel(worldX, worldY);
    if (!pixel) {
      skipped++;
      continue;
    }

    const spawn = entry.Spawn ?? entry.item ?? entry.type;
    const label =
      category === 'skill_fruit'
        ? (FRUIT_SPAWN_LABELS[spawn] ?? '技能果树')
        : (entry.item ?? entry.type);

    pushMarker(
      markers,
      {
        id: `${category}-${counters[category] ?? 0}`,
        category,
        label,
        type: entry.type,
        worldX,
        worldY,
        mapX: pixel.mapX,
        mapY: pixel.mapY,
      },
      counters,
    );
  }

  for (const entry of fixedDungeon) {
    if (entry.type !== 'Enemy Camp' || !entry.ipos) continue;

    const { worldX, worldY } = gameToWorld(entry.ipos.X, entry.ipos.Y);
    const pixel = worldToMapPixel(worldX, worldY);
    if (!pixel) {
      skipped++;
      continue;
    }

    const itemKey = entry.item ?? entry.type;
    pushMarker(
      markers,
      {
        id: `enemy_camp-${counters.enemy_camp ?? 0}`,
        category: 'enemy_camp',
        label: ENEMY_CAMP_ITEM_LABELS[itemKey] ?? '敌人据点',
        type: itemKey,
        worldX,
        worldY,
        mapX: pixel.mapX,
        mapY: pixel.mapY,
      },
      counters,
    );
  }

  const output = {
    meta: {
      source: MAP_DATA_URL,
      generatedAt: new Date().toISOString(),
      counts: {
        effigy: counters.effigy ?? 0,
        journal: counters.journal ?? 0,
        skill_fruit: counters.skill_fruit ?? 0,
        enemy_camp: counters.enemy_camp ?? 0,
        skippedOffMap: skipped,
      },
    },
    markers,
  };

  writeFileSync(OUT_PATH, JSON.stringify(output, null, 2), 'utf-8');
  console.log(`Wrote ${markers.length} markers → ${OUT_PATH}`);
  console.log(
    `  帕鲁雕像: ${counters.effigy ?? 0}, 手记: ${counters.journal ?? 0}, 技能果树: ${counters.skill_fruit ?? 0}, 敌人据点: ${counters.enemy_camp ?? 0}, 跳过(岛外): ${skipped}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
