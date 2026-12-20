import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { parseFixedDungeon } from '../scripts/lib/map-input.mjs';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom',
});
after(() => server.close());
const load = (name) => server.ssrLoadModule('/src/lib/' + name + '.ts');
const { indexMap, poiData } = await load('mapCollected');
const { gameToWorld, worldToGameCoords, worldToMapPixel } = await load('mapProject');
const { mergeProfile, commit, storageKey, loadSession, normalize, reviewFavorite } = await load('personalData');
const { createBreedingContext } = await load('breeding');
const { createSinglePairFavorite } = await load('favorites');
const json = (name) => JSON.parse(readFileSync(name, 'utf8'));
const raw = json('src/data/map-pois.json').markers;
const ctx = createBreedingContext(json('src/data/breeding-data.json'));
const get = (id) => ctx.palByDev.get(id);
const pair = JSON.parse(JSON.stringify({ ...createSinglePairFavorite(get('CatMage'), get('FoxMage'), get('FoxMage_Dark'), true), createdAt: 42 }));
const old = (favorites = [], collected = []) => ({ schema: 1, favorites, collected });

test('490 pinned aliases survive full reorder, fresh ordinal IDs and label changes', () => {
  const changed = indexMap(raw.toReversed().map((p, i) => ({ ...p, id: 'new-' + i, label: 'test' })));
  assert.equal(raw.length, 490);
  const byId = new Map(changed.markers.map((m) => [m.id, m]));
  assert.equal(byId.size, 490);
  for (const p of raw) {
    const id = changed.resolve(p.id);
    assert.equal(poiData.resolve(p.id), id);
    const marker = byId.get(id);
    assert.deepEqual([marker.worldX, marker.worldY, marker.category], [p.worldX, p.worldY, p.category]);
    const { x, y } = worldToMapPixel(p.worldX, p.worldY);
    assert(Math.abs(p.mapX - x) <= 0.0051 && Math.abs(p.mapY - y) <= 0.0051);
  }
  assert.throws(() => indexMap([raw[0], raw[0]]), /重复/);
  assert.equal(indexMap([{ ...raw[0], worldX: raw[0].worldX + 1 }]).resolve(raw[0].id), undefined);
  assert.equal(normalize(old([], raw.map((p) => p.id))).collected.length, 490);
});

test('20 captured Enemy Camp ipos controls, invalid coordinates and map boundaries', () => {
  const controls = json('tests/map-controls.json');
  assert.equal(controls.length, 20);
  for (const [i, [type, x, y]] of controls.entries()) {
    const p = raw.find((p) => p.id === 'enemy_camp-' + i);
    assert.equal(p.type, type);
    assert.deepEqual(worldToGameCoords(p.worldX, p.worldY), { x, y });
    assert.deepEqual(gameToWorld(x, y), { worldX: p.worldX, worldY: p.worldY });
  }
  assert.deepEqual(worldToMapPixel(349400, -724400), { x: 0, y: 0 });
  assert.equal(worldToMapPixel(349401, 0), null);
  assert.equal(worldToMapPixel(NaN, 0), null);
});

test('map parser never executes scripts and rejects computed rows', () => {
  assert.deepEqual(parseFixedDungeon('var fixedDungeon=[{"pos":{"X":7}}]; throw Error()'), [{ pos: { X: 7 } }]);
  assert.throws(() => parseFixedDungeon('var fixedDungeon=[run()]'));
  assert.throws(() => parseFixedDungeon('var fixedDungeon=[];var fixedDungeon=[]'));
});

test('legacy favorites, changed conditions, missing species and broken chain step', () => {
  const f = normalize(old([pair])).favorites[0];
  assert.equal(f.savedVersion, '旧版');
  assert.match(reviewFavorite(f, ctx)[0], /性别/);
  assert.deepEqual(reviewFavorite({ ...f, sexA: 'Male', sexB: 'Female' }, ctx), []);
  assert.match(reviewFavorite({ ...f, parentADevName: 'gone' }, ctx)[0], /不可用/);
  assert.match(reviewFavorite({ kind: 'chain', steps: [
    { lineageDevName: 'CatMage', mateDevName: 'CatMage', childDevName: 'CatMage' },
    { lineageDevName: 'CatMage', mateDevName: 'FoxMage', childDevName: 'SheepBall' },
  ] }, ctx)[0], /第 2 步失效/);
  assert.equal(ctx.allSearchIndex.length, 299);
  assert.equal(ctx.palSearchIndex.length, 297);
  assert(ctx.allSearchIndex.includes(ctx.palSearchIndex[0]));
});

test('preview preserves conflicts and unknowns, import is idempotent, rejects foreign maps', () => {
  const base = normalize(old([pair], ['effigy-0']));
  const incoming = normalize(old([{ ...pair, sexA: 'Male' }, { kind: 'chain', steps: null }], ['effigy-1', 'effigy-0', 'gone']));
  const preview = mergeProfile(base, incoming);
  assert.equal(preview.newMarkers, 1);
  assert.equal(preview.conflicts, 1);
  assert.equal(preview.unmatched, 2);
  assert.equal(preview.profile.pending.length, 3);
  assert.equal(preview.profile.favorites[0].sexA, undefined);
  assert.deepEqual(mergeProfile(preview.profile, incoming).profile, preview.profile);
  assert.deepEqual(normalize(JSON.parse(JSON.stringify(preview.profile))), preview.profile);
  assert.throws(() => normalize({ ...base, world: 'another' }));
  assert.throws(() => normalize({ ...base, schema: 3 }));
});

test('damaged, full, stale and inaccessible storage; persisted restore works without touching v1', () => {
  const data = new Map([['palu-map-collected-v1', '["effigy-0"]'], ['palu-favorites-v1', '{damaged']]);
  let full = false;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => { if (full) throw Error('full'); data.set(key, value); },
  } });
  const session = loadSession();
  assert.equal(session.profile.pending.length, 1);
  assert.equal(data.size, 2);
  const next = normalize(old([pair], ['journal-0']));
  full = true;
  assert.match(commit(session, next).error, /保存失败/);
  assert(!data.has(storageKey));
  full = false;
  commit(session, next, session.profile);
  assert.match(commit(session, next).error, /其他页面/);
  const updated = loadSession();
  assert.deepEqual(updated.profile, next);
  commit(updated, updated.previous, updated.profile);
  assert.deepEqual(loadSession().profile, session.profile);
  assert.equal(data.get('palu-favorites-v1'), '{damaged');
  data.set(storageKey, 'broken');
  assert.equal(commit(loadSession(), next).damaged, 'broken');
  assert.equal(data.get(storageKey), 'broken');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw Error('denied'); } });
  assert.match(loadSession().error, /暂停写入/);
});
