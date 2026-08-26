/**
 * 将帕鲁 CDN 图标镜像到 public/icons/，并改写 iconUrl 为本地路径。
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const ICONS_DIR = join(__dirname, '..', '..', 'public', 'icons');

async function mapConcurrent(items, fn, concurrency = 8) {
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const i = cursor++;
      await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
}

export function localIconPath(devName) {
  return `./icons/${devName}.webp`;
}

export function iconFilePath(devName) {
  return join(ICONS_DIR, `${devName}.webp`);
}

const CDN_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Referer: 'https://paldb.cc/',
  Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
};

const FALLBACK_ICON_BASE = 'https://cdn.paldb.cc/image/Pal/Texture/UI/Main_Menu';

async function downloadIcon(url, destPath) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(20000),
    headers: CDN_HEADERS,
  });
  if (!res.ok) throw new Error(`${res.status}`);
  writeFileSync(destPath, Buffer.from(await res.arrayBuffer()));
}

function fallbackIconUrl(devName) {
  return `${FALLBACK_ICON_BASE}/T_${devName}_icon_normal.webp`;
}

function yakushimaIconUrl(devName) {
  return `https://cdn.paldb.cc/image/Pal/Texture/PalIcon/Normal/Yakushima/T_${devName}_icon_normal.webp`;
}

function primaryIconUrl(devName) {
  return `https://cdn.paldb.cc/image/Pal/Texture/PalIcon/Normal/T_${devName}_icon_normal.webp`;
}

function iconCandidateUrls(pal) {
  const candidates = [
    pal.iconUrl?.startsWith('http') ? pal.iconUrl : null,
    primaryIconUrl(pal.devName),
    yakushimaIconUrl(pal.devName),
    fallbackIconUrl(pal.devName),
  ];
  if (pal.devName.startsWith('Yakushima')) {
    candidates.unshift(yakushimaIconUrl(pal.devName));
  }
  return [...new Set(candidates.filter(Boolean))];
}

async function downloadIconWithRetry(url, destPath, attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      await downloadIcon(url, destPath);
      return;
    } catch (err) {
      lastError = err;
      await new Promise((resolve) => setTimeout(resolve, 300 * (i + 1)));
    }
  }
  throw lastError;
}

/**
 * @param {Array<{ devName: string, iconUrl: string }>} pals
 * @param {{ force?: boolean }} options
 */
export async function mirrorPalIcons(pals, { force = false } = {}) {
  mkdirSync(ICONS_DIR, { recursive: true });

  let downloaded = 0;
  let cached = 0;
  let failed = 0;

  await mapConcurrent(pals, async (pal) => {
    const dest = iconFilePath(pal.devName);

    if (!force && existsSync(dest)) {
      cached++;
      pal.iconUrl = localIconPath(pal.devName);
      return;
    }

    const urls = iconCandidateUrls(pal);

    for (const url of urls) {
      try {
        await downloadIconWithRetry(url, dest);
        downloaded++;
        pal.iconUrl = localIconPath(pal.devName);
        await new Promise((resolve) => setTimeout(resolve, 80));
        return;
      } catch {
        // try next URL
      }
    }

    failed++;
    console.warn(`  Icon failed for ${pal.devName}`);
    if (existsSync(dest)) {
      pal.iconUrl = localIconPath(pal.devName);
    }
  }, 2);

  console.log(`  Icons: ${downloaded} downloaded, ${cached} cached, ${failed} failed`);
  return { downloaded, cached, failed };
}
