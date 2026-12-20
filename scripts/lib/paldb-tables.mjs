import { parse } from 'parse5';
import assert from 'node:assert/strict';

function select(node, tag) {
  const found = [];
  function walk(n) {
    if (n.tagName === tag) found.push(n);
    n.childNodes?.forEach(walk);
  }
  walk(node);
  return found;
}
const attr = (node, name) => node.attrs?.find((a) => a.name === name)?.value;
const text = (node) => node.value ?? (node.childNodes ?? []).map(text).join('').trim();
function tableRows(table, columns) {
  assert(table, 'Missing table');
  const header = select(table, 'th').map(text).map((s) => s === '孵化完成' ? 'Incubation Complete' : s);
  const indices = columns.map((key) => {
    assert.equal(header.filter((h) => h === key).length, 1, 'Missing/duplicate column ' + key);
    return header.indexOf(key);
  });
  const bodies = select(table, 'tbody');
  assert.equal(bodies.length, 1, 'Expected one table body');
  const rows = select(bodies[0], 'tr');
  assert(rows.length > 0, 'Empty table');
  return rows.map((row) => {
    const cells = select(row, 'td');
    return indices.map((index) => {
      assert(cells[index], 'Incomplete row: ' + text(row));
      return cells[index];
    });
  });
}

function idFromLink(link) {
  const code = attr(link, 'data-pal-id');
  const src = attr(select(link, 'img')[0] ?? {}, 'src');
  const iconId = src?.match(/\/T_([^/]+?)_icon_normal\.webp(?:\?.*)?$/)?.[1];
  if (code && iconId) assert.equal(code, iconId, 'Conflicting pal IDs');
  assert(code || iconId, 'Missing pal ID for ' + text(link));
  return code ?? iconId;
}

export function parseBreedingPage(html) {
  const doc = parse(html);
  function section(id, columns) {
    const div = select(doc, 'div').find((d) => attr(d, 'id') === id);
    assert(div, 'Missing ' + id);
    const rows = tableRows(select(div, 'table')[0], columns);
    const declared = text(select(div, 'h5')[0]).match(/\/\s*(\d+)/);
    assert.equal(rows.length, Number(declared?.[1]), id + ' row count');
    return rows;
  }
  const species = new Map();
  for (const [name, power, mutation] of section('BreedCombi', ['name', 'CombiRank', 'Mutation'])) {
    const devName = idFromLink(select(name, 'a')[0]);
    const rank = Number(text(power));
    assert(!species.has(devName) && text(name), 'Invalid species ' + devName);
    assert(Number.isInteger(rank) && rank >= 10 && rank <= 3500, 'Invalid rank ' + devName);
    assert(['', 'Yes', 'No'].includes(text(mutation)), 'Unexpected mutation value');
    species.set(devName, { name: text(name), rank, mutation: text(mutation) === 'Yes' });
  }
  const rules = [], excluded = [];
  for (const [parents, result] of section('BreedUnique', ['parent', 'Incubation Complete'])) {
    const links = select(parents, 'a');
    assert.equal(links.length, 2, 'Expected two parents');
    assert.equal(select(result, 'a').length, 1, 'Expected one child');
    const [parentA, parentB, child] = [...links, select(result, 'a')[0]].map(idFromLink);
    for (const id of [parentA, parentB, child]) assert(species.has(id), 'Unknown ID ' + id);
    const rule = { type: parentA === parentB ? 'same_species' : 'unique', parentA, parentB, child };
    if ([parents, result].some((cell) => select(cell, 'span').some((s) => attr(s, 'class')?.includes('palAlpha')))) {
      excluded.push({ ...rule, reason: 'alpha' });
      continue;
    }
    let current;
    for (const node of parents.childNodes) {
      if (node === links[0]) current = 'sexA';
      if (node === links[1]) current = 'sexB';
      for (const icon of select(node, 'img')) {
        const src = attr(icon, 'src') ?? '';
        if (!src.includes('PanGender')) continue;
        const sex = src.match(/PanGender_(Male|Female)\.webp/)?.[1];
        assert(current && sex && !rule[current], 'Malformed sex marker');
        rule[current] = sex;
      }
    }
    if (rule.sexA || rule.sexB) assert(rule.sexA && rule.sexB && rule.sexA !== rule.sexB);
    rules.push(rule);
  }
  return { species, rules, excluded };
}

export const workPages = {
  Kindling: 'emit_flame', Watering: 'watering', Planting: 'seeding',
  Generating_Electricity: 'generate_electricity', Handiwork: 'handcraft',
  Gathering: 'collection', Lumbering: 'deforest', Mining: 'mining',
  Medicine_Production: 'product_medicine', Cooling: 'cool', Transporting: 'transport',
  Farming: 'monster_farm',
};

export function parseWorkTable(html, page) {
  const doc = parse(html);
  const title = text(select(doc, 'title')[0]);
  assert(title.startsWith(page + ' -'), 'Wrong work page: ' + title);
  const table = select(doc, 'table').find((t) => select(t, 'th').some((h) => text(h) === 'Pal'));
  const levels = {};
  for (const [name, base] of tableRows(table, ['Pal', 'Level'])) {
    const id = idFromLink(select(name, 'a')[0]);
    const level = Number(text(base));
    assert(!Object.hasOwn(levels, id) && Number.isInteger(level) && level > 0 && level <= 10,
      'Bad or duplicate work level: ' + page + '/' + id);
    levels[id] = level;
  }
  return levels;
}

export function parseProbe(html, parent) {
  const outcomes = new Map();
  for (const row of select(parse(html), 'div').filter((d) => attr(d, 'class') === 'col')) {
    const links = select(row, 'a');
    assert.equal(links.length, 3, 'Incomplete calculator result');
    const [a, b, c] = links.map(idFromLink);
    const mate = a === parent ? b : a;
    assert((a === parent || b === parent) && !outcomes.has(mate), 'Inconsistent calculator row ' + a + '/' + b);
    outcomes.set(mate, c);
  }
  assert(outcomes.size, 'Empty calculator response');
  return outcomes;
}
