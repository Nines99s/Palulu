import type { BreedingChain, BreedingStep, Pal } from '../types/breeding';
import type { BreedEdge } from './breeding';
import type { ChainOwnershipFilter } from './chainFilter';

export type ChainOrder = 'materials' | 'steps';

export interface ChainOptions {
  owned?: ReadonlySet<string>;
  filter?: ChainOwnershipFilter;
  order?: ChainOrder;
}

export interface ChainResult {
  chains: BreedingChain[];
  truncated: boolean;
  incomplete: boolean;
}

// Exact-length suffixes ignore path history. They may retain impossible paths,
// but never eliminate a valid detour or two paths arriving at the same child.
interface Suffix {
  edges: BreedEdge[];
  withSelected: BreedEdge[];
  stocked: BreedEdge[];
  byMate?: Map<string, BreedEdge[]>;
}

// When the budget is exhausted only inventory and previously requested species
// can be used. Index on demand rather than rescanning up to 297 mates per prefix.
function reusable(suffix: Suffix, missing: Set<string>) {
  if (!missing.size) return suffix.stocked;
  if (suffix.edges.length < 10) return suffix.edges;
  if (!suffix.byMate) {
    suffix.byMate = new Map();
    for (const edge of suffix.edges) {
      const id = edge.mate.devName;
      const list = suffix.byMate.get(id);
      if (list) list.push(edge);
      else suffix.byMate.set(id, [edge]);
    }
  }
  const matches = suffix.stocked.slice();
  for (const id of missing) {
    const list = suffix.byMate.get(id);
    if (list) matches.push(...list);
  }
  return matches;
}

export function findBreedingChains(
  start: Pal,
  goal: Pal,
  graph: Map<string, BreedEdge[]>,
  maxSteps = 5,
  maxResults = 80,
  options: ChainOptions = {},
): ChainResult {
  const { owned = new Set<string>(), filter = 'all', order = 'steps' } = options;
  const result: ChainResult = { chains: [], truncated: false, incomplete: false };
  const { chains } = result;
  const from = start.devName;
  const to = goal.devName;
  const strict = filter === 'fully_owned';
  const requireSelected = filter === 'uses_owned';
  if (from === to || (requireSelected && !owned.size)) return result;
  const inStock = (id: string) => id === from || owned.has(id);
  const selected = (id: string) => id !== from && owned.has(id);
  const layers: Map<string, Suffix>[] = [new Map()];
  const path: BreedingStep[] = [];
  const visited = new Set([from]);
  const missing = new Set<string>();

  function prepare(depth: number) {
    while (layers.length <= depth) {
      const prev = layers[layers.length - 1];
      const next = new Map<string, Suffix>();
      for (const [id, edges] of graph) {
        if (id === to) continue;
        const suffix: Suffix = { edges: [], withSelected: [], stocked: [] };
        for (const edge of edges) {
          const child = edge.child.devName;
          const mate = edge.mate.devName;
          if (child === id || child === from || (mate === to && !owned.has(to))) continue;
          if (strict && !inStock(mate)) continue;
          if (layers.length === 1 ? child !== to : !prev.has(child)) continue;
          suffix.edges.push(edge);
          if (inStock(mate)) suffix.stocked.push(edge);
          if (requireSelected && (selected(mate) || prev.get(child)?.withSelected.length)) {
            suffix.withSelected.push(edge);
          }
        }
        if (suffix.edges.length) next.set(id, suffix);
      }
      layers.push(next);
    }
  }

  // Search in lexicographic cost order. A species costs one only on its first use.
  // Count an extra complete match before claiming there are more than maxResults.
  let visits = 0;
  function walk(current: Pal, left: number, budget: number, needsSelected: boolean): boolean {
    const suffix = layers[left].get(current.devName);
    if (!suffix || budget > left || (needsSelected && !suffix.withSelected.length)) return false;
    const edges = !budget ? reusable(suffix, missing)
      : needsSelected ? suffix.withSelected : suffix.edges;
    for (const edge of edges) {
      if (++visits > 4_000_000) {
        result.incomplete = true;
        return true;
      }
      const child = edge.child.devName;
      if (visited.has(child)) continue;
      const mate = edge.mate.devName;
      const costs = !inStock(mate) && !missing.has(mate);
      const rest = budget - Number(costs);
      if (rest < 0 || rest >= left) continue;
      const pending = needsSelected && !selected(mate);
      if (pending && (left === 1 || !layers[left - 1].get(child)?.withSelected.length)) continue;
      if (costs) missing.add(mate);
      visited.add(child);
      path.push({ lineage: current, ...edge });
      if (left === 1) {
        if (chains.length === maxResults) {
          result.truncated = true;
          return true;
        }
        const mates = new Map(path.map((s) => [s.mate.devName, s.mate]));
        chains.push({ steps: path.slice(), length: path.length, requiredMates: [...mates.values()] });
      } else if (walk(edge.child, left - 1, rest, pending)) return true;
      path.pop();
      visited.delete(child);
      if (costs) missing.delete(mate);
    }
    return false;
  }

  const costs: [number, number][] = [];
  for (let depth = 1; depth <= maxSteps; depth++) {
    for (let count = 0; count <= (strict ? 0 : depth); count++) costs.push([depth, count]);
  }
  if (order === 'materials') costs.sort(([a, x], [b, y]) => x - y || a - b);
  for (const [depth, count] of costs) {
    prepare(depth);
    if (walk(start, depth, count, requireSelected)) break;
  }
  return result;
}
