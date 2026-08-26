/**
 * 将 palworld.gg 瓦片地图镜像到 public/map/，供离线 / Electron 打包使用。
 * 运行: node scripts/mirror-map-tiles.mjs [--force]
 *
 * 共 5461 张 PNG（z0–z6），体积较大，首次下载需数分钟。
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MAP_DIR = join(__dirname, '..', 'public', 'map');
const force = process.argv.includes('--force');

const MAP_MAX_ZOOM = 6;
const MAP_TILE_REMOTE_BASE = 'https://palworld.gg/images/tiles';
const MAP_ZOOM_RANGES = {
  0: [0, 0],
  1: [1, 1],
  2: [3, 3],
  3: [7, 7],
  4: [15, 15],
  5: [31, 31],
  6: [63, 63],
};

function iterAllTiles() {
  const tiles = [];
  for (let z = 0; z <= MAP_MAX_ZOOM; z++) {
    const [xMax, yMax] = MAP_ZOOM_RANGES[z];
    for (let x = 0; x <= xMax; x++) {
      for (let y = 0; y <= yMax; y++) {
        tiles.push({ z, x, y });
      }
    }
  }
  return tiles;
}

const MAP_TILE_COUNT = iterAllTiles().length;

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'image/png,image/*,*/*;q=0.8',
};

async function mapConcurrent(items, fn, concurrency = 6) {
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const i = cursor++;
      await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
}

function tileRemoteUrl(z, x, y) {
  return `${MAP_TILE_REMOTE_BASE}/${z}/${x}/${y}.png`;
}

function tileLocalPath(z, x, y) {
  return join(MAP_DIR, String(z), String(x), `${y}.png`);
}

async function downloadTile(url, destPath, attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, {
        headers: HEADERS,
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      writeFileSync(destPath, Buffer.from(await res.arrayBuffer()));
      return;
    } catch (err) {
      lastError = err;
      await new Promise((resolve) => setTimeout(resolve, 400 * (i + 1)));
    }
  }
  throw lastError;
}

async function main() {
  const tiles = iterAllTiles();
  console.log(`Mirroring ${MAP_TILE_COUNT} map tiles to public/map/ ...`);

  let downloaded = 0;
  let cached = 0;
  let failed = 0;

  await mapConcurrent(tiles, async (tile) => {
    const dest = tileLocalPath(tile.z, tile.x, tile.y);
    mkdirSync(dirname(dest), { recursive: true });

    if (!force && existsSync(dest)) {
      cached++;
      return;
    }

    try {
      await downloadTile(tileRemoteUrl(tile.z, tile.x, tile.y), dest);
      downloaded++;
      if (downloaded % 100 === 0) {
        console.log(`  ... ${downloaded + cached}/${MAP_TILE_COUNT}`);
      }
    } catch (err) {
      failed++;
      console.warn(`  Failed z=${tile.z} x=${tile.x} y=${tile.y}: ${err.message ?? err}`);
    }
  }, 6);

  console.log(`Done: ${downloaded} downloaded, ${cached} cached, ${failed} failed`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
