import { useDeferredValue, useMemo, useRef, useState } from 'react';
import type { BreedingChain, BreedingStep, Pal } from '../types/breeding';
import type { BreedingContext } from '../lib/breeding';
import { getDisplayName, conditionLabel } from '../lib/breeding';
import { useChainPreferences } from '../lib/chainSession';
import { createChainFavorite } from '../lib/favorites';
import { analyzeChainOwnership, type FilteredChain } from '../lib/chainFilter';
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
      {step.method === 'unique' && (conditionLabel(step.lineage, step.mate, step) || '特殊')}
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
              <span className="chain-missing-count"> · 缺 {ownership.missingMates.length} 种</span>
            )}
            {showOwnership && ownership.allMatesOwned && (
              <span className="chain-ready-tag"> · 物种已齐</span>
            )}
          </span>
          <FavoriteButton input={favoriteInput} compact />
        </div>
      </div>
      <ol className="chain-steps">
        {chain.steps.map((step, i) => {
          const mateOwned = effectiveOwned.has(step.mate.devName);
          const lineageOwned = i === 0;
          return (
            <li
              key={`${step.lineage.devName}+${step.mate.devName}=${step.child.devName}-${i}`}
              className="chain-step"
            >
              <div className={`chain-pal${showOwnership && lineageOwned ? ' owned' : ''}`}>
                <PalIcon pal={step.lineage} size={40} showName />
                {showOwnership && <span className="pal-status owned">{lineageOwned ? '起点' : '上步产出'}</span>}
              </div>
              <span className="plus">+</span>
              <div
                className={`chain-pal${showOwnership ? (mateOwned ? ' owned' : ' missing') : ''}`}
              >
                <PalIcon pal={step.mate} size={40} showName />
                {showOwnership && (
                  <span className={`pal-status${mateOwned ? ' owned' : ' missing'}`}>
                    {mateOwned ? '已有' : chain.steps.slice(0, i).some((s) => s.mate === step.mate) ? '复用' : '需补充'}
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
          <p className="chain-mates chain-mates-ready">所需物种已齐，请确认亲本性别</p>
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

export function ChainQuery({ ctx, startId, goalId, onStartChange, onGoalChange }: ChainQueryProps) {
  const start = ctx.palByDev.get(startId);
  const goal = ctx.palByDev.get(goalId);
  const chainResultRef = useRef<HTMLDivElement>(null);
  const { owned, order, filter, change } = useChainPreferences();
  const ownedIds = useMemo(() => {
    const ids = new Set(owned);
    ids.delete(startId);
    return ids;
  }, [owned, startId]);
  const ownershipFilter = filter === 'uses_owned' && !ownedIds.size ? 'all' : filter;
  const excludeStartIds = useMemo(() => new Set([startId]), [startId]);
  const request = useMemo(() => ({ start, goal, owned: ownedIds, filter: ownershipFilter, order }),
    [start, goal, ownedIds, ownershipFilter, order]);
  const deferred = useDeferredValue(request);
  const computing = deferred !== request;
  const [page, setPage] = useState({ request, count: 8 });
  const visible = page.request === request ? page.count : 8;

  function toggleOwned(id: string) {
    const next = new Set(owned);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    change({ owned: next, filter: next.size ? filter : 'all' });
  }

  const response = useMemo(() => {
    const { start: a, goal: b } = deferred;
    if (!a || !b || a === b) return null;
    const result = ctx.findChains(a, b, 5, deferred);
    const alternate = !result.chains.length && !result.incomplete && deferred.filter === 'fully_owned'
      ? ctx.findChains(a, b, 5, { owned: deferred.owned, order: 'materials' }) : null;
    const describe = (chain: BreedingChain) => ({
      chain, ownership: analyzeChainOwnership(chain, deferred.owned, a.devName),
    });
    return {
      ...result,
      items: result.chains.map(describe),
      suggestion: alternate?.chains[0] && describe(alternate.chains[0]),
      incomplete: result.incomplete || alternate?.incomplete,
      selfOnly: ctx.findPairs(b).every((p) => p.parentA === b && p.parentB === b),
    };
  }, [ctx, deferred]);

  const best = response?.items[0];
  const suggestion = response?.suggestion;
  const missingNames = (item: FilteredChain) =>
    item.ownership.missingMates.map((p) => p.nameZh).join('、');
  const byMaterials = order === 'materials';
  const showAll = () => change({ filter: 'all', order: 'materials' });

  return (
    <div className="query-panel">
      <p className="query-desc">
        每步由上一代子代继续配种，最多 5 步。未勾选终点时，路线不会要求先拥有目标。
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
          onClear={() => change({ owned: new Set(), filter: 'all' })}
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
              onChange={() => change({ filter: 'all' })}
            />
            显示全部
          </label>
          <label className="chain-filter-check">
            <input
              type="radio"
              name="chain-ownership-filter"
              checked={ownershipFilter === 'fully_owned'}
              onChange={() => change({ filter: 'fully_owned' })}
            />
            仅材料齐全
          </label>
          <label className="chain-filter-check">
            <input
              type="radio"
              name="chain-ownership-filter"
              checked={ownershipFilter === 'uses_owned'}
              onChange={() => change({ filter: 'uses_owned' })}
              disabled={ownedIds.size === 0}
            />
            使用至少一种已选材料
          </label>
        </div>
        <div className="chain-filter-options">
          <span className="chain-filter-label">推荐排序</span>
          <label className="chain-filter-check">
            <input type="radio" name="chain-order" checked={byMaterials}
              onChange={() => change({ order: 'materials' })} />
            最少缺料
          </label>
          <label className="chain-filter-check">
            <input type="radio" name="chain-order" checked={!byMaterials}
              onChange={() => change({ order: 'steps' })} />
            最少步骤
          </label>
        </div>
        <p className="chain-owned-hint">
          起点默认已有，不计入已选材料。按出发前的库存统计配偶，重复使用只算一种。请另行确认亲本性别。
        </p>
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

      {start && goal && !computing && response && (
        <div className="chain-result" ref={chainResultRef}>
          {response.incomplete && (
            <p className="chain-alert" role="status">搜索量较大，尚未查完。请缩小材料范围，或改为最少步骤优先。</p>
          )}
          {best ? (
            <>
              <div className="chain-recommendation" role="status">
                <strong>{byMaterials ? '最少缺料' : '最少步骤'} · 推荐方案 1</strong>
                <p>{start.nameZh} → {goal.nameZh} · {best.chain.length} 步 · {best.ownership.allMatesOwned
                  ? '材料物种已齐' : '需补 ' + best.ownership.missingMates.length + ' 种：' + missingNames(best)}</p>
                <small>{byMaterials ? '缺料相同时优先步骤少的路线' : '步数相同时优先缺料少的路线'}
                  {' · '}{response.truncated ? '仅展示排序前 80 条' : '已找到 ' + response.items.length + ' 条'}</small>
              </div>
              <ol className="chain-list">
                {response.items.slice(0, visible).map((item, i) => (
                  <ChainCard key={chainKey(item.chain)} item={item} index={i}
                    ownedIds={ownedIds} startDevName={startId} showOwnership start={start} goal={goal} />
                ))}
              </ol>
              {visible < response.items.length && (
                <button type="button" className="chain-action" onClick={() => setPage({ request, count: visible + 8 })}>
                  显示更多方案（已展示 {visible} / {response.items.length}）
                </button>
              )}
            </>
          ) : !response.incomplete && (
            <div className="no-result" role="status">
              {response.selfOnly ? (
                <p>{goal.nameZh} 在当前数据中只能同种繁殖，无法从其他物种传递。</p>
              ) : suggestion ? (
                <>
                  <p>已有物种在 5 步内无法配出目标。最少还需补 {suggestion.ownership.missingMates.length} 种：{missingNames(suggestion)}。</p>
                  <button type="button" className="chain-action" onClick={showAll}>查看补齐后的 {suggestion.chain.length} 步方案</button>
                </>
              ) : ownershipFilter === 'uses_owned' ? (
                <>
                  <p>5 步内没有使用已选材料的路线。</p>
                  <button type="button" className="chain-action" onClick={showAll}>查看不限材料的路线</button>
                </>
              ) : <p>当前规则下 5 步内没有到达目标的路线，可尝试更换起点。</p>}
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
