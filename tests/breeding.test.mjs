import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildSnapshot, output, reference, validate, verifyMap } from '../scripts/lib/snapshot.mjs';
import { parseWorkTable, parseBreedingPage } from '../scripts/lib/paldb-tables.mjs';

// Use an isolated storage stub for server-rendered favorites.
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null } });

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom',
});
after(() => server.close());
const load = (file) => server.ssrLoadModule('/src/' + file);
const { createBreedingContext, resolveUnifiedQuery } = await load('lib/breeding.ts');
const { chainToTree, replaceMateKeepingLineage } = await load('lib/breedingTree.ts');
const { createChainFavorite, favoriteFromPair } = await load('lib/favorites.ts');
const data = JSON.parse(readFileSync(output));
const ctx = createBreedingContext(data);
const get = (id) => ctx.palByDev.get(id);
const cat = get('CatMage'), fox = get('FoxMage');

test('offline rebuild, pinned map, and 164 accounted source rows', () => {
  assert.deepEqual(buildSnapshot(), data);
  validate(data);
  verifyMap();
  assert.equal(data.meta.excludedRules.filter((r) => r.reason === 'alpha').length, 2);
  assert.equal(data.pals.length, 299);
  assert.equal(ctx.breedablePals.length, 297);
  for (const code of reference.excluded) {
    assert(get(code));
    assert.deepEqual(ctx.breedAll(get(code), fox), []);
    assert.deepEqual(ctx.findPairs(get(code)), []);
  }
});

test('work levels, unknown values and missing-column protection', async () => {
  const { filterAndSortWorkPals } = await load('lib/workPalDex.ts');
  const { buildPalSearchIndex } = await load('lib/palSearch.ts');
  const loggers = filterAndSortWorkPals(buildPalSearchIndex(data.pals), '', 'deforest', 'level');
  assert.equal(loggers.length, 64);
  assert.equal(loggers[0].workSuitability.deforest, 8);
  for (const [key, level] of [['Deer', 2], ['FengyunDeeper', 3], ['FairyDragon', 3]]) {
    assert.equal(loggers.find((p) => p.devName === key)?.workSuitability.deforest, level);
  }
  assert.equal(get('KingWhale').workStatus, 'unknown');
  const bad = structuredClone(data);
  for (const pal of bad.pals) pal.workSuitability.deforest = 0;
  assert.throws(() => validate(bad), /deforest/);
  const page = '<title>Lumbering - PalDB</title><table><thead><tr><th>Pal<th>Level<th>4 Level' +
    '<tbody><tr><td><a data-pal-id="Deer">鹿</a><td>2<td>6</table>';
  assert.deepEqual(parseWorkTable(page, 'Lumbering'), { Deer: 2 });
  assert.throws(() => parseWorkTable(page.replace('<th>Level', '<th>Power'), 'Lumbering'));
});

test('mutation does not grant formula eligibility, invalid headers fail closed', () => {
  const html = readFileSync('scripts/sources/breeding-farm-paldb-en.html', 'utf8');
  assert.throws(() => parseBreedingPage(html.replace('>Mutation</th>', '>Other</th>')), /Mutation/);
  assert.equal(get('Horus_Water').formulaEligible, false);
  assert.equal(get('WingGolem').formulaEligible, true);
  assert.equal(get('YakushimaMonster001').formulaEligible, false);
  assert(data.pals.some((p) => p.mutation && !p.formulaEligible));
  assert(data.pals.some((p) => !p.mutation && p.formulaEligible));
});

test('3,564 calculator probes, all 183 formula children observed', () => {
  const observed = new Set();
  let checked = 0;
  for (const [a, expected] of Object.entries(reference.probes)) {
    expected.forEach((child, i) => {
      const b = reference.mates[i];
      const match = ctx.breedAll(get(a), get(b)).find((r) => r.child.devName === child);
      assert(match, a + '+' + b + ' should include ' + child);
      if (match.method === 'formula') observed.add(child);
      checked++;
    });
  }
  assert.equal(checked, 3564);
  assert.equal(observed.size, 183);
  assert.deepEqual(observed, new Set(data.pals.filter((p) => p.formulaEligible).map((p) => p.devName)));
});

