/** 帕鲁戈斯岛瓦片地图配置（palworld.gg 瓦片金字塔） */

export const MAP_TILE_SIZE = 256;
export const MAP_MAX_ZOOM = 6;

/** 各 zoom 级别的 x/y 最大索引（含） */
export const MAP_ZOOM_RANGES: Record<number, readonly [number, number]> = {
  0: [0, 0],
  1: [1, 1],
  2: [3, 3],
  3: [7, 7],
  4: [15, 15],
  5: [31, 31],
  6: [63, 63],
};

export const MAP_TILE_REMOTE_BASE = 'https://palworld.gg/images/tiles';
export const MAP_TILE_LOCAL_BASE = './map';

/** 瓦片海洋/留白区域底色（与 palworld.gg 源 PNG 角像素一致） */
export const MAP_TILE_BG = '#0d161e'; // rgb(13, 22, 30)

export function tilesPerSide(zoom: number): number {
  return 2 ** zoom;
}

export function mapPixelSize(zoom: number): number {
  return MAP_TILE_SIZE * tilesPerSide(zoom);
}

export function clampZoom(zoom: number): number {
  return Math.min(MAP_MAX_ZOOM, Math.max(0, zoom));
}

export function tileZoomLevel(zoom: number): number {
  return Math.min(MAP_MAX_ZOOM, Math.max(0, Math.floor(zoom + 1e-6)));
}

export function tileRenderScale(zoom: number): number {
  const z = tileZoomLevel(zoom);
  return 2 ** (zoom - z);
}

export function remoteTileUrl(z: number, x: number, y: number): string {
  return `${MAP_TILE_REMOTE_BASE}/${z}/${x}/${y}.png`;
}

export function localTileUrl(z: number, x: number, y: number): string {
  return `${MAP_TILE_LOCAL_BASE}/${z}/${x}/${y}.png`;
}

export interface MapTileCoord {
  z: number;
  x: number;
  y: number;
}

export function iterAllTiles(): MapTileCoord[] {
  const tiles: MapTileCoord[] = [];
  for (let z = 0; z <= MAP_MAX_ZOOM; z++) {
    const [xMax, yMax] = MAP_ZOOM_RANGES[z]!;
    for (let x = 0; x <= xMax; x++) {
      for (let y = 0; y <= yMax; y++) {
        tiles.push({ z, x, y });
      }
    }
  }
  return tiles;
}

/** 总瓦片数（z0–z6 共 5461 张） */
export const MAP_TILE_COUNT = iterAllTiles().length;
