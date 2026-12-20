import { useChainPreferences } from '../lib/chainSession';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react';
import type { BreedingContext } from '../lib/breeding';
import { getDisplayName, conditionLabel } from '../lib/breeding';
import {
  type BreedingTreeNode,
  TREE_MAX_DEPTH,
  chainToTree,
  countExpandedNodes,
  countMissingLeaves,
  createRootWithDefaultPair,
  findTreeNode,
  getNodeDepth,
  getPairsCached,
  isSelfBreedOnly,
  markNodeMissing,
  replaceMateKeepingLineage,
  replaceNodePair,
} from '../lib/breedingTree';
import { filterBreedingPairsByPalSearch } from '../lib/palSearch';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import type { BreedingChain, BreedingPair, BreedingStep, Pal } from '../types/breeding';
import { PalIcon } from './PalIcon';
import { PalSelect } from './PalSelect';

type TreeSubMode = 'transfer' | 'material';

const MAX_CHAIN_CHOICES = 16;

interface TreeQueryProps {
  ctx: BreedingContext;
  startId?: string;
  goalId?: string;
  onStartChange?: (id: string) => void;
  onGoalChange?: (id: string) => void;
}

function MethodBadge({ pair, child }: { pair: BreedingPair; child: Pal }) {
  if (pair.isUnique) {
    return <span className="method-tag method-unique">{conditionLabel(pair.parentA, pair.parentB, pair) || '特殊'}</span>;
  }
  if (pair.parentA.devName === pair.parentB.devName) {
    return <span className="method-tag method-same_species">同种</span>;
  }
  return (
    <span className="method-tag method-formula">
      公式{child.combiRank != null ? ` · Rank ${child.combiRank}` : ''}
    </span>
  );
}

function RoleBadge({ role }: { role?: BreedingTreeNode['transferRole'] }) {
  if (!role) return null;
  const label =
    role === 'start'
      ? '词条起始'
      : role === 'lineage'
        ? '词条载体'
        : role === 'goal'
          ? '目标'
          : role === 'mate'
            ? '配种素材'
            : null;
  if (!label) return null;
  return <span className={`breed-tree-role breed-tree-role-${role}`}>{label}</span>;
}

