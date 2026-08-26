import { useEffect, useMemo, useState } from 'react';
import type { BreedingContext } from '../lib/breeding';
import { createSinglePairFavorite, favoriteFromPair } from '../lib/favorites';
import { getDisplayName, resolveUnifiedQuery } from '../lib/breeding';
import { filterBreedingPairsByPalSearch } from '../lib/palSearch';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import type { BreedingPair, Pal } from '../types/breeding';
import type { FavoriteInput } from '../types/favorites';
import { FavoriteButton } from './FavoriteButton';
import { PalIcon } from './PalIcon';
import { PalSelect } from './PalSelect';

interface UnifiedQueryProps {
  ctx: BreedingContext;
  parentAId: string;
  parentBId: string;
  childId: string;
  onParentAChange: (id: string) => void;
  onParentBChange: (id: string) => void;
  onChildChange: (id: string) => void;
}

function MethodTag({ method, childRank }: { method: string; childRank?: number }) {
  return (
    <span className={`method-tag method-${method}`}>
      {method === 'unique' && '特殊配种'}
      {method === 'same_species' && '同种配种'}
      {method === 'formula' && `公式 (Rank ${childRank})`}
    </span>
  );
}

function PairFormulaItem({
  parentA,
  parentB,
  child,
  isUnique,
  favoriteInput,
  showChild = true,
}: {
  parentA: Pal;
  parentB: Pal;
  child: Pal;
  isUnique: boolean;
  favoriteInput: FavoriteInput;
  showChild?: boolean;
}) {
  return (
    <li className="pair-item pair-formula-item">
      <div className="pair-formula-cols">
        <div className="pair-formula-col">
          <PalIcon pal={parentA} size={48} showName />
        </div>
        <span className="pair-formula-op">+</span>
        <div className="pair-formula-col">
          <PalIcon pal={parentB} size={48} showName />
        </div>
        {showChild && (
          <>
            <span className="pair-formula-op pair-formula-equals">=</span>
            <div className="pair-formula-col">
              <PalIcon pal={child} size={40} showName />
            </div>
          </>
        )}
      </div>
      <div className="pair-formula-meta">
        {isUnique && <span className="method-tag method-unique">特殊</span>}
        <FavoriteButton input={favoriteInput} compact />
      </div>
    </li>
  );
}

function ReverseResultHeader({
  child,
  parentA,
  parentB,
  pairCount,
  filteredCount,
}: {
  child: Pal;
  parentA?: Pal;
  parentB?: Pal;
  pairCount: number;
  filteredCount?: number;
}) {
  return (
    <div className="target-header">
      <div className="pair-formula-cols pair-formula-cols-header">
        <div className="pair-formula-col">
          {parentA ? (
            <PalIcon pal={parentA} size={56} showName />
          ) : (
            <span className="pair-formula-placeholder">?</span>
          )}
        </div>
        <span className="pair-formula-op">+</span>
        <div className="pair-formula-col">
          {parentB ? (
            <PalIcon pal={parentB} size={56} showName />
          ) : (
            <span className="pair-formula-placeholder">?</span>
          )}
        </div>
        <span className="pair-formula-op pair-formula-equals">=</span>
        <div className="pair-formula-col">
          <PalIcon pal={child} size={56} showName />
        </div>
      </div>
      <div className="target-info">
        <h3>{getDisplayName(child)}</h3>
        <p>
          #{child.index} · CombiRank {child.combiRank ?? '—'} · {child.elements.join(' / ')}
        </p>
        <p className="pair-count">
          共 {pairCount} 种配种方案
          {filteredCount != null && filteredCount !== pairCount && (
            <span className="pair-count-filtered"> · 筛选 {filteredCount} 条</span>
          )}
        </p>
      </div>
    </div>
  );
}

function PairResultsList({
  pairs,
  child,
  ctx,
  showChild,
  twoCol,
  searchInput,
  filterQuery,
  onSearchInputChange,
  emptyMessage,
}: {
  pairs: BreedingPair[];
  child: Pal;
  ctx: BreedingContext;
  showChild: boolean;
  twoCol?: boolean;
  searchInput: string;
  filterQuery: string;
  onSearchInputChange: (query: string) => void;
  emptyMessage: string;
}) {
  const filteredPairs = useMemo(
    () => filterBreedingPairsByPalSearch(pairs, ctx.palSearchIndex, filterQuery),
    [pairs, ctx.palSearchIndex, filterQuery],
  );
  const isPending = searchInput.trim() !== filterQuery.trim();

  if (pairs.length === 0) {
    return <div className="no-result">{emptyMessage}</div>;
  }

  return (
    <>
      <div className="pair-filter">
        <input
          className="pair-filter-input"
          type="search"
          placeholder="按父母帕鲁搜索（中文 / 拼音 / 编号）"
          value={searchInput}
          onChange={(e) => onSearchInputChange(e.target.value)}
        />
        <p className={`pair-filter-pending${isPending ? ' is-visible' : ''}`} aria-hidden={!isPending}>
          筛选中…
        </p>
      </div>

      {filteredPairs.length > 0 ? (
        <ul className={`pair-list${twoCol ? ' pair-list-2col' : ''}`}>
          {filteredPairs.map((pair) => (
            <PairFormulaItem
              key={`${pair.parentA.devName}+${pair.parentB.devName}`}
              parentA={pair.parentA}
              parentB={pair.parentB}
              child={child}
              isUnique={pair.isUnique}
              favoriteInput={favoriteFromPair(pair, child)}
              showChild={showChild}
            />
          ))}
        </ul>
      ) : (
        <div className="no-result">无匹配方案，请调整搜索词</div>
      )}
    </>
  );
}

