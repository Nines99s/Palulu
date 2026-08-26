/**
 * 校验 breeding-data.json 与 Palworld 1.0 数据一致性
 * 运行: node scripts/validate-breeding-data.mjs
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isValidBreedingPower, buildSameSpeciesSupplements } from './lib/paldex-breeding.mjs';
import { loadFormulaIneligibleVariants } from './lib/breeding-ranks.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_PATH = join(__dirname, '..', 'src', 'data', 'breeding-data.json');

function loadJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function hasUnique(data, parentA, parentB, child) {
  const key = [parentA, parentB].sort().join('+');
  return data.uniqueBreeds.some(
    (u) => [u.parentA, u.parentB].sort().join('+') === key && u.child === child,
  );
}

function main() {
  const data = loadJson(DATA_PATH);
  const palsByDev = new Map(data.pals.map((p) => [p.devName, p]));
  const errors = [];
  const warnings = [];

  // 1.0：叶胖达+花丽娜 不应产出百合女王
  if (hasUnique(data, 'GrassPanda', 'FlowerDoll', 'LilyQueen')) {
    errors.push('1.0 removed: GrassPanda+FlowerDoll must NOT produce LilyQueen');
  }

  // 1.0：百合女王仅同种 + 百合女王+冥铠蝎→黑月女王
  if (!hasUnique(data, 'LilyQueen', 'LilyQueen', 'LilyQueen')) {
    errors.push('Missing same-species: LilyQueen+LilyQueen->LilyQueen');
  }
  if (!hasUnique(data, 'LilyQueen', 'DarkScorpion', 'LilyQueen_Dark')) {
    errors.push('Missing unique: LilyQueen+DarkScorpion->LilyQueen_Dark');
  }

  // 1.0 变体（不可公式配种）必须能同种自交，如伊西斯 Horus_Water
  if (!hasUnique(data, 'Horus_Water', 'Horus_Water', 'Horus_Water')) {
    errors.push('Missing same-species: Horus_Water+Horus_Water->Horus_Water (伊西斯)');
  }

  const expectedSameSpecies = buildSameSpeciesSupplements(data.pals);
  const sameSpeciesKeys = new Set(
    data.uniqueBreeds
      .filter((u) => u.type === 'same_species')
      .map((u) => `${u.child}+${u.child}`),
  );
  for (const entry of expectedSameSpecies) {
    const key = `${entry.child}+${entry.child}`;
    if (!sameSpeciesKeys.has(key)) {
      errors.push(`Missing same-species supplement: ${entry.child}+${entry.child}->${entry.child}`);
    }
  }

  const lily = palsByDev.get('LilyQueen');
  if (lily?.formulaEligible) {
    errors.push('LilyQueen should not be formulaEligible');
  }

  for (const pal of data.pals) {
    if (loadFormulaIneligibleVariants().has(pal.devName) && pal.formulaEligible) {
      errors.push(`${pal.devName} is a 1.0 variant and must not be formulaEligible`);
    }
  }

  for (const pal of data.pals) {
    if (pal.canBeChild && !isValidBreedingPower(pal.combiRank)) {
      warnings.push(`${pal.devName} canBeChild but invalid combiRank ${pal.combiRank}`);
    }
  }

  console.log(`Validated ${data.pals.length} pals, ${data.uniqueBreeds.length} unique combos (1.0)`);
  if (warnings.length) {
    console.log(`Warnings (${warnings.length}):`);
    for (const w of warnings.slice(0, 10)) console.log('  -', w);
  }
  if (errors.length) {
    console.error(`Errors (${errors.length}):`);
    for (const e of errors) console.error('  -', e);
    process.exit(1);
  }
  console.log('OK — breeding data matches Palworld 1.0 rules');
}

main();
