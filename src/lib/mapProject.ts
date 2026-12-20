/**
 * Palworld 世界坐标 → 帕鲁戈斯岛地图像素（z6 / 16384px）
 *
 * 投影逻辑来自 palworld-save-pal / DT_WorldMapUIData 边界。
 * 地图水平轴 = 世界 +Y，垂直轴 = 世界 +X（见 worldToPixel）。
 */

export const MAP_TEXTURE_SIZE = 8192;
/** 瓦片金字塔最高级别 (z6) 的地图边长 */
export const MAP_DISPLAY_SIZE = 16384;

const MAIN_MAP_BOUNDS = {
  min: { x: -1_099_400, y: -724_400 },
  max: { x: 349_400, y: 724_400 },
};

function cmPerPx(): number {
  const { min, max } = MAIN_MAP_BOUNDS;
  return (max.x - min.x) / MAP_TEXTURE_SIZE;
}

/** 世界坐标 → 8192 纹理上的像素（OpenLayers y-up） */
export function worldToTexturePixel(worldX: number, worldY: number): [number, number] {
  const { min } = MAIN_MAP_BOUNDS;
  const cm = cmPerPx();
  return [(worldY - min.y) / cm, (worldX - min.x) / cm];
}

/** 是否在帕鲁戈斯主岛地图范围内 */
export function isOnMainMap(worldX: number, worldY: number): boolean {
  const { min, max } = MAIN_MAP_BOUNDS;
  return worldX >= min.x && worldX <= max.x && worldY >= min.y && worldY <= max.y;
}

/** 世界坐标 → z6 地图像素（左上原点，y 向下） */
export function worldToMapPixel(worldX: number, worldY: number): { x: number; y: number } | null {
  if (!isOnMainMap(worldX, worldY)) return null;
  const [px, pyUp] = worldToTexturePixel(worldX, worldY);
  return {
    x: (px / MAP_TEXTURE_SIZE) * MAP_DISPLAY_SIZE,
    y: (1 - pyUp / MAP_TEXTURE_SIZE) * MAP_DISPLAY_SIZE,
  };
}

/** 地图像素 → 当前 zoom 下图层内坐标 */
export function mapPixelToLayerCoord(mapX: number, mapY: number, zoom: number): { x: number; y: number } {
  const tileZ = Math.min(6, Math.max(0, Math.floor(zoom + 1e-6)));
  const layerSize = 256 * 2 ** tileZ;
  return {
    x: (mapX / MAP_DISPLAY_SIZE) * layerSize,
    y: (mapY / MAP_DISPLAY_SIZE) * layerSize,
  };
}

/** 图层坐标 → 屏幕坐标 */
export function layerToScreen(
  layerX: number,
  layerY: number,
  zoom: number,
  panX: number,
  panY: number,
): { x: number; y: number } {
  const tileZ = Math.min(6, Math.max(0, Math.floor(zoom + 1e-6)));
  const scale = 2 ** (zoom - tileZ);
  return {
    x: panX + layerX * scale,
    y: panY + layerY * scale,
  };
}

/** 世界坐标 → 屏幕坐标（用于固定尺寸标记） */
export function worldToScreen(
  mapX: number,
  mapY: number,
  zoom: number,
  pan: { x: number; y: number },
): { x: number; y: number } {
  const layer = mapPixelToLayerCoord(mapX, mapY, zoom);
  return layerToScreen(layer.x, layer.y, zoom, pan.x, pan.y);
}

/** 游戏内地图 UI 显示的坐标（与 palworld-save-pal 一致） */
const GAME_COORD_TRANSLATION_X = 123_930;
const GAME_COORD_TRANSLATION_Y = 157_935;
const GAME_COORD_SCALE = 459;

export function worldToGameCoords(worldX: number, worldY: number): { x: number; y: number } {
  return {
    x: Math.round((worldY - GAME_COORD_TRANSLATION_Y) / GAME_COORD_SCALE),
    y: Math.round((worldX + GAME_COORD_TRANSLATION_X) / GAME_COORD_SCALE),
  };
}

export function gameToWorld(x: number, y: number) {
  return { worldX: y * GAME_COORD_SCALE - GAME_COORD_TRANSLATION_X,
    worldY: x * GAME_COORD_SCALE + GAME_COORD_TRANSLATION_Y };
}

export function markerKey(p: { category: string; type: string; worldX: number; worldY: number }) {
  if (!p.type || !p.category || !isOnMainMap(p.worldX, p.worldY) ||
    !Number.isFinite(p.worldX) || !Number.isFinite(p.worldY)) throw Error('无效地图点位');
  return ['palpagos', p.category, p.type, p.worldX, p.worldY].join(':');
}