export function UnifiedQuery({
  ctx,
  parentAId,
  parentBId,
  childId,
  onParentAChange,
  onParentBChange,
  onChildChange,
}: UnifiedQueryProps) {
  const parentA = parentAId ? ctx.palByDev.get(parentAId) : undefined;
  const parentB = parentBId ? ctx.palByDev.get(parentBId) : undefined;
  const child = childId ? ctx.palByDev.get(childId) : undefined;
  const result = resolveUnifiedQuery(parentA, parentB, child, ctx);
  const [pairSearchInput, setPairSearchInput] = useState('');
  const pairSearchQuery = useDebouncedValue(pairSearchInput, 200);

  useEffect(() => {
    setPairSearchInput('');
  }, [parentAId, parentBId, childId]);

  const reversePairs = result.pairs ?? [];
  const filteredReversePairs = useMemo(
    () => filterBreedingPairsByPalSearch(reversePairs, ctx.palSearchIndex, pairSearchQuery),
    [reversePairs, ctx.palSearchIndex, pairSearchQuery],
  );

  return (
    <div className="query-panel">
      <p className="query-desc">
        选择 A、B、C 中任意两个即可查询：A + B 求结果，或 A + C / B + C 求缺失的父母
      </p>
      <div className="select-row">
        <PalSelect
          label="父本 A"
          pals={ctx.breedablePals}
          value={parentAId}
          onChange={onParentAChange}
          allowEmpty
          emptyLabel="未指定"
          searchIndex={ctx.palSearchIndex}
        />
        <span className="plus">+</span>
        <PalSelect
          label="母本 B"
          pals={ctx.breedablePals}
          value={parentBId}
          onChange={onParentBChange}
          allowEmpty
          emptyLabel="未指定"
          searchIndex={ctx.palSearchIndex}
        />
        <span className="equals">=</span>
        <PalSelect
          label="子代 C"
          pals={ctx.breedablePals}
          value={childId}
          onChange={onChildChange}
          allowEmpty
          emptyLabel="未指定"
          searchIndex={ctx.palSearchIndex}
        />
      </div>

      {result.kind === 'incomplete' && (
        <div className="no-result">请至少指定两个帕鲁（A+B、A+C 或 B+C）</div>
      )}

      {result.kind === 'forward' && parentA && parentB && (
        <div className="preview-row">
          <PalIcon pal={parentA} size={64} showName />
          <span className="plus">+</span>
          <PalIcon pal={parentB} size={64} showName />
          <span className="arrow">→</span>
          {result.forward ? (
            <div className={`result-card${result.mismatch ? ' result-mismatch' : ''}`}>
              <PalIcon pal={result.forward.child} size={72} showName />
              <MethodTag method={result.forward.method} childRank={result.forward.childRank} />
              <FavoriteButton
                input={createSinglePairFavorite(
                  parentA,
                  parentB,
                  result.forward.child,
                  result.forward.method === 'unique',
                  result.forward.method,
                )}
              />
              {result.mismatch && child && (
                <p className="mismatch-hint">
                  与所选 C（{getDisplayName(child)}）不一致
                </p>
              )}
            </div>
          ) : (
            <div className="no-result">无法配种</div>
          )}
        </div>
      )}

      {(result.kind === 'find_parent_a' || result.kind === 'find_parent_b') &&
        child &&
        (result.kind === 'find_parent_a' ? parentB : parentA) && (
          <div className="reverse-result">
            <ReverseResultHeader
              child={child}
              parentA={result.kind === 'find_parent_b' ? parentA : undefined}
              parentB={result.kind === 'find_parent_a' ? parentB : undefined}
              pairCount={reversePairs.length}
              filteredCount={filteredReversePairs.length}
            />

            <PairResultsList
              pairs={reversePairs}
              child={child}
              ctx={ctx}
              showChild={false}
              twoCol
              searchInput={pairSearchInput}
              filterQuery={pairSearchQuery}
              onSearchInputChange={setPairSearchInput}
              emptyMessage={
                child.canBeChild ? '未找到配种方案' : '该帕鲁无法通过常规配种公式获得'
              }
            />
          </div>
        )}

      {result.kind === 'find_all_pairs' && child && (
        <div className="reverse-result">
          <ReverseResultHeader
            child={child}
            pairCount={reversePairs.length}
            filteredCount={filteredReversePairs.length}
          />

          <PairResultsList
            pairs={reversePairs}
            child={child}
            ctx={ctx}
            showChild
            searchInput={pairSearchInput}
            filterQuery={pairSearchQuery}
            onSearchInputChange={setPairSearchInput}
            emptyMessage={
              child.canBeChild
                ? '未找到配种方案（可能需要特殊组合或同种配种）'
                : '该帕鲁无法通过常规配种公式获得'
            }
          />
        </div>
      )}
    </div>
  );
}