test('both sex conditions, swapped inputs, C filter, reverse search, tree and favorites', () => {
  assert.equal(ctx.breed(cat, fox), null);
  assert.equal(ctx.breedAll(cat, fox).length, 2);
  assert.equal(ctx.breedAll(cat, fox, 'Male', 'Male').length, 0);
  for (const [sexA, sexB, c] of [['Male', 'Female', 'FoxMage_Dark'], ['Female', 'Male', 'CatMage_Fire']]) {
    const child = get(c);
    assert.equal(ctx.breed(cat, fox, sexA)?.child, child);
    assert.equal(ctx.breed(fox, cat, sexB, sexA)?.child, child);
    assert.equal(ctx.breed(cat, fox, undefined, sexB)?.child, child);
    assert.equal(resolveUnifiedQuery(cat, fox, child, ctx).mismatch, false);
    assert.equal(resolveUnifiedQuery(cat, fox, child, ctx, sexB).mismatch, true);
    const pair = ctx.findPairs(child, fox).find((p) => p.parentB === cat);
    assert.equal(pair.sexA, sexB);
    assert.equal(favoriteFromPair(pair, child).sexB, sexA);
    const chain = ctx.findChains(fox, child, 1).chains.find((r) => r.steps[0].mate === cat);
    assert.equal(chain.steps[0].sexA, sexB);
    const tree = chainToTree(chain);
    assert.equal(tree.selectedPair.sexA, sexB);
    assert.equal(replaceMateKeepingLineage(tree, tree.id, pair).selectedPair.sexB, sexA);
    assert.equal(createChainFavorite(fox, child, chain).steps[0].ruleId, pair.ruleId);
  }
});

test('all 44,253 unordered pairs agree in forward, reverse, and graph views', () => {
  const pals = ctx.breedablePals;
  let pairs = 0, outcomes = 0, reverse = 0;
  const key = (a, b, r) => [a.devName, b.devName, r.child.devName, r.sexA, r.sexB, r.ruleId].join('/');
  const seen = new Set();
  for (const [i, a] of pals.entries()) {
    for (const b of pals.slice(i)) {
      const rows = ctx.breedAll(a, b);
      assert(rows.length > 0);
      if (a === b) assert.equal(rows[0].child, a);
      const swap = ctx.breedAll(b, a);
      assert.equal(swap.length, rows.length);
      for (const r of rows) {
        assert(swap.some((x) => x.child === r.child && x.sexA === r.sexB && x.sexB === r.sexA));
        seen.add(key(a, b, r));
        outcomes++;
      }
      pairs++;
    }
  }
  for (const child of pals) {
    for (const p of ctx.findPairs(child)) {
      assert(seen.delete(key(p.parentA, p.parentB, { ...p, child })));
      reverse++;
    }
    for (const edge of ctx.forwardEdges.get(child.devName)) {
      assert(ctx.breedAll(child, edge.mate).some((r) => key(child, edge.mate, r) === key(child, edge.mate, edge)));
    }
  }
  assert.equal(pairs, 44253);
  assert.equal(outcomes, pairs + 1);
  assert.equal(seen.size, 0);
  assert.equal(reverse, outcomes);
});

test('old false positives and real cross-species rules', () => {
  assert.notEqual(ctx.breed(get('GrassPanda'), get('FlowerDoll')).child, get('LilyQueen'));
  assert.equal(ctx.breed(get('LilyQueen'), get('DarkScorpion')).child, get('LilyQueen_Dark'));
  assert.equal(ctx.breed(get('Horus_Water'), get('Horus_Water')).child, get('Horus_Water'));
  assert.equal(ctx.breed(get('BluePlatypus'), get('BlackPuppy_Ice')).child, get('LazyCatfish'));
  assert.equal(ctx.breed(get('BluePlatypus'), get('LavaGirl')).child, get('BluePlatypus_Fire'));
  assert.equal(ctx.breed(get('CubeTurtle_Neutral'), get('KabukiMan')).child, get('WingGolem'));
});

