import { useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import type { BreedingChain, BreedingStep, Pal } from '../types/breeding';
import type { BreedingContext } from '../lib/breeding';
import { getDisplayName } from '../lib/breeding';
import { loadChainSession, saveChainSession, type ChainQueryResult } from '../lib/chainSession';
import { createChainFavorite } from '../lib/favorites';
import { filterChainsByOwnership, type ChainOwnershipFilter, type FilteredChain } from '../lib/chainFilter';
import { FavoriteButton } from './FavoriteButton';
import { PalIcon } from './PalIcon';
import { PalSelect } from './PalSelect';
import { OwnedPalPicker } from './OwnedPalPicker';
import { ScrollToTopButton } from './ScrollToTopButton';

interface ChainQueryProps {
  ctx: BreedingContext;
  startId: string;
  goalId: string;
  onStartChange: (id: string) => void;
  onGoalChange: (id: string) => void;
}

function StepMethodTag({ step }: { step: BreedingStep }) {
  return (
    <span className={`method-tag method-${step.method}`}>
      {step.method === 'unique' && '特殊'}
      {step.method === 'same_species' && '同种'}
      {step.method === 'formula' && `公式 ${step.childRank ?? ''}`}
    </span>
  );
}

function ChainCard({
  item,
  index,
  ownedIds,
  startDevName,
  showOwnership,
  start,
  goal,
}: {
  item: FilteredChain;
  index: number;
  ownedIds: Set<string>;
  startDevName: string;
  showOwnership: boolean;
  start: Pal;
  goal: Pal;
}) {
  const { chain, ownership } = item;
  const favoriteInput = useMemo(() => createChainFavorite(start, goal, chain), [start, goal, chain]);
  const effectiveOwned = useMemo(() => {
    const set = new Set(ownedIds);
    set.add(startDevName);
    return set;
  }, [ownedIds, startDevName]);

  return (
    <li className="chain-card">
      <div className="chain-card-header">
        <span className="chain-index">方案 {index + 1}</span>
        <div className="chain-card-actions">
          <span className="chain-length">
            {chain.length} 步
            {showOwnership && ownership.missingMates.length > 0 && (
              <span className="chain-missing-count"> · 缺 {ownership.missingMates.length} 只</span>
            )}
            {showOwnership && ownership.allMatesOwned && (
              <span className="chain-ready-tag"> · 材料齐全</span>
            )}
          </span>
          <FavoriteButton input={favoriteInput} compact />
        </div>
      </div>
      <ol className="chain-steps">
        {chain.steps.map((step, i) => {
          const mateOwned = effectiveOwned.has(step.mate.devName);
          const lineageOwned = effectiveOwned.has(step.lineage.devName);
          return (
            <li
              key={`${step.lineage.devName}+${step.mate.devName}=${step.child.devName}-${i}`}
              className="chain-step"
            >
              <div className={`chain-pal${showOwnership && lineageOwned ? ' owned' : ''}`}>
                <PalIcon pal={step.lineage} size={40} showName />
                {showOwnership && lineageOwned && <span className="pal-status owned">已有</span>}
              </div>
              <span className="plus">+</span>
              <div
                className={`chain-pal${showOwnership ? (mateOwned ? ' owned' : ' missing') : ''}`}
              >
                <PalIcon pal={step.mate} size={40} showName />
                {showOwnership && (
                  <span className={`pal-status${mateOwned ? ' owned' : ' missing'}`}>
                    {mateOwned ? '已有' : '需补充'}
                  </span>
                )}
              </div>
              <span className="arrow">→</span>
              <PalIcon pal={step.child} size={40} showName />
              <StepMethodTag step={step} />
            </li>
          );
        })}
      </ol>
      {showOwnership ? (
        ownership.missingMates.length > 0 ? (
          <p className="chain-mates chain-mates-missing">
            需补充：
            {ownership.missingMates.map((mate, i) => (
              <span key={mate.devName} className="missing-pal-name">
                {i > 0 && '、'}
                {getDisplayName(mate)}
              </span>
            ))}
          </p>
        ) : (
          <p className="chain-mates chain-mates-ready">所需配种材料均已具备</p>
        )
      ) : (
        <p className="chain-mates">
          需准备：
          {chain.requiredMates.map((mate, i) => (
            <span key={mate.devName}>
              {i > 0 && '、'}
              {getDisplayName(mate)}
            </span>
          ))}
        </p>
      )}
    </li>
  );
}

function groupFilteredChains(items: FilteredChain[]): Map<number, FilteredChain[]> {
  const groups = new Map<number, FilteredChain[]>();
  for (const item of items) {
    const list = groups.get(item.chain.length) ?? [];
    list.push(item);
    groups.set(item.chain.length, list);
  }
  return groups;
}

export function ChainQuery({ ctx, startId, goalId, onStartChange, onGoalChange }: ChainQueryProps) {
  const start = ctx.palByDev.get(startId);
  const goal = ctx.palByDev.get(goalId);
  const initialSession = useMemo(() => loadChainSession(startId, goalId), [startId, goalId]);
  const chainResultRef = useRef<HTMLDivElement>(null);

  const [isPending, startTransition] = useTransition();
  const deferredStartId = useDeferredValue(startId);
  const deferredGoalId = useDeferredValue(goalId);
  const deferredStart = ctx.palByDev.get(deferredStartId);
  const deferredGoal = ctx.palByDev.get(deferredGoalId);
  const inputsStale = deferredStartId !== startId || deferredGoalId !== goalId;

  const [result, setResult] = useState<ChainQueryResult | null>(() => initialSession?.result ?? null);
  const [isQuerying, setIsQuerying] = useState(() => !initialSession?.result);
  const [ownedIds, setOwnedIds] = useState<Set<string>>(() => initialSession?.ownedIds ?? new Set());
  const [ownershipFilter, setOwnershipFilter] = useState<ChainOwnershipFilter>(
    () => initialSession?.ownershipFilter ?? 'all',
  );
  const [expandedGroups, setExpandedGroups] = useState<Set<number>>(
    () => initialSession?.expandedGroups ?? new Set(),
  );

  const computing = inputsStale || isPending || isQuerying;

  useEffect(() => {
    if (ownedIds.size === 0 && ownershipFilter !== 'all') {
      setOwnershipFilter('all');
    }
  }, [ownedIds.size, ownershipFilter]);

  useEffect(() => {
    const session = loadChainSession(startId, goalId);
    if (!session) {
      setOwnedIds(new Set());
      setOwnershipFilter('all');
      return;
    }
    setOwnedIds(session.ownedIds);
    setOwnershipFilter(session.ownershipFilter);
    if (session.result) {
      setResult(session.result);
      setIsQuerying(false);
    }
  }, [startId, goalId]);

  useEffect(() => {
    let cancelled = false;

    if (!deferredStart || !deferredGoal || deferredStart.devName === deferredGoal.devName) {
      setResult({ chains: [], truncated: false });
      setIsQuerying(false);
      return () => {
        cancelled = true;
      };
    }

    if (ctx.hasCachedChains(deferredStart, deferredGoal)) {
      const cached = ctx.findChains(deferredStart, deferredGoal);
      setResult(cached);
      setIsQuerying(false);
      return () => {
        cancelled = true;
      };
    }

    setIsQuerying(true);
    const frameId = requestAnimationFrame(() => {
      startTransition(() => {
        if (cancelled) return;
        const nextResult = ctx.findChains(deferredStart, deferredGoal);
        if (!cancelled) {
          setResult(nextResult);
          setIsQuerying(false);
        }
      });
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
    };
  }, [ctx, deferredStart, deferredGoal]);

  useEffect(() => {
    if (!startId || !goalId || !result) return;
    saveChainSession(startId, goalId, {
      result,
      ownedIds,
      ownershipFilter,
      expandedGroups,
    });
  }, [startId, goalId, result, ownedIds, ownershipFilter, expandedGroups]);

  const chains = useMemo(() => result?.chains ?? [], [result]);
  const truncated = result?.truncated ?? false;

  const filteredChains = useMemo(() => {
    if (!deferredStart || computing) return [];
    return filterChainsByOwnership(chains, ownedIds, deferredStart.devName, ownershipFilter);
  }, [chains, ownedIds, ownershipFilter, deferredStart, computing]);

  const excludeStartIds = useMemo(
    () => (start ? new Set([start.devName]) : undefined),
    [start],
  );

  const groups = useMemo(() => groupFilteredChains(filteredChains), [filteredChains]);
  const sortedLengths = useMemo(() => [...groups.keys()].sort((a, b) => a - b), [groups]);

  const showOwnership = ownedIds.size > 0;

  const sortedLengthsKey = sortedLengths.join(',');
  const expandedInitKeyRef = useRef('');

  useEffect(() => {
    if (computing) return;

    const initKey = `${startId}|${goalId}|${sortedLengthsKey}`;
    if (expandedInitKeyRef.current === initKey) return;
    expandedInitKeyRef.current = initKey;

    if (sortedLengths.length === 0) {
      setExpandedGroups(new Set());
      return;
    }

    const session = loadChainSession(startId, goalId);
    if (session) {
      setExpandedGroups(new Set(session.expandedGroups));
      return;
    }

    setExpandedGroups(new Set([sortedLengths[0]]));
  }, [startId, goalId, sortedLengthsKey, sortedLengths, computing]);

  function toggleGroup(len: number) {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(len)) next.delete(len);
      else next.add(len);
      return next;
    });
  }

  function toggleOwned(devName: string) {
    setOwnedIds((prev) => {
      const next = new Set(prev);
      if (next.has(devName)) next.delete(devName);
      else next.add(devName);
      return next;
    });
  }

  return (
    <div className="query-panel">
      <p className="query-desc">
        指定起点 A 与终点 E，查找多代配种链路（每步传承上一子代，最长 5 步）
      </p>
      <div className="select-row">
        <PalSelect
          label="起点 A"
          pals={ctx.breedablePals}
          value={startId}
          onChange={onStartChange}
          searchIndex={ctx.palSearchIndex}
          allowEmpty
          emptyLabel="未指定"
        />
        <span className="chain-arrow">──链路──▶</span>
        <PalSelect
          label="终点 E"
          pals={ctx.breedablePals}
          value={goalId}
          onChange={onGoalChange}
          searchIndex={ctx.palSearchIndex}
          allowEmpty
          emptyLabel="未指定"
        />
      </div>

      <div className="chain-owned-section">
        <OwnedPalPicker
          label="已有帕鲁（除起点外，可选）"
          pals={ctx.breedablePals}
          ownedIds={ownedIds}
          onToggle={toggleOwned}
          onClear={() => setOwnedIds(new Set())}
          searchIndex={ctx.palSearchIndex}
          excludeIds={excludeStartIds}
        />
        <div className="chain-filter-options">
          <span className="chain-filter-label">筛选方案</span>
          <label className="chain-filter-check">
            <input
              type="radio"
              name="chain-ownership-filter"
              checked={ownershipFilter === 'all'}
              onChange={() => setOwnershipFilter('all')}
            />
            显示全部
          </label>
          <label className="chain-filter-check">
            <input
              type="radio"
              name="chain-ownership-filter"
              checked={ownershipFilter === 'fully_owned'}
              onChange={() => setOwnershipFilter('fully_owned')}
              disabled={ownedIds.size === 0}
            />
            仅材料齐全
          </label>
          <label className="chain-filter-check">
            <input
              type="radio"
              name="chain-ownership-filter"
              checked={ownershipFilter === 'uses_owned'}
              onChange={() => setOwnershipFilter('uses_owned')}
              disabled={ownedIds.size === 0}
            />
            包含已选材料
          </label>
        </div>
        {start && (
          <p className="chain-owned-hint">起点「{getDisplayName(start)}」默认视为已有</p>
        )}
      </div>

      {(!start || !goal) && (
        <div className="no-result">请选择起点 A 与终点 E 开始查询</div>
      )}

      {start && goal && start.devName === goal.devName && (
        <div className="no-result">起点与终点相同，无需链路</div>
      )}

      {start && goal && start.devName !== goal.devName && computing && (
        <div className="chain-query-pending" role="status" aria-live="polite">
          <span className="chain-query-spinner" aria-hidden="true" />
          <span>查询中…</span>
        </div>
      )}

      {start && goal && start.devName !== goal.devName && !computing && deferredStart && deferredGoal && (
        <div className="chain-result" ref={chainResultRef}>
          <div className="target-header">
            <PalIcon pal={deferredStart} size={56} showName />
            <span className="chain-arrow-lg">→ … →</span>
            <PalIcon pal={deferredGoal} size={56} showName />
            <div className="target-info">
              <p className="pair-count">
                {ownedIds.size > 0 && ownershipFilter !== 'all' ? (
                  <>
                    筛选后 {filteredChains.length} 条
                    {chains.length !== filteredChains.length && ` / 共 ${chains.length} 条`}
                  </>
                ) : (
                  <>共 {chains.length} 条链路</>
                )}
                {truncated && '（已达上限，更多结果被省略）'}
              </p>
            </div>
          </div>

          {filteredChains.length > 0 ? (
            <div className="chain-groups">
              {sortedLengths.map((len) => {
                const expanded = expandedGroups.has(len);
                const count = (groups.get(len) ?? []).length;
                return (
                  <section key={len} className={`chain-group${expanded ? ' expanded' : ' collapsed'}`}>
                    <button
                      type="button"
                      className="chain-group-toggle"
                      aria-expanded={expanded}
                      onClick={() => toggleGroup(len)}
                    >
                      <span className="chain-group-title-text">
                        {len} 步链路
                        <span className="chain-group-count">（{count} 条）</span>
                      </span>
                      <span className="chain-group-chevron">{expanded ? '▼' : '▶'}</span>
                    </button>
                    {expanded && (
                      <ul className="chain-list">
                        {(groups.get(len) ?? []).map((item, i) => (
                          <ChainCard
                            key={chainKey(item.chain)}
                            item={item}
                            index={i}
                            ownedIds={ownedIds}
                            startDevName={deferredStart.devName}
                            showOwnership={showOwnership}
                            start={deferredStart}
                            goal={deferredGoal}
                          />
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
          ) : chains.length > 0 ? (
            <div className="no-result">
              {ownershipFilter === 'fully_owned'
                ? '当前已有帕鲁条件下无完全匹配的方案，可取消筛选或补充更多已有帕鲁'
                : ownershipFilter === 'uses_owned'
                  ? '当前筛选条件下无包含已选材料的方案，可调整已有帕鲁或切换筛选方式'
                  : '当前已有帕鲁条件下无完全匹配的方案，可取消筛选或补充更多已有帕鲁'}
            </div>
          ) : (
            <div className="no-result">
              {deferredGoal.canBeChild
                ? '5 步内未找到配种链路，可尝试更换起点或终点'
                : '终点帕鲁无法通过常规配种公式获得'}
            </div>
          )}
        </div>
      )}

      <ScrollToTopButton targetRef={chainResultRef} />
    </div>
  );
}

function chainKey(chain: BreedingChain): string {
  return chain.steps
    .map((s) => `${s.lineage.devName}+${s.mate.devName}=${s.child.devName}`)
    .join('|');
}
