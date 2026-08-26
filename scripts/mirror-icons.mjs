/**
 * 将 breeding-data.json 中的 CDN 图标镜像到 public/icons/，并改写为本地路径。
 * 运行: node scripts/mirror-icons.mjs [--force]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mirrorPalIcons } from './lib/mirror-icons.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_PATH = join(__dirname, '..', 'src', 'data', 'breeding-data.json');
const force = process.argv.includes('--force');

async function main() {
  const data = JSON.parse(readFileSync(DATA_PATH, 'utf-8'));
  console.log(`Mirroring icons for ${data.pals.length} pals...`);
  await mirrorPalIcons(data.pals, { force });
  writeFileSync(DATA_PATH, JSON.stringify(data, null, 2), 'utf-8');
  console.log(`Updated ${DATA_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