test('rendered forward and reverse results expose both parent conditions', async () => {
  const { FavoritesProvider } = await load('context/FavoritesContext.tsx');
  const { UnifiedQuery } = await load('components/BreedingQuery.tsx');
  const view = (a, b, c) => renderToStaticMarkup(h(FavoritesProvider, null, h(UnifiedQuery, {
    ctx, parentAId: a, parentBId: b, childId: c,
    onChildChange() {}, onParentAChange() {}, onParentBChange() {},
  })));
  const forward = view('CatMage', 'FoxMage', '');
  assert.match(forward, /暗巫猫♂ × 焰巫狐♀/);
  assert.match(forward, /暗巫猫♀ × 焰巫狐♂/);
  assert.match(forward, /幽巫狐/);
  assert.match(forward, /炽巫猫/);
  assert.match(view('ThunderBird', 'GrassPanda', ''), /1.1 新增塔主帕鲁配方/);
  assert.doesNotMatch(forward, /1.1 新增塔主帕鲁配方/);
  assert.match(view('FoxMage', '', 'FoxMage_Dark'), /焰巫狐♀ × 暗巫猫♂/);
});


// Independent inventory search: enumerate directly with the one-step engine.
// Do not use the planner adjacency list or its suffix/cost pruning.
function referenceDistance(start, target, inventory) {
  const available = [start, ...inventory];
  const visited = new Set([start]);
  let layer = [start];
  for (let depth = 1; depth <= 5; depth++) {
    const next = [];
    for (const pal of layer) {
      for (const mate of available) {
        for (const { child } of ctx.breedAll(pal, mate)) {
          if (child === target) return depth;
          if (!visited.has(child)) {
            visited.add(child);
            next.push(child);
          }
        }
      }
    }
    layer = next;
  }
  return null;
}

function replay(start, goal, chain) {
  let lineage = start;
  const seen = new Set([start]);
  for (const step of chain.steps) {
    assert.equal(step.lineage, lineage);
    assert.equal(ctx.breed(lineage, step.mate, step.sexA, step.sexB)?.child, step.child);
    assert(!seen.has(step.child));
    seen.add(step.child);
    lineage = step.child;
  }
  assert.equal(lineage, goal);
}

test('60 stock searches match an independent BFS for reachability and minimum steps', () => {
  const pals = ctx.breedablePals;
  let found = 0;
  for (let i = 0; i < 60; i++) {
    const start = pals[(i * 37) % pals.length];
    const inventory = Array.from({ length: 2 + i % 4 }, (_, j) => pals[(i * 23 + 13 * j + 7) % pals.length]);
    let goal = pals[(i * 79 + 57) % pals.length];
    if (i % 2 === 0) {
      goal = start;
      for (const mate of inventory) goal = ctx.breedAll(goal, mate)[0].child;
    }
    if (goal === start) goal = get('LilyQueen');
    const owned = new Set(inventory.map((p) => p.devName));
    const result = ctx.findChains(start, goal, 5, { filter: 'fully_owned', owned });
    assert.equal(result.incomplete, false);
    const expected = referenceDistance(start, goal, inventory);
    assert.equal(result.chains[0]?.length ?? null, expected, start.devName + '/' + goal.devName);
    if (expected) found++;
    for (const chain of result.chains) {
      replay(start, goal, chain);
      assert(chain.requiredMates.every((p) => owned.has(p.devName) || p === start));
    }
  }
  assert(found >= 20 && found < 60);
});

test('inventory participates before the 80-result cut; cache isolates input changes', () => {
  const a = get('SheepBall'), c = get('BluePlatypus_Fire');
  const owned = new Set(['Monkey', 'LavaGirl']);
  const opts = { filter: 'fully_owned', owned, order: 'materials' };
  const ready = ctx.findChains(a, c, 5, opts);
  assert.equal(ready.chains[0].length, 2);
  assert.deepEqual(ready.chains[0].steps.map((s) => s.child.devName), ['BluePlatypus', c.devName]);
  assert.equal(ctx.findChains(a, c, 1, opts).chains.length, 0);
  assert.equal(ctx.findChains(a, c, 5, { ...opts, owned: new Set([...owned].reverse()) }), ready);
  owned.delete('LavaGirl');
  assert.equal(ctx.findChains(a, c, 5, opts).chains.length, 0);
  const suggested = ctx.findChains(a, c, 5, { ...opts, filter: 'all' });
  assert.equal(suggested.chains.length, 80);
  assert(suggested.truncated);
  assert.deepEqual(suggested.chains[0].requiredMates.map((p) => p.devName), ['Monkey', 'LavaGirl']);
  const selected = ctx.findChains(a, c, 5, { ...opts, filter: 'uses_owned' });
  assert(selected.chains.length > 0);
  assert(selected.chains.every((chain) => chain.requiredMates.includes(get('Monkey'))));
  assert.equal(ctx.findChains(a, get('LilyQueen')).chains.length, 0);
  assert.equal(ctx.findChains(a, a).chains.length, 0);
});

