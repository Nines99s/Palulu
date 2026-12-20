import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { digest, encode, compare, inspectSource } from '../scripts/lib/data-review.mjs';
import { lock, reference } from '../scripts/lib/snapshot.mjs';
import { archivePath, checkApproval, currentRelease, json, prepare, switchRelease, verifyArchive } from '../scripts/lib/release-store.mjs';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom',
});
after(() => server.close());
const { createBreedingContext: context } = await server.ssrLoadModule('/src/lib/breeding.ts');
const current = currentRelease(context);
const base = json(archivePath('.', lock.dataVersion));

test('active evidence reproduces the release and accounts for every historical decision', () => {
  const { report } = verifyArchive(base, context).bundle;
  assert.equal(report.eligibility.length, 82);
  assert.equal(report.overrides.length, 46);
  assert.equal(report.samples, 3564);
  assert.equal(Object.keys(report.formulaWitnesses).length, 183);
  assert.equal(Object.keys(report.sourceHashes).length, 25);
  assert.deepEqual(report.isolated, current.data.meta.excludedRules);
  if (lock.dataVersion === '1.0-r2') {
    assert.equal(report.eligibility.filter((r) => r.formulaEligible).length, 57);
    assert.equal(report.overrides.filter((r) => r.changed).length, 0);
  }
});

test('incomplete, stale and conflicting evidence cannot be promoted', () => {
  const source = structuredClone(reference);
  delete source.references[Object.keys(source.references)[0]];
  assert.throws(() => inspectSource(reference, source), /references/);
  const lost = structuredClone(reference);
  lost.work.deforest = {};
  const { blockers } = inspectSource(reference, lost);
  assert(blockers.some((x) => x.includes('Coverage loss')));
  assert(blockers.some((x) => x.includes('Unchanged source hash')));
  const conflict = structuredClone(reference);
  Object.values(conflict.probes)[0][0] = 'wrong-child';
  assert.throws(() => prepare(conflict, '1.0-r99', context), /Calculator conflict/);
  const diff = { delta: [1], blockers: [] };
  const approval = { reviewer: 'test', reason: 'fixture', digest: digest(diff) };
  assert.throws(() => checkApproval(approval, { ...diff, delta: [2] }), /digest/);
  assert.throws(() => checkApproval(approval, { ...diff, delta: [] }), /No record/);
  assert.throws(() => checkApproval(approval, { ...diff, blockers }), /blockers/);
  assert.throws(() => checkApproval({ ...approval, reason: '' }, diff), /reason/);
});

test('impact includes sex-specific changes even when unordered children are identical', () => {
  const data = structuredClone(current.data);
  for (const r of data.uniqueBreeds.filter((r) => r.sexA)) [r.sexA, r.sexB] = [r.sexB, r.sexA];
  const diff = compare(current.data, data, current.ctx, context(data));
  assert.equal(diff.checked, 44253);
  assert.equal(diff.pairs.length, 1);
  assert.equal(diff.childrenChanged, 0);
  assert.equal(diff.pairs[0].before.length, 2);
  assert.equal(diff.rules.length, 4);
});

test('isolated publish, regression failure recovery, corrupted archive rejection and rollback', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'palulu-release-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const path of ['data-releases', 'scripts/sources', 'src/data']) mkdirSync(join(root, path), { recursive: true });
  const active = archivePath(root, lock.dataVersion);
  writeFileSync(active, encode(base));
  const files = ['scripts/sources/paldb-reviewed.json', 'src/data/breeding-data.json', 'scripts/sources/data-lock.json'];
  const before = [reference, current.data, lock].map(encode);
  files.forEach((path, i) => writeFileSync(join(root, path), before[i]));
  const read = () => files.map((path) => readFileSync(join(root, path), 'utf8'));

  const candidate = structuredClone(reference);
  const field = candidate.work.emit_flame;
  const id = Object.keys(field)[0];
  field[id] = field[id] === 1 ? 2 : 1;
  candidate.references['https://paldb.cc/cn/Kindling'] = digest(field);
  const next = lock.dataVersion + '1';
  const target = prepare(candidate, next, context);
  const diff = inspectSource(reference, candidate);
  assert.equal(diff.delta.length, 1);
  assert.deepEqual(diff.blockers, []);
  const approval = { digest: digest(diff), reviewer: 'test', reason: 'fixture', previous: digest(base),
    previousVersion: lock.dataVersion, target: digest(target.bundle) };
  checkApproval(approval, diff);
  target.bundle.approval = approval;
  assert.throws(() => switchRelease(root, current, target, () => { throw Error('regression'); }), /regression/);
  assert(read().every((text, i) => text === before[i]));
  switchRelease(root, current, target, () => {
    assert.equal(json(join(root, files[2])).dataVersion, next);
    assert.equal(json(join(root, files[0])).work.emit_flame[id], field[id]);
    assert.equal(digest(json(join(root, files[1]))), digest(target.data));
  });
  const published = verifyArchive(json(archivePath(root, next)), context);
  const restored = { ...current, bundle: base };
  writeFileSync(active, '{}');
  assert.throws(() => switchRelease(root, published, restored, () => {}, true), /previous/);
  writeFileSync(active, encode(base));
  switchRelease(root, published, restored, () => {}, true);
  assert(read().every((text, i) => text === before[i]));
});
