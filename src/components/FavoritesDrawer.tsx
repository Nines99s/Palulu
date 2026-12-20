import { BackupPanel } from './BackupPanel';
import { reviewFavorite } from '../lib/personalData';
import { conditionLabel } from '../lib/breeding';
import { useEffect, useMemo, useState } from 'react';
import type { BreedingContext } from '../lib/breeding';
import { formatChainLabel, formatSinglePairLabel } from '../lib/favorites';
import { filterPalSearch } from '../lib/palSearch';
import { useFavoritesContext } from '../context/FavoritesContext';
import type { Pal } from '../types/breeding';
import type { ChainFavorite, Favorite, SinglePairFavorite } from '../types/favorites';

interface FavoritesDrawerProps {
  onRestore: (favorite: Favorite) => void;
  open: boolean;
  onClose: () => void;
  ctx: BreedingContext;
}

function FavoriteMiniIcon({ pal, size = 32 }: { pal: Pal; size?: number }) {
  return (
    <img
      className="favorite-mini-icon"
      src={pal.iconUrl}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      onError={(e) => {
        (e.target as HTMLImageElement).style.visibility = 'hidden';
      }}
    />
  );
}

function FavoriteIconDivider({ children }: { children: string }) {
  return <span className="favorite-icon-divider">{children}</span>;
}

