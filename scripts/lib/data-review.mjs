import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual as equal } from 'node:util';
import { workPages } from './paldb-tables.mjs';
import { hash, lock, validate } from './snapshot.mjs';

const queue = JSON.parse(readFileSync(new URL('../sources/review-queue.json', import.meta.url)));
export const encode = (value) => JSON.stringify(value, null, 2) + '\n';
export const digest = (value) => hash(encode(value));
const base = 'https://paldb.cc/';
const probeUrl = (id) => base + 'cn/api/pal_breed_2a?parent2a=' + id;
const iv = base + 'json/iv_cn.json';
const outcomes = (ctx, a, b) => ctx.breedAll(ctx.palByDev.get(a), ctx.palByDev.get(b))
  .map(({ child, method, sexA, sexB, ruleId }) => [child.devName, method, sexA ?? '*', sexB ?? '*', ruleId ?? null]);

export function evidence(data, source, ctx) {
  validate(data, source);
  const observed = new Map();
  for (const [parent, row] of Object.entries(source.probes)) {
    row.forEach((child, index) => {
      const mate = source.mates[index];
      const match = outcomes(ctx, parent, mate).find(([id]) => id === child);
      assert(match, 'Calculator conflict: ' + [parent, mate, child].join('/'));
      if (match[1] === 'formula' && !observed.has(child)) {
        observed.set(child, { url: probeUrl(parent), mate, index });
      }
    });
  }
  assert.equal(observed.size, data.meta.formulaEligibleCount, 'Incomplete coverage of formula children');
  assert(lock.baseline.commit.startsWith(queue.baseline));
  const eligibility = Object.entries(queue.eligibility).map(([id, oldSource]) => {
    const pal = ctx.palByDev.get(id);
    const proof = !pal.canParent ? { excluded: 'outsideCalculator' }
      : source.ignored.includes(id) ? { url: iv, field: 'IgnoreCombi' }
      : data.uniqueBreeds.find((r) => r.child === id)
        ? { specialRule: data.uniqueBreeds.find((r) => r.child === id).ruleId }
        : observed.get(id);
    assert(proof && pal.formulaEligible === observed.has(id), 'Unresolved ' + id);
    return { id, name: pal.nameZh, oldSource, formulaEligible: pal.formulaEligible, proof };
  });
  const overrides = queue.overrides.map(({ a, b, child, source }) => {
    const rows = outcomes(ctx, a, b);
    assert(rows.length === 1 && rows[0][1] === 'formula', 'Recheck override ' + a + '/' + b);
    return { a, b, oldChild: child, source, decision: 'noUniqueRow/useFormula',
      child: rows[0][0], changed: rows[0][0] !== child };
  });
  assert.equal(eligibility.length, 82);
  assert.equal(new Set(overrides.map(({ a, b }) => [a, b].sort().join('/'))).size, 46);
  const workSources = Object.fromEntries(Object.entries(workPages).map(([page, field]) =>
    [field, { url: base + 'cn/' + page, count: Object.keys(source.work[field]).length }]));
  return {
    dataVersion: data.meta.dataVersion, snapshotSha256: digest(data), baseline: lock.baseline.commit,
    sourceHashes: source.references, workSources,
    fields: {
      'nameEn/nameZh/combiRank/mutation/uniqueBreeds': 'breeding-farm-paldb-en.html + breeding-farm-paldb.html / species and rule IDs',
      'sortOrder/index/indexOrder/elements': 'catalog-1.0.json / devName (legacy)',
      'farmDrops/normalButcherDrops/bossButcherDrops': 'paldb-work-suitability.json / devName (legacy, unverified)',
      'canParent/canBeChild': 'calculator / mates',
      formulaEligible: 'mates minus IgnoreCombi and cross-rule children; calculator witnesses',
    },
    samples: source.mates.length * Object.keys(source.probes).length,
    formulaWitnesses: Object.fromEntries(observed),
    eligibility, overrides, isolated: data.meta.excludedRules, outsideCatalog: source.outsideCatalog,
    unknownWork: data.pals.filter((p) => p.workStatus === 'unknown').map((p) => p.devName),
    missingElements: data.pals.filter((p) => !p.elements?.length).map((p) => p.devName),
  };
}