test('regression: 81st route, detours, same-depth alternatives and exact truncation', async () => {
  const { findBreedingChains } = await load('lib/chainPlanner.ts');
  const [a, via, goal, late, other] = ctx.breedablePals.slice(15, 20);
  const edge = (mate, child) => ({ mate, child, method: 'formula' });
  const graph = new Map([
    [a.devName, [...ctx.breedablePals.slice(50, 130).map((mate) => edge(mate, goal)),
      edge(late, via), edge(other, via), edge(goal, goal)]],
    [via.devName, [edge(late, goal), edge(late, a)]],
  ]);
  const search = (filter, order, limit = 80) => findBreedingChains(a, goal, graph, 5, limit,
    { filter, order, owned: new Set([late.devName]) });
  assert(search('all', 'steps').truncated);
  assert.equal(search('all', 'steps').chains[0].length, 1);
  assert.equal(search('all', 'materials').chains[0].length, 2);
  assert.equal(search('fully_owned', 'steps', 1).truncated, false);
  assert.equal(search('fully_owned', 'steps').chains.length, 1);
  assert.equal(search('uses_owned', 'materials').chains.length, 2);
  assert.equal(search('all', 'steps', 82).chains.length, 82);
  assert.equal(search('all', 'steps', 82).truncated, false);
  assert.equal(search('all', 'steps', 81).truncated, true);
  assert(!search('all', 'steps', 100).chains.some((r) => r.requiredMates.includes(goal)));
  const repeated = findBreedingChains(a, goal, graph, 5, 100).chains.find((r) => r.steps[0].mate === late);
  assert.equal(repeated.requiredMates.length, 1);
});

test('all filters and both recommendations match exhaustive five-step enumeration on a small graph', async () => {
  const { findBreedingChains } = await load('lib/chainPlanner.ts');
  const nodes = ctx.breedablePals.slice(12, 21);
  const graph = new Map(nodes.map((p, i) => [p.devName, [1, 2, 3, 4].map((jump) => ({
    mate: nodes[(i * 2 + jump + 3) % 9], child: nodes[(i + jump) % 9], method: 'formula',
  }))]));
  for (const start of nodes.slice(0, 5)) {
    const goal = nodes[8];
    const inventory = [nodes[2], nodes[5]].filter((p) => p !== start);
    const owned = new Set(inventory.map((p) => p.devName));
    const paths = [];
    function enumerate(path, mates) {
      const current = path.at(-1);
      if (current === goal) {
        const absent = new Set(mates.filter((m) => m !== start && !inventory.includes(m)));
        paths.push({ len: mates.length, need: absent.size, selected: mates.some((m) => inventory.includes(m)) });
        return;
      }
      if (mates.length === 5) return;
      for (const { mate, child } of graph.get(current.devName)) {
        if (mate !== goal && !path.includes(child)) enumerate([...path, child], [...mates, mate]);
      }
    }
    enumerate([start], []);
    for (const filter of ['fully_owned', 'uses_owned', 'all']) {
      for (const order of ['steps', 'materials']) {
        const expected = paths.filter((r) => filter === 'all' ||
          (filter === 'fully_owned' ? r.need === 0 : r.selected))
          .sort((a, b) => order === 'steps' ? a.len - b.len || a.need - b.need : a.need - b.need || a.len - b.len);
        const result = findBreedingChains(start, goal, graph, 5, 80, { owned, filter, order });
        assert.equal(result.incomplete, false);
        assert.equal(result.truncated, expected.length > 80);
        assert.deepEqual(result.chains.map((r) => [r.length, r.requiredMates.filter((m) => m !== start && !inventory.includes(m)).length]),
          expected.slice(0, 80).map((r) => [r.len, r.need]));
      }
    }
  }
});