function FormulaPickerModal({
  child,
  pairs,
  selectedPair,
  ctx,
  title,
  subtitle,
  fixedLineage,
  onSelect,
  onClose,
}: {
  child: Pal;
  pairs: BreedingPair[];
  selectedPair: BreedingPair | null;
  ctx: BreedingContext;
  title: string;
  subtitle?: string;
  /** 固定传承载体时，列表只强调另一方 */
  fixedLineage?: Pal;
  onSelect: (pair: BreedingPair) => void;
  onClose: () => void;
}) {
  const [searchInput, setSearchInput] = useState('');
  const searchQuery = useDebouncedValue(searchInput, 200);

  const filtered = useMemo(
    () => filterBreedingPairsByPalSearch(pairs, ctx.palSearchIndex, searchQuery),
    [pairs, ctx.palSearchIndex, searchQuery],
  );

  const uniqueCount = useMemo(() => pairs.filter((p) => p.isUnique).length, [pairs]);
  const isPending = searchInput.trim() !== searchQuery.trim();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const prev = document.documentElement.classList.contains('drawer-open');
    document.documentElement.classList.add('drawer-open');
    return () => {
      if (!prev) document.documentElement.classList.remove('drawer-open');
    };
  }, []);

  return (
    <div className="confirm-modal-root tree-formula-modal-root" role="dialog" aria-modal="true">
      <button type="button" className="confirm-modal-overlay" aria-label="关闭" onClick={onClose} />
      <div className="tree-formula-modal">
        <div className="tree-formula-modal-header">
          <div className="tree-formula-modal-title">
            <PalIcon pal={child} size={40} />
            <div>
              <h3>{title}</h3>
              <p>
                {subtitle ??
                  `共 ${pairs.length} 种方案${uniqueCount > 0 ? ` · 特殊 ${uniqueCount}` : ''}${
                    filtered.length !== pairs.length ? ` · 筛选 ${filtered.length}` : ''
                  }`}
              </p>
            </div>
          </div>
          <button type="button" className="tree-formula-close" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </div>

        <div className="pair-filter">
          <input
            className="pair-filter-input"
            type="search"
            placeholder="按父母帕鲁搜索（中文 / 拼音 / 编号）"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            autoFocus
          />
          <p className={`pair-filter-pending${isPending ? ' is-visible' : ''}`} aria-hidden={!isPending}>
            筛选中…
          </p>
        </div>

        <div className="tree-formula-list">
          {filtered.length === 0 ? (
            <div className="no-result">无匹配方案</div>
          ) : (
            <ul className="pair-list">
              {filtered.map((pair) => {
                const key = `${pair.parentA.devName}+${pair.parentB.devName}`;
                const isSelected =
                  selectedPair != null &&
                  ((selectedPair.parentA.devName === pair.parentA.devName &&
                    selectedPair.parentB.devName === pair.parentB.devName) ||
                    (selectedPair.parentA.devName === pair.parentB.devName &&
                      selectedPair.parentB.devName === pair.parentA.devName));

                const other = fixedLineage
                  ? pair.parentA.devName === fixedLineage.devName
                    ? pair.parentB
                    : pair.parentB.devName === fixedLineage.devName
                      ? pair.parentA
                      : null
                  : null;

                return (
                  <li key={key}>
                    <button
                      type="button"
                      className={`tree-formula-option${isSelected ? ' is-selected' : ''}`}
                      onClick={() => onSelect(pair)}
                    >
                      {fixedLineage && other ? (
                        <div className="pair-formula-cols">
                          <div className="pair-formula-col">
                            <PalIcon pal={fixedLineage} size={44} showName />
                            <span className="tree-formula-fixed-hint">词条载体（固定）</span>
                          </div>
                          <span className="pair-formula-op">+</span>
                          <div className="pair-formula-col">
                            <PalIcon pal={other} size={44} showName />
                          </div>
                          <span className="pair-formula-op pair-formula-equals">=</span>
                          <div className="pair-formula-col">
                            <PalIcon pal={child} size={36} showName />
                          </div>
                        </div>
                      ) : (
                        <div className="pair-formula-cols">
                          <div className="pair-formula-col">
                            <PalIcon pal={pair.parentA} size={44} showName />
                          </div>
                          <span className="pair-formula-op">+</span>
                          <div className="pair-formula-col">
                            <PalIcon pal={pair.parentB} size={44} showName />
                          </div>
                          <span className="pair-formula-op pair-formula-equals">=</span>
                          <div className="pair-formula-col">
                            <PalIcon pal={child} size={36} showName />
                          </div>
                        </div>
                      )}
                      <div className="pair-formula-meta">
                        <MethodBadge pair={pair} child={child} />
                        {isSelected && <span className="tree-formula-current">当前</span>}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function TreeNodeView({
  node,
  root,
  ctx,
  pairCache,
  transferMode,
  onToggleMissing,
  onOpenFormulas,
}: {
  node: BreedingTreeNode;
  root: BreedingTreeNode;
  ctx: BreedingContext;
  pairCache: Map<string, BreedingPair[]>;
  transferMode: boolean;
  onToggleMissing: (nodeId: string) => void;
  onOpenFormulas: (nodeId: string) => void;
}) {
  const depth = getNodeDepth(root, node.id) ?? 0;
  const pairs = getPairsCached(pairCache, ctx, node.pal);
  const selfBreedOnly = isSelfBreedOnly(pairs);
  const hasParents = !!(node.parentLeft && node.parentRight);

  const canMarkMissing =
    node.transferRole !== 'start' &&
    node.transferRole !== 'lineage' &&
    node.transferRole !== 'goal';

  const isTransferStepNode =
    transferMode && (node.transferRole === 'goal' || node.transferRole === 'lineage');

  /** 「…」仅用于切换已展开分支的公式，须先标记未拥有（传递步骤节点除外） */
  const showEdgeExpand =
    !selfBreedOnly && hasParents && (isTransferStepNode || node.missing);

  return (
    <div
      className={[
        'breed-tree-node',
        node.missing ? 'is-missing' : '',
        selfBreedOnly ? 'is-selfonly' : '',
        hasParents ? 'has-parents' : '',
        node.transferRole ? `role-${node.transferRole}` : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {hasParents && node.parentLeft && node.parentRight && (
        <div className="breed-tree-parents">
          <div className="breed-tree-branch">
            <TreeNodeView
              node={node.parentLeft}
              root={root}
              ctx={ctx}
              pairCache={pairCache}
              transferMode={transferMode}
              onToggleMissing={onToggleMissing}
              onOpenFormulas={onOpenFormulas}
            />
          </div>
          <div className="breed-tree-branch">
            <TreeNodeView
              node={node.parentRight}
              root={root}
              ctx={ctx}
              pairCache={pairCache}
              transferMode={transferMode}
              onToggleMissing={onToggleMissing}
              onOpenFormulas={onOpenFormulas}
            />
          </div>
        </div>
      )}

      {hasParents && (
        <div className="breed-tree-edge">
          <div className="breed-tree-edge-lines" aria-hidden="true" />
          {showEdgeExpand && (
            <button
              type="button"
              className="breed-tree-expand-btn"
              title={
                transferMode && (node.transferRole === 'goal' || node.transferRole === 'lineage')
                  ? '更换本步配种素材（保持词条载体）'
                  : node.transferRole === 'mate'
                    ? `切换获得该素材的公式（${pairs.length}）`
                    : `查看全部 ${pairs.length} 种公式`
              }
              onClick={() => onOpenFormulas(node.id)}
            >
              …
            </button>
          )}
          {node.selectedPair && (
            <span className="breed-tree-edge-method">
              <MethodBadge pair={node.selectedPair} child={node.pal} />
            </span>
          )}
        </div>
      )}

      <div className="breed-tree-card">
        <RoleBadge role={node.transferRole} />
        <PalIcon pal={node.pal} size={52} showName />
        <div className="breed-tree-card-actions">
          {selfBreedOnly ? (
            <span className="breed-tree-selfonly-tag" title="该帕鲁只能通过自交配种获得，无法继续反向展开">
              仅自交
            </span>
          ) : (
            canMarkMissing && (
              <button
                type="button"
                className={`breed-tree-missing-btn${node.missing ? ' is-active' : ''}`}
                onClick={() => onToggleMissing(node.id)}
                title={node.missing ? '取消未拥有标记并收起展开' : '标记为未拥有素材（自动展开父母）'}
              >
                {node.missing ? '未拥有' : '标记未拥有'}
              </button>
            )
          )}
        </div>
        {node.missing && !hasParents && depth >= TREE_MAX_DEPTH && (
          <p className="breed-tree-depth-hint">已达展开深度上限</p>
        )}
        {node.missing && !hasParents && pairs.length === 0 && (
          <p className="breed-tree-depth-hint">无可用配种方案</p>
        )}
      </div>
    </div>
  );
}

function StepMethodTag({ step }: { step: BreedingStep }) {
  return (
    <span className={`method-tag method-${step.method}`}>
      {step.method === 'unique' && (conditionLabel(step.lineage, step.mate, step) || '特殊')}
      {step.method === 'same_species' && '同种'}
      {step.method === 'formula' && `公式 ${step.childRank ?? ''}`}
    </span>
  );
}

function ChainOptionCard({
  chain,
  index,
  active,
  onSelect,
}: {
  chain: BreedingChain;
  index: number;
  active: boolean;
  onSelect: () => void;
}) {
  const mateNames = chain.requiredMates.map((m) => getDisplayName(m)).join('、');

  return (
    <button
      type="button"
      className={`tree-chain-option${active ? ' is-active' : ''}`}
      aria-pressed={active}
      title={mateNames ? `需准备：${mateNames}` : undefined}
      onClick={onSelect}
    >
      <div className="tree-chain-option-label">
        <span className="tree-chain-option-index">方案 {index + 1}</span>
        <span className="tree-chain-option-length">{chain.length} 步</span>
      </div>
      <ol className="tree-chain-option-steps">
        {chain.steps.map((step, stepIndex) => (
          <li
            key={`${step.lineage.devName}+${step.mate.devName}=${step.child.devName}-${stepIndex}`}
            className="tree-chain-option-step"
          >
            <PalIcon pal={step.lineage} size={32} />
            <span className="tree-chain-option-op">+</span>
            <PalIcon pal={step.mate} size={32} />
            <span className="tree-chain-option-op">→</span>
            <PalIcon pal={step.child} size={32} />
            <StepMethodTag step={step} />
          </li>
        ))}
      </ol>
    </button>
  );
}

export function TreeQuery({
  ctx,
  startId: controlledStartId,
  goalId: controlledGoalId,
  onStartChange,
  onGoalChange,
}: TreeQueryProps) {
  const [subMode, setSubMode] = useState<TreeSubMode>('transfer');
  const [localStartId, setLocalStartId] = useState('');
  const [localGoalId, setLocalGoalId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [tree, setTree] = useState<BreedingTreeNode | null>(null);
  const [pickerNodeId, setPickerNodeId] = useState<string | null>(null);
  const [chains, setChains] = useState<BreedingChain[]>([]);
  const [chainIndex, setChainIndex] = useState(0);
  const [truncated, setTruncated] = useState(false);
  const { owned, order, filter } = useChainPreferences();
  const [incomplete, setIncomplete] = useState(false);
  const [transferSearched, setTransferSearched] = useState(false);
  const [isPending, startTransition] = useTransition();
  const pairCacheRef = useRef(new Map<string, BreedingPair[]>());

  const startId = controlledStartId ?? localStartId;
  const goalId = controlledGoalId ?? localGoalId;
  const setStartId = onStartChange ?? setLocalStartId;
  const setGoalId = onGoalChange ?? setLocalGoalId;

  const start = startId ? ctx.palByDev.get(startId) : undefined;
  const goal = goalId ? ctx.palByDev.get(goalId) : undefined;
  const target = targetId ? ctx.palByDev.get(targetId) : undefined;

  useEffect(() => {
    if (subMode !== 'transfer') return;
    setTransferSearched(false);
    setChains([]);
    setTree(null);
    setPickerNodeId(null);
    setChainIndex(0);
  }, [startId, goalId, subMode]);

  const getPairs = useCallback(
    (pal: Pal, fixedParent?: Pal) =>
      getPairsCached(pairCacheRef.current, ctx, pal, fixedParent),
    [ctx],
  );

  const applyChain = useCallback((chainList: BreedingChain[], index: number) => {
    if (chainList.length === 0) {
      setTree(null);
      return;
    }
    const safeIndex = Math.min(Math.max(index, 0), chainList.length - 1);
    setChainIndex(safeIndex);
    setTree(chainToTree(chainList[safeIndex]));
    setPickerNodeId(null);
  }, []);

  function buildTransferTree() {
    if (!start || !goal || start.devName === goal.devName) return;
    startTransition(() => {
      const ids = new Set(owned);
      ids.delete(start.devName);
      const result = ctx.findChains(start, goal, 5, {
        owned: ids, order, filter: !ids.size && filter === 'uses_owned' ? 'all' : filter,
      });
      setIncomplete(result.incomplete);
      const list = result.chains.slice(0, MAX_CHAIN_CHOICES);
      setChains(list);
      setTruncated(result.truncated || result.chains.length > MAX_CHAIN_CHOICES);
      setTransferSearched(true);
      applyChain(list, 0);
    });
  }

  function buildMaterialTree() {
    if (!target) return;
    startTransition(() => {
      const pairs = getPairs(target);
      setTree(createRootWithDefaultPair(target, pairs));
      setChains([]);
      setChainIndex(0);
      setPickerNodeId(null);
    });
  }

  function handleToggleMissing(nodeId: string) {
    if (!tree) return;
    startTransition(() => {
      setTree((prev) => {
        if (!prev) return prev;
        const node = findTreeNode(prev, nodeId);
        if (!node) return prev;
        return markNodeMissing(prev, nodeId, !node.missing, getPairs);
      });
    });
  }

  function handleSelectPair(pair: BreedingPair) {
    if (!tree || !pickerNodeId) return;
    const node = findTreeNode(tree, pickerNodeId);
    if (!node) return;

    startTransition(() => {
      const keepLineage =
        subMode === 'transfer' &&
        node.parentLeft &&
        (node.transferRole === 'goal' || node.transferRole === 'lineage');

      if (keepLineage && node.parentLeft) {
        setTree((prev) =>
          prev
            ? replaceMateKeepingLineage(prev, pickerNodeId, pair)
            : prev,
        );
      } else {
        setTree((prev) => (prev ? replaceNodePair(prev, pickerNodeId, pair) : prev));
      }
      setPickerNodeId(null);
    });
  }

  const pickerNode = useMemo(
    () => (tree && pickerNodeId ? findTreeNode(tree, pickerNodeId) : null),
    [tree, pickerNodeId],
  );

  const pickerFixedLineage =
    subMode === 'transfer' &&
    pickerNode &&
    pickerNode.parentLeft &&
    (pickerNode.transferRole === 'goal' || pickerNode.transferRole === 'lineage')
      ? pickerNode.parentLeft.pal
      : undefined;

  const pickerPairs = pickerNode
    ? getPairs(pickerNode.pal, pickerFixedLineage)
    : [];

  const stats = useMemo(() => {
    if (!tree) return null;
    return {
      recipes: countExpandedNodes(tree),
      missingLeaves: countMissingLeaves(tree),
    };
  }, [tree]);

  function clearTree() {
    setTree(null);
    setPickerNodeId(null);
    setChains([]);
    setChainIndex(0);
    setTransferSearched(false);
    pairCacheRef.current = new Map();
  }

  return (
    <div className="query-panel">
      <div className="tree-submode-tabs">
        <button
          type="button"
          className={subMode === 'transfer' ? 'active' : ''}
          onClick={() => {
            setSubMode('transfer');
            clearTree();
          }}
        >
          词条传递
          <span>起始 → 目标</span>
        </button>
        <button
          type="button"
          className={subMode === 'material' ? 'active' : ''}
          onClick={() => {
            setSubMode('material');
            clearTree();
          }}
        >
          素材展开
          <span>目标反向拆解</span>
        </button>
      </div>

      {subMode === 'transfer' ? (
        <>
          <p className="query-desc">
            沿用链路查询的库存和筛选，按{order === 'materials' ? '最少缺料' : '最少步骤'}排序。
            左支传承词条，右支为每步配种素材。
            可切换其它链路；对素材点「标记未拥有」可继续反向展开；连线上的「…」可更换本步素材（保持词条载体）。
          </p>
          <div className="select-row tree-select-row">
            <PalSelect
              label="起始（词条）"
              pals={ctx.breedablePals}
              value={startId}
              onChange={setStartId}
              allowEmpty
              emptyLabel="请选择起始帕鲁"
              searchIndex={ctx.palSearchIndex}
            />
            <span className="chain-arrow">──传递──▶</span>
            <PalSelect
              label="目标"
              pals={ctx.breedablePals}
              value={goalId}
              onChange={setGoalId}
              allowEmpty
              emptyLabel="请选择目标帕鲁"
              searchIndex={ctx.palSearchIndex}
            />
            <button
              type="button"
              className="tree-build-btn"
              disabled={!start || !goal || start.devName === goal.devName}
              onClick={buildTransferTree}
            >
              生成传递树
            </button>
          </div>
          {start && goal && start.devName === goal.devName && (
            <div className="no-result">起始与目标不能相同</div>
          )}
        </>
      ) : (
        <>
          <p className="query-desc">
            选定目标子代，反向展开配种父母。标记「未拥有」会自动向上展开；「…」可切换公式。
          </p>
          <div className="select-row tree-select-row">
            <PalSelect
              label="目标子代"
              pals={ctx.breedablePals}
              value={targetId}
              onChange={setTargetId}
              allowEmpty
              emptyLabel="请选择目标帕鲁"
              searchIndex={ctx.palSearchIndex}
            />
            <button
              type="button"
              className="tree-build-btn"
              disabled={!target}
              onClick={buildMaterialTree}
            >
              生成配种树
            </button>
          </div>
        </>
      )}

      {isPending && <p className="tree-pending">计算中…</p>}

      {subMode === 'transfer' && chains.length > 0 && (
        <div className="tree-chain-picker">
          <p className="tree-chain-picker-label">
            可选链路 {chains.length} 条
            {incomplete ? '（搜索未完成）' : truncated ? '（仅展示部分）' : ''}
            · 当前方案 {chainIndex + 1}
          </p>
          <div className="tree-chain-options">
            {chains.map((chain, i) => (
              <ChainOptionCard
                key={`${chain.length}-${i}-${chain.steps.map((s) => s.mate.devName).join('+')}`}
                chain={chain}
                index={i}
                active={i === chainIndex}
                onSelect={() => {
                  startTransition(() => applyChain(chains, i));
                }}
              />
            ))}
          </div>
        </div>
      )}

      {tree && stats && (
        <div className="tree-toolbar">
          <p className="tree-stats">
            已展开公式 <strong>{stats.recipes}</strong> 步 · 未拥有叶节点{' '}
            <strong>{stats.missingLeaves}</strong>
            <span className="tree-stats-muted"> · 自动展开上限 {TREE_MAX_DEPTH} 层</span>
          </p>
          <button type="button" className="tree-reset-btn" onClick={clearTree}>
            清空树
          </button>
        </div>
      )}

      {tree && (
        <div className="breed-tree-viewport">
          <div className="breed-tree-canvas">
            <TreeNodeView
              node={tree}
              root={tree}
              ctx={ctx}
              pairCache={pairCacheRef.current}
              transferMode={subMode === 'transfer'}
              onToggleMissing={handleToggleMissing}
              onOpenFormulas={setPickerNodeId}
            />
          </div>
        </div>
      )}

      {!tree && !isPending && subMode === 'transfer' && start && goal && start.devName !== goal.devName && (
        <div className="no-result">
          {transferSearched
            ? incomplete ? '搜索尚未完成，请调整材料或排序。' : '当前条件下 5 步内没有可用路线。请在链路查询中检查库存和筛选条件。'
            : '点击「生成传递树」查找词条传递路线'}
        </div>
      )}
      {!tree && !isPending && subMode === 'material' && target && (
        <div className="no-result">点击「生成配种树」开始规划</div>
      )}

      {pickerNode && (
        <FormulaPickerModal
          child={pickerNode.pal}
          pairs={pickerPairs}
          selectedPair={pickerNode.selectedPair}
          ctx={ctx}
          fixedLineage={pickerFixedLineage}
          title={
            pickerFixedLineage
              ? `更换「${getDisplayName(pickerNode.pal)}」的配种素材`
              : `选择得到「${getDisplayName(pickerNode.pal)}」的公式`
          }
          subtitle={
            pickerFixedLineage
              ? `词条载体固定为 ${getDisplayName(pickerFixedLineage)} · ${pickerPairs.length} 种素材可选`
              : undefined
          }
          onSelect={handleSelectPair}
          onClose={() => setPickerNodeId(null)}
        />
      )}
    </div>
  );
}