function changes(before, after, prefix = '') {
  const result = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const a = before[key], b = after[key];
    if (equal(a, b)) continue;
    const field = prefix + key;
    if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a)) {
      result.push(...changes(a, b, field + '.'));
    } else result.push({ field, before: a ?? null, after: b ?? null });
  }
  return result;
}

export function compare(oldData, newData, oldCtx, newCtx) {
  const keyed = (rows, key) => Object.fromEntries(rows.map((row) => [row[key], row]));
  const species = changes(keyed(oldData.pals, 'devName'), keyed(newData.pals, 'devName'));
  const rules = changes(keyed(oldData.uniqueBreeds, 'ruleId'), keyed(newData.uniqueBreeds, 'ruleId'));
  const ids = [...new Set([...oldCtx.breedablePals, ...newCtx.breedablePals].map((p) => p.devName))].sort();
  const pairs = [];
  let checked = 0, childrenChanged = 0, methodsChanged = 0;
  const column = (rows, i) => rows.map((row) => row[i]).sort();
  for (const [i, a] of ids.entries()) {
    for (const b of ids.slice(i)) {
      checked++;
      const results = (ctx) => ctx.palByDev.has(a) && ctx.palByDev.has(b) ? outcomes(ctx, a, b) : [];
      const before = results(oldCtx), after = results(newCtx);
      if (equal(before, after)) continue;
      if (!equal(column(before, 0), column(after, 0))) childrenChanged++;
      if (!equal(column(before, 1), column(after, 1))) methodsChanged++;
      pairs.push({ a, b, before, after });
    }
  }
  return { species, rules, checked, childrenChanged, methodsChanged, pairs };
}

export function inspectSource(previous, candidate) {
  const blockers = [];
  for (const field of ['reviewedScope', 'outsideCatalog', 'excluded', 'mates']) {
    if (!equal(previous[field], candidate[field])) blockers.push('Scope changed: ' + field);
  }
  for (const key of ['references', 'probes', 'work']) {
    assert.deepEqual(Object.keys(previous[key]).sort(), Object.keys(candidate[key]).sort(), 'Missing or unexpected ' + key);
  }
  assert.deepEqual(Object.keys(previous).sort(), Object.keys(candidate).sort());
  assert(/^\d{4}-\d{2}-\d{2}$/.test(candidate.retrieved) &&
    new Date(candidate.retrieved).toISOString().startsWith(candidate.retrieved), 'Invalid date');
  if (candidate.retrieved < previous.retrieved) blockers.push('Older source');
  const known = new Set([...previous.mates, ...previous.excluded]);
  assert(candidate.ignored.every((id) => known.has(id)) && new Set(candidate.ignored).size === candidate.ignored.length);
  for (const value of Object.values(candidate.references)) assert.match(value, /^[0-9a-f]{64}$/);
  function check(url, before, after) {
    if (!equal(before, after) && previous.references[url] === candidate.references[url]) {
      blockers.push('Unchanged source hash for changed records: ' + url);
    }
  }
  check(iv, previous.ignored, candidate.ignored);
  for (const id of Object.keys(previous.probes)) check(probeUrl(id), previous.probes[id], candidate.probes[id]);
  for (const [page, field] of Object.entries(workPages)) {
    const oldRows = previous.work[field], rows = candidate.work[field];
    check(base + 'cn/' + page, oldRows, rows);
    if (Object.keys(rows).length < Object.keys(oldRows).length * 0.9) blockers.push('Coverage loss >10%: ' + field);
  }
  const { references, retrieved, ...records } = candidate;
  const delta = changes(Object.fromEntries(Object.keys(records).map((key) => [key, previous[key]])), records);
  return { retrieved, sources: changes(previous.references, references), delta, blockers };
}
