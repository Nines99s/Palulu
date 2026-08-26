import type { BreedingContext } from './breeding';
import type { BreedingChain, BreedingPair, BreedingStep, Pal } from '../types/breeding';

export const TREE_MAX_DEPTH = 6;

export type TreeTransferRole = 'start' | 'lineage' | 'mate' | 'goal';

export interface BreedingTreeNode {
  id: string;
  pal: Pal;
  /** 标记为尚未拥有的素材 */
  missing: boolean;
  /** 当前选用的得到该节点的配种方案 */
  selectedPair: BreedingPair | null;
  parentLeft: BreedingTreeNode | null;
  parentRight: BreedingTreeNode | null;
  /** 词条传递路径上的角色（仅 transfer 模式） */
  transferRole?: TreeTransferRole;
}

let nextNodeId = 1;

export function createLeafNode(
  pal: Pal,
  missing = false,
  transferRole?: TreeTransferRole,
): BreedingTreeNode {
  return {
    id: `tn-${nextNodeId++}`,
    pal,
    missing,
    selectedPair: null,
    parentLeft: null,
    parentRight: null,
    transferRole,
  };
}

export function resetTreeNodeIds() {
  nextNodeId = 1;
}

/** 优先特殊组合，其次同种，再次公式；尽量避开祖先环 */
export function pickDefaultPair(
  pairs: BreedingPair[],
  ancestorDevNames: Set<string>,
): BreedingPair | null {
  return scoreAndPickPair(pairs, ancestorDevNames, { preferFormula: false });
}

/** 素材反向展开：优先公式配种，特殊组合作为备选 */
export function pickDefaultPairForMaterial(
  pairs: BreedingPair[],
  ancestorDevNames: Set<string>,
): BreedingPair | null {
  return scoreAndPickPair(pairs, ancestorDevNames, { preferFormula: true });
}

function scoreAndPickPair(
  pairs: BreedingPair[],
  ancestorDevNames: Set<string>,
  opts: { preferFormula: boolean },
): BreedingPair | null {
  if (pairs.length === 0) return null;

  const scored = pairs.map((pair) => {
    const aIn = ancestorDevNames.has(pair.parentA.devName);
    const bIn = ancestorDevNames.has(pair.parentB.devName);
    const cyclePenalty = (aIn ? 40 : 0) + (bIn ? 40 : 0);
    const uniqueScore = pair.isUnique ? (opts.preferFormula ? 15 : 0) : opts.preferFormula ? 0 : 10;
    const sameScore =
      pair.parentA.devName === pair.parentB.devName && !pair.isUnique ? (opts.preferFormula ? 8 : 5) : 0;
    return { pair, score: cyclePenalty + uniqueScore + sameScore };
  });

  scored.sort((a, b) => a.score - b.score);
  return scored[0]?.pair ?? null;
}

/** 是否只能通过自交（父母为同一只帕鲁）获得 */
export function isSelfBreedOnly(pairs: BreedingPair[]): boolean {
  return pairs.length > 0 && pairs.every((p) => p.parentA.devName === p.parentB.devName);
}

export function collapseNodeExpansion(node: BreedingTreeNode): BreedingTreeNode {
  return {
    ...node,
    missing: false,
    selectedPair: null,
    parentLeft: null,
    parentRight: null,
  };
}

export function applyPairToNode(
  node: BreedingTreeNode,
  pair: BreedingPair,
): BreedingTreeNode {
  return {
    ...node,
    selectedPair: pair,
    parentLeft: createLeafNode(pair.parentA),
    parentRight: createLeafNode(pair.parentB),
  };
}

export function updateTreeNode(
  root: BreedingTreeNode,
  nodeId: string,
  updater: (node: BreedingTreeNode) => BreedingTreeNode,
): BreedingTreeNode {
  if (root.id === nodeId) return updater(root);

  let changed = false;
  let parentLeft = root.parentLeft;
  let parentRight = root.parentRight;

  if (parentLeft) {
    const next = updateTreeNode(parentLeft, nodeId, updater);
    if (next !== parentLeft) {
      parentLeft = next;
      changed = true;
    }
  }
  if (parentRight) {
    const next = updateTreeNode(parentRight, nodeId, updater);
    if (next !== parentRight) {
      parentRight = next;
      changed = true;
    }
  }

  if (!changed) return root;
  return { ...root, parentLeft, parentRight };
}

export function findTreeNode(
  root: BreedingTreeNode,
  nodeId: string,
): BreedingTreeNode | null {
  if (root.id === nodeId) return root;
  return (
    (root.parentLeft && findTreeNode(root.parentLeft, nodeId)) ||
    (root.parentRight && findTreeNode(root.parentRight, nodeId)) ||
    null
  );
}

export function collectAncestorDevNames(
  root: BreedingTreeNode,
  targetId: string,
  path: string[] = [],
): Set<string> | null {
  if (root.id === targetId) return new Set(path);
  const nextPath = [...path, root.pal.devName];
  if (root.parentLeft) {
    const found = collectAncestorDevNames(root.parentLeft, targetId, nextPath);
    if (found) return found;
  }
  if (root.parentRight) {
    const found = collectAncestorDevNames(root.parentRight, targetId, nextPath);
    if (found) return found;
  }
  return null;
}

export function getNodeDepth(
  root: BreedingTreeNode,
  targetId: string,
  depth = 0,
): number | null {
  if (root.id === targetId) return depth;
  if (root.parentLeft) {
    const d = getNodeDepth(root.parentLeft, targetId, depth + 1);
    if (d !== null) return d;
  }
  if (root.parentRight) {
    const d = getNodeDepth(root.parentRight, targetId, depth + 1);
    if (d !== null) return d;
  }
  return null;
}

