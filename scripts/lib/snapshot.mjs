import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { parseBreedingPage, workPages } from './paldb-tables.mjs';
import { normalizeButcherDropFields } from '../fetch-butcher-drops.mjs';

const source = (name) => new URL('../sources/' + name, import.meta.url);
export const output = new URL('../../src/data/breeding-data.json', import.meta.url);
export const lock = JSON.parse(readFileSync(source('data-lock.json')));
export const hash = (s) => createHash('sha256').update(s.replaceAll('\r\n', '\n')).digest('hex');
function read(name) {
  const value = readFileSync(source(name), 'utf8');
  assert.equal(hash(value), lock.hashes[name], 'Unreviewed change: ' + name);
  return value;
}
export const reference = JSON.parse(read('paldb-reviewed.json'));

const currentReference = reference;
export function buildSnapshot(reference = currentReference, dataVersion = lock.dataVersion) {
  const catalog = JSON.parse(read('catalog-1.0.json'));
  const items = JSON.parse(read('paldb-work-suitability.json'));
  const en = parseBreedingPage(read('breeding-farm-paldb-en.html'));
  const cn = parseBreedingPage(read('breeding-farm-paldb.html'));
  const ids = Object.keys(catalog);
  assert.equal(en.species.size, ids.length);
  assert.equal(cn.species.size, ids.length);
  assert.deepEqual(en.rules, cn.rules, 'Check localized special rules');
  assert.deepEqual(en.excluded, cn.excluded);
  const active = new Set(reference.mates);
  const explicit = en.rules.filter((r) => [r.parentA, r.parentB, r.child].every((id) => active.has(id)));
  const cross = explicit.filter((r) => r.type === 'unique');
  const specialChildren = new Set(cross.map((r) => r.child));
  const ignore = new Set(reference.ignored);
  const pals = ids.map((devName) => {
    const base = catalog[devName];
    const row = en.species.get(devName);
    const localized = cn.species.get(devName);
    assert(row && localized && row.rank === localized.rank && row.mutation === localized.mutation, devName);
    const workSuitability = {};
    for (const field of Object.values(workPages)) {
      workSuitability[field] = reference.work[field][devName] ?? 0;
    }
    workSuitability.oil_extraction = 0;
    const workStatus = Object.values(workSuitability).some(Boolean) ? 'listed' : 'unknown';
    const raw = items[devName];
    assert(raw, 'Missing drop data ' + devName);
    const { normalButcherDrops, bossButcherDrops } = normalizeButcherDropFields(raw);
    const canParent = active.has(devName);
    // Verified for this snapshot against calculator rows. Mutation is a separate property.
    const formulaEligible = canParent && !ignore.has(devName) && !specialChildren.has(devName);
    return {
      devName, index: base.index, nameEn: row.name, elements: base.elements,
      iconUrl: './icons/' + devName + '.webp', indexOrder: base.indexOrder,
      workSuitability, workStatus,
      ...(raw.farmDrops?.length ? { farmDrops: raw.farmDrops } : {}),
      normalButcherDrops, ...(bossButcherDrops.length ? { bossButcherDrops } : {}),
      nameZh: localized.name, combiRank: row.rank, sortOrder: base.sortOrder,
      mutation: row.mutation, formulaEligible, canParent, canBeChild: canParent,
    };
  });
  const uniqueBreeds = cross.map((rule) => ({
    ...rule, ruleId: [rule.parentA, rule.sexA ?? '*', rule.parentB, rule.sexB ?? '*', rule.child].join('/'),
  }));
  return {
    meta: {
      version: '1.0', dataVersion, generatedAt: reference.retrieved,
      sources: ['PalDB Breed Combi / Breed Unique (1.0, EN + CN)',
        'PalDB calculator / iv_cn / work tables (reviewed subset ' + reference.retrieved + ')',
        'Palulu ' + lock.baseline.commit.slice(0, 7) + ' (catalog, elements, drops)'],
      formula: 'Math.floor((parentA.combiRank + parentB.combiRank + 1) / 2)',
      palCount: pals.length, breedableCount: active.size,
      formulaEligibleCount: pals.filter((p) => p.formulaEligible).length,
      uniqueBreedCount: uniqueBreeds.length, sameSpeciesCount: active.size,
      excludedRules: [...en.excluded, ...en.rules.filter((r) => !explicit.includes(r))
        .map((r) => ({ ...r, reason: 'outsideCalculator' }))],
      explicitSameSpeciesCount: explicit.length - cross.length,
    },
    pals, uniqueBreeds,
  };
}

export function validate(data, reference = currentReference) {
  const { meta, pals, uniqueBreeds } = data;
  const active = new Set(reference.mates);
  const byId = new Map(pals.map((p) => [p.devName, p]));
  assert.equal(byId.size, 299);
  assert.equal(pals.length, byId.size);
  assert.equal(active.size, 297);
  assert.equal(new Set(pals.map((p) => p.sortOrder)).size, pals.length);
  assert.equal(uniqueBreeds.length, 136);
  assert.equal(meta.explicitSameSpeciesCount + meta.excludedRules.length + uniqueBreeds.length, 164);
  for (const p of pals) {
    assert(p.nameZh && p.nameEn && p.canParent === active.has(p.devName) && p.canBeChild === p.canParent);
    assert.equal(p.canParent, !reference.excluded.includes(p.devName));
    assert(existsSync(new URL('../../public/' + p.iconUrl, import.meta.url)), p.iconUrl);
    for (const k of Object.values(workPages)) {
      const level = p.workSuitability[k];
      assert(Number.isInteger(level) && level >= 0 && level <= 10, p.devName + '/' + k);
    }
    if (p.workStatus === 'unknown') assert(reference.excluded.includes(p.devName), p.devName);
  }
  for (const field of Object.values(workPages)) {
    const count = pals.filter((p) => p.workSuitability[field] > 0).length;
    assert(count > 0 && count === Object.keys(reference.work[field]).length, 'Missing work column: ' + field);
  }
  const conditions = new Set();
  for (const r of uniqueBreeds) {
    assert([r.parentA, r.parentB, r.child].every((id) => active.has(id)));
    assert(r.parentA !== r.parentB);
    for (const sex of ['Female', 'Male']) {
      if (r.sexA && r.sexA !== sex) continue;
      const k = [r.parentA + sex, r.parentB + (sex === 'Male' ? 'Female' : 'Male')].sort().join('+');
      assert(!conditions.has(k), 'Overlapping rule ' + k);
      conditions.add(k);
    }
  }
  assert.equal(byId.get('Deer').workSuitability.deforest, 2);
  assert.equal(byId.get('FairyDragon').workSuitability.deforest, 3);
  assert.equal(byId.get('FengyunDeeper').workSuitability.deforest, 3);
  assert.equal(meta.formulaEligibleCount, 183);
  assert.equal(Object.keys(reference.probes).length, 12);
  for (const children of Object.values(reference.probes)) assert.equal(children.length, active.size);
}

export function verifyMap() {
  const map = readFileSync(new URL('../../src/data/map-pois.json', import.meta.url), 'utf8');
  assert.equal(hash(map), lock.baseline.mapSha256, 'Map changed. Review IDs before updating the lock.');
}
