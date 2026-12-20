/**
 * 从 paldb.cc map_data_cn.js 提取地图标点 → .tmp/map-candidate.json
 * 运行: node scripts/generate-map-pois.mjs
 */
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFixedDungeon } from './lib/map-input.mjs';
import { gameToWorld, markerKey, worldToMapPixel } from '../src/lib/mapProject.ts';
import assert from 'node:assert/strict';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = join(__dirname, '..', '.tmp', 'map-candidate.json');
const MAP_DATA_URL = 'https://paldb.cc/js/map_data_cn.js';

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

function pushMarker(markers, marker, counters) {
  marker.id = markerKey(marker);
  markers.push(marker);
  counters[marker.category] = (counters[marker.category] ?? 0) + 1;
}

async function fetchMap() {
  console.log(`Fetching ${MAP_DATA_URL} ...`);
  const res = await fetch(MAP_DATA_URL, {
    headers: { 'User-Agent': 'Palulu/1.0 (map-poi generator)' },
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function main() {
  const fixedDungeon = parseFixedDungeon(process.argv[2] ? readFileSync(process.argv[2], 'utf8') : await fetchMap());

  const markers = [];
  const counters = {};
  let skipped = 0;

  for (const entry of fixedDungeon) {
    let category = null;
    if (entry.type === 'Journals') category = 'journal';
    else if (EFFIGY_TYPES.has(entry.type) || /Effigy$/.test(entry.type ?? '')) category = 'effigy';
    else if (entry.type === 'Fruit Tree') category = 'skill_fruit';

    if (!category) continue;
    assert(Number.isFinite(entry.pos?.X) && Number.isFinite(entry.pos?.Y), 'Missing position: ' + entry.type);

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
        category,
        label,
        type: entry.type,
        worldX,
        worldY,
        mapX: Math.round(pixel.x * 100) / 100,
        mapY: Math.round(pixel.y * 100) / 100,
      },
      counters,
    );
  }

  for (const entry of fixedDungeon) {
    if (entry.type !== 'Enemy Camp') continue;
    assert(Number.isFinite(entry.ipos?.X) && Number.isFinite(entry.ipos?.Y), 'Missing camp position');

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
        category: 'enemy_camp',
        label: ENEMY_CAMP_ITEM_LABELS[itemKey] ?? '敌人据点',
        type: itemKey,
        worldX,
        worldY,
        mapX: Math.round(pixel.x * 100) / 100,
        mapY: Math.round(pixel.y * 100) / 100,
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

  const ids = new Set(markers.map((p) => p.id));
  assert.equal(ids.size, markers.length, 'Duplicate map identity');
  for (const category of ['effigy', 'enemy_camp', 'skill_fruit', 'journal']) assert(counters[category], category);
  const legacy = JSON.parse(readFileSync(join(__dirname, '../src/data/map-legacy.json')));
  const previousIds = new Set(Object.values(legacy));
  const migration = Object.entries(legacy).map(([oldId, id]) => ({
    oldId, id, status: ids.has(id) ? 'matched' : 'review',
  }));
  const added = [...ids].filter((id) => !previousIds.has(id));
  const review = migration.filter((item) => item.status === 'review').length;
  mkdirSync(dirname(OUT_PATH), { recursive: true });
  writeFileSync(join(dirname(OUT_PATH), 'map-migration.json'),
    JSON.stringify({ matched: migration.length - review, review, added, migration }, null, 2));
  console.log('Old IDs:', migration.length, 'need review:', review, 'new:', added.length);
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