export function createRootWithDefaultPair(
  target: Pal,
  pairs: BreedingPair[],
): BreedingTreeNode {
  resetTreeNodeIds();
  const root = createLeafNode(target);
  if (isSelfBreedOnly(pairs)) return root;
  const pair = pickDefaultPair(pairs, new Set());
  if (!pair) return root;
  return applyPairToNode(root, pair);
}

function stepToPair(step: BreedingStep): BreedingPair {
  return {
    parentA: step.lineage,
    parentB: step.mate,
    isUnique: step.method === 'unique',
  };
}

/**
 * 将链路查询结果转为树：左支为词条载体传承，右支为每步配种素材。
 */
export function chainToTree(chain: BreedingChain): BreedingTreeNode {
  resetTreeNodeIds();
  if (chain.steps.length === 0) {
    throw new Error('empty chain');
  }

  let lineageBranch: BreedingTreeNode = createLeafNode(
    chain.steps[0].lineage,
    false,
    'start',
  );

  let current: BreedingTreeNode | null = null;
  for (let i = 0; i < chain.steps.length; i++) {
    const step = chain.steps[i];
    const isLast = i === chain.steps.length - 1;
    const mateNode = createLeafNode(step.mate, false, 'mate');
    const childNode = createLeafNode(
      step.child,
      false,
      isLast ? 'goal' : 'lineage',
    );
    childNode.selectedPair = stepToPair(step);
    childNode.parentLeft = lineageBranch;
    childNode.parentRight = mateNode;
    lineageBranch = childNode;
    current = childNode;
  }

  return current!;
}

/**
 * 词条传递：固定左支传承载体，只替换配种素材（右支）。
 */
export function replaceMateKeepingLineage(
  root: BreedingTreeNode,
  nodeId: string,
  mate: Pal,
  isUnique: boolean,
): BreedingTreeNode {
  return updateTreeNode(root, nodeId, (node) => {
    if (!node.parentLeft) {
      return applyPairToNode(node, {
        parentA: node.pal,
        parentB: mate,
        isUnique,
      });
    }
    return {
      ...node,
      selectedPair: {
        parentA: node.parentLeft.pal,
        parentB: mate,
        isUnique,
      },
      parentRight: createLeafNode(mate, false, 'mate'),
    };
  });
}

/**
 * 标记未拥有后自动展开一层配种父母；取消标记时收起该节点展开的分支。
 */
export function markNodeMissing(
  root: BreedingTreeNode,
  nodeId: string,
  missing: boolean,
  getPairs: (pal: Pal) => BreedingPair[],
): BreedingTreeNode {
  return updateTreeNode(root, nodeId, (node) => {
    if (node.transferRole === 'start') {
      return { ...node, missing: false };
    }

    if (!missing) {
      return collapseNodeExpansion(node);
    }

    let next: BreedingTreeNode = { ...node, missing: true };
    if (next.selectedPair) return next;

    const depth = getNodeDepth(root, nodeId) ?? 0;
    if (depth >= TREE_MAX_DEPTH) return next;

    const ancestors = collectAncestorDevNames(root, nodeId) ?? new Set<string>();
    ancestors.add(next.pal.devName);

    const pairs = getPairs(next.pal);
    if (isSelfBreedOnly(pairs)) return next;

    const pair = pickDefaultPairForMaterial(pairs, ancestors);
    if (!pair) return next;

    const expanded = applyPairToNode(next, pair);
    if (expanded.parentLeft) {
      expanded.parentLeft = { ...expanded.parentLeft, transferRole: undefined };
    }
    if (expanded.parentRight) {
      expanded.parentRight = { ...expanded.parentRight, transferRole: undefined };
    }
    return expanded;
  });
}

export function replaceNodePair(
  root: BreedingTreeNode,
  nodeId: string,
  pair: BreedingPair,
): BreedingTreeNode {
  return updateTreeNode(root, nodeId, (node) => {
    const expanded = applyPairToNode(node, pair);
    if (expanded.parentLeft) {
      expanded.parentLeft = { ...expanded.parentLeft, transferRole: undefined };
    }
    if (expanded.parentRight) {
      expanded.parentRight = { ...expanded.parentRight, transferRole: undefined };
    }
    return expanded;
  });
}

export function countMissingLeaves(node: BreedingTreeNode): number {
  if (!node.parentLeft && !node.parentRight) {
    return node.missing ? 1 : 0;
  }
  return (
    (node.parentLeft ? countMissingLeaves(node.parentLeft) : 0) +
    (node.parentRight ? countMissingLeaves(node.parentRight) : 0)
  );
}

export function countExpandedNodes(node: BreedingTreeNode): number {
  let n = node.selectedPair ? 1 : 0;
  if (node.parentLeft) n += countExpandedNodes(node.parentLeft);
  if (node.parentRight) n += countExpandedNodes(node.parentRight);
  return n;
}

export function getPairsCached(
  cache: Map<string, BreedingPair[]>,
  ctx: BreedingContext,
  pal: Pal,
  fixedParent?: Pal,
): BreedingPair[] {
  const key = fixedParent ? `${pal.devName}|${fixedParent.devName}` : pal.devName;
  const cached = cache.get(key);
  if (cached) return cached;
  const pairs = ctx.findPairs(pal, fixedParent);
  cache.set(key, pairs);
  return pairs;
}
