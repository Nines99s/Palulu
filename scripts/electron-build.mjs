/**
 * Windows 下 electron-builder 在项目 release/ 目录可能 EPERM，
 * 先输出到系统临时目录再复制到 release/win-unpacked。
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { platform } from 'node:os';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf-8'));
const exeName = `${pkg.build?.productName ?? pkg.name}.exe`;
const tempOut = join(tmpdir(), 'palu-electron-release');
const finalOut = join(root, 'release', 'win-unpacked');

if (existsSync(tempOut)) {
  rmSync(tempOut, { recursive: true, force: true });
}

const env = {
  ...process.env,
  ELECTRON_MIRROR: process.env.ELECTRON_MIRROR ?? 'https://npmmirror.com/mirrors/electron/',
  ELECTRON_BUILDER_BINARIES_MIRROR:
    process.env.ELECTRON_BUILDER_BINARIES_MIRROR
    ?? 'https://npmmirror.com/mirrors/electron-builder-binaries/',
};

console.log('Packaging Electron app...');
const result = spawnSync(
  'npx',
  ['electron-builder', '--win', `--config.directories.output=${tempOut}`],
  { cwd: root, env, stdio: 'inherit', shell: true },
);

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

const builtDir = join(tempOut, 'win-unpacked');
if (!existsSync(join(builtDir, exeName))) {
  console.error(`${exeName} not found after build.`);
  process.exit(1);
}

mkdirSync(join(root, 'release'), { recursive: true });

if (platform() === 'win32') {
  if (existsSync(finalOut)) {
    rmSync(finalOut, { recursive: true, force: true, maxRetries: 3, retryDelay: 500 });
  }
  mkdirSync(finalOut, { recursive: true });

  const robocopy = spawnSync(
    'robocopy',
    [builtDir, finalOut, '/E', '/R:3', '/W:2', '/NFL', '/NDL', '/NJH', '/NJS'],
    { stdio: 'inherit', shell: true },
  );
  const code = robocopy.status ?? 1;
  if (code >= 8) {
    console.error(`robocopy failed with exit code ${code}`);
    process.exit(code);
  }
} else {
  rmSync(join(root, 'release'), { recursive: true, force: true });
  mkdirSync(join(root, 'release'), { recursive: true });
  cpSync(builtDir, finalOut, { recursive: true });
}

const portableName = `${pkg.build?.productName ?? pkg.name} ${pkg.version}.exe`;
const portableSrc = join(tempOut, portableName);
if (existsSync(portableSrc)) {
  cpSync(portableSrc, join(root, 'release', portableName), { force: true });
  console.log(`Portable: ${join(root, 'release', portableName)}`);
}

console.log(`\nDone. Run: ${join(finalOut, exeName)}`);