function UnfavoriteConfirmModal({
  favorite,
  onConfirm,
  onCancel,
}: {
  favorite: Favorite;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const label =
    favorite.kind === 'single_pair'
      ? formatSinglePairLabel(favorite)
      : formatChainLabel(favorite);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onCancel();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  return (
    <div className="confirm-modal-root" role="presentation">
      <button
        type="button"
        className="confirm-modal-overlay"
        aria-label="关闭确认框"
        onClick={onCancel}
      />
      <div className="confirm-modal" role="alertdialog" aria-labelledby="unfavorite-title">
        <h3 id="unfavorite-title">取消收藏</h3>
        <p>确定要取消收藏这条配种方案吗？</p>
        <p className="confirm-modal-preview">{label}</p>
        <div className="confirm-modal-actions">
          <button type="button" className="confirm-modal-btn secondary" onClick={onCancel}>
            保留
          </button>
          <button type="button" className="confirm-modal-btn danger" onClick={onConfirm}>
            确认取消
          </button>
        </div>
      </div>
    </div>
  );
}

function FavoriteItem({
  favorite,
  ctx,
  onRestore,
  onRequestUnfavorite,
}: {
  favorite: Favorite;
  ctx: BreedingContext;
  onRestore: (favorite: Favorite) => void;
  onRequestUnfavorite: (favorite: Favorite) => void;
}) {
  if (favorite.kind === 'single_pair') {
    return (
      <SinglePairItem favorite={favorite} ctx={ctx} onRestore={onRestore} onRequestUnfavorite={onRequestUnfavorite} />
    );
  }
  return <ChainItem favorite={favorite} ctx={ctx} onRestore={onRestore} onRequestUnfavorite={onRequestUnfavorite} />;
}

function ReviewNote({ favorite, ctx, onRestore }: {
  favorite: Favorite & { savedVersion?: string };
  ctx: BreedingContext;
  onRestore: (favorite: Favorite) => void;
}) {
  const notes = reviewFavorite(favorite, ctx);
  return <>
    <p className="favorite-meta">收藏于 {favorite.savedVersion ?? '旧版'} · {notes.length ? '请复核' : '当前有效'}</p>
    {notes.map((note) => <p className="review-note" key={note}>{note}</p>)}
    <button className="restore-query" onClick={() => onRestore(favorite)}>
      {favorite.kind === 'chain' ? '按起终点重查' : '重新查询'}
    </button>
  </>;
}

function SinglePairItem({
  favorite,
  ctx,
  onRestore,
  onRequestUnfavorite,
}: {
  favorite: SinglePairFavorite;
  ctx: BreedingContext;
  onRestore: (favorite: Favorite) => void;
  onRequestUnfavorite: (favorite: Favorite) => void;
}) {
  const parentA = ctx.palByDev.get(favorite.parentADevName);
  const parentB = ctx.palByDev.get(favorite.parentBDevName);
  const result = ctx.palByDev.get(favorite.resultDevName);
  const current = parentA && parentB && ctx.breedAll(parentA, parentB)
    .find((outcome) => outcome.child.devName === favorite.resultDevName);

  return (
    <li className="favorite-item">
      <div className="favorite-item-main">
        <span className="favorite-kind-tag">单步</span>
        {(parentA || parentB || result) && (
          <div className="favorite-icon-row">
            {parentA && <FavoriteMiniIcon pal={parentA} />}
            {parentA && parentB && <FavoriteIconDivider>+</FavoriteIconDivider>}
            {parentB && <FavoriteMiniIcon pal={parentB} />}
            {result && (parentA || parentB) && <FavoriteIconDivider>→</FavoriteIconDivider>}
            {result && <FavoriteMiniIcon pal={result} />}
          </div>
        )}
        <p className="favorite-title">{formatSinglePairLabel(favorite)}</p>
        <p className="favorite-meta">
          结果：{favorite.resultNameZh}
          {current?.method === 'unique' && ' · 特殊配种'}
          {current && parentA && parentB && current.sexA && ' · ' + conditionLabel(parentA, parentB, current)}
          {!current && ' · 当前版本未匹配，请复核'}
        </p>
        <ReviewNote favorite={favorite} ctx={ctx} onRestore={onRestore} />
      </div>
      <button
        type="button"
        className="favorite-unfavorite-btn"
        aria-label="取消收藏"
        onClick={() => onRequestUnfavorite(favorite)}
      >
        取消收藏
      </button>
    </li>
  );
}

function ChainItem({
  favorite,
  ctx,
  onRestore,
  onRequestUnfavorite,
}: {
  favorite: ChainFavorite;
  ctx: BreedingContext;
  onRestore: (favorite: Favorite) => void;
  onRequestUnfavorite: (favorite: Favorite) => void;
}) {
  const start = ctx.palByDev.get(favorite.startDevName);
  const goal = ctx.palByDev.get(favorite.goalDevName);

  return (
    <li className="favorite-item">
      <div className="favorite-item-main">
        <span className="favorite-kind-tag">链路</span>
        {(start || goal) && (
          <div className="favorite-icon-row">
            {start && <FavoriteMiniIcon pal={start} />}
            {start && goal && <FavoriteIconDivider>→ … →</FavoriteIconDivider>}
            {goal && <FavoriteMiniIcon pal={goal} />}
          </div>
        )}
        <p className="favorite-title">{formatChainLabel(favorite)}</p>
        <ol className="favorite-chain-steps">
          {favorite.steps.map((step, i) => {
            const lineage = ctx.palByDev.get(step.lineageDevName);
            const mate = ctx.palByDev.get(step.mateDevName);
            const child = ctx.palByDev.get(step.childDevName);
            const current = lineage && mate && ctx.breedAll(lineage, mate).find((r) => r.child === child);
            return (
              <li key={`${step.lineageDevName}+${step.mateDevName}-${i}`} className="favorite-chain-step">
                <div className="favorite-step-icons">
                  {lineage && <FavoriteMiniIcon pal={lineage} size={24} />}
                  <FavoriteIconDivider>+</FavoriteIconDivider>
                  {mate && <FavoriteMiniIcon pal={mate} size={24} />}
                  <FavoriteIconDivider>→</FavoriteIconDivider>
                  {child && <FavoriteMiniIcon pal={child} size={24} />}
                </div>
                <span className="favorite-step-text">
                  {current && lineage && mate && current.sexA
                    ? conditionLabel(lineage, mate, current)
                    : step.lineageNameZh + ' + ' + step.mateNameZh} → {step.childNameZh}
                  {!current && '（当前版本未匹配）'}
                </span>
              </li>
            );
          })}
        </ol>
        <ReviewNote favorite={favorite} ctx={ctx} onRestore={onRestore} />
      </div>
      <button
        type="button"
        className="favorite-unfavorite-btn"
        aria-label="取消收藏"
        onClick={() => onRequestUnfavorite(favorite)}
      >
        取消收藏
      </button>
    </li>
  );
}

export function FavoritesDrawer({ open, onClose, ctx, onRestore }: FavoritesDrawerProps) {
  const { favorites, removeFavorite } = useFavoritesContext();
  const [query, setQuery] = useState('');
  const [pendingUnfavorite, setPendingUnfavorite] = useState<Favorite | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (pendingUnfavorite) setPendingUnfavorite(null);
        else onClose();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose, pendingUnfavorite]);

  useEffect(() => {
    if (!open) return;
    document.documentElement.classList.add('drawer-open');
    return () => document.documentElement.classList.remove('drawer-open');
  }, [open]);

  useEffect(() => {
    if (!open) setPendingUnfavorite(null);
  }, [open]);

  const resultSearchIndex = ctx.allSearchIndex;

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return favorites;

    const matchedPals = filterPalSearch(resultSearchIndex, q);
    const matchedDevNames = new Set(matchedPals.map((p) => p.devName));

    return favorites.filter((fav) => {
      if (matchedDevNames.has(fav.resultDevName)) return true;
      const text = [
        fav.resultNameZh,
        fav.resultNameEn,
        fav.kind === 'chain' ? fav.startNameZh : '',
        fav.kind === 'chain' ? fav.goalNameZh : '',
      ]
        .join(' ')
        .toLowerCase();
      return text.includes(q.toLowerCase());
    });
  }, [favorites, query, resultSearchIndex]);

  function confirmUnfavorite() {
    if (!pendingUnfavorite) return;
    removeFavorite(pendingUnfavorite.id);
    setPendingUnfavorite(null);
  }

  if (!open) return null;

  return (
    <div className="drawer-root" role="presentation">
      <button type="button" className="drawer-overlay" aria-label="关闭收藏夹" onClick={onClose} />
      <aside className="drawer-panel" role="dialog" aria-label="收藏夹">
        <header className="drawer-header">
          <h2>收藏夹</h2>
          <button type="button" className="drawer-close-btn" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </header>

        <div className="drawer-search">
          <input
            className="drawer-search-input"
            type="text"
            placeholder="按结果帕鲁搜索（中文 / 拼音）"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="drawer-body">
          <BackupPanel ctx={ctx} />
          {filtered.length === 0 ? (
            <p className="drawer-empty">
              {favorites.length === 0 ? '暂无收藏，可在查询结果中点击 ☆ 收藏' : '无匹配收藏'}
            </p>
          ) : (
            <ul className="favorite-list">
              {filtered.map((favorite) => (
                <FavoriteItem
                  onRestore={onRestore}
                  key={favorite.id}
                  favorite={favorite}
                  ctx={ctx}
                  onRequestUnfavorite={setPendingUnfavorite}
                />
              ))}
            </ul>
          )}
        </div>

        <footer className="drawer-footer">
          共 {favorites.length} 条收藏
          {query && ` · 筛选 ${filtered.length} 条`}
        </footer>
      </aside>

      {pendingUnfavorite && (
        <UnfavoriteConfirmModal
          favorite={pendingUnfavorite}
          onConfirm={confirmUnfavorite}
          onCancel={() => setPendingUnfavorite(null)}
        />
      )}
    </div>
  );
}
