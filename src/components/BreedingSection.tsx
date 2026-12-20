import type { Favorite } from '../types/favorites';
import { useEffect, useState, useTransition } from 'react';
import type { AppMode, Sex } from '../types/breeding';
import type { BreedingContext } from '../lib/breeding';
import { useFavoritesContext } from '../context/FavoritesContext';
import { useAppNavigation } from '../context/AppNavigationContext';
import { UnifiedQuery } from './BreedingQuery';
import { ChainQuery } from './ChainQuery';
import { TreeQuery } from './TreeQuery';
import { FavoritesDrawer } from './FavoritesDrawer';
import { FavoritesSidebarButton } from './FavoritesSidebarButton';
import { AppHeader } from './AppHeader';

interface BreedingSectionProps {
  ctx: BreedingContext;
  onBackHome: () => void;
}

export function BreedingSection({ ctx, onBackHome }: BreedingSectionProps) {
  const { data } = ctx;
  const { favorites, error } = useFavoritesContext();
  const { consumeBreedingIntent } = useAppNavigation();
  const [, startTabTransition] = useTransition();

  const [mode, setMode] = useState<AppMode>('single');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [parentAId, setParentAId] = useState('');
  const [parentBId, setParentBId] = useState('');
  const [childId, setChildId] = useState('');
  const [chainStartId, setChainStartId] = useState('');
  const [chainGoalId, setChainGoalId] = useState('');

  useEffect(() => {
    const intent = consumeBreedingIntent();
    if (!intent) return;
    if (intent.childDevName) {
      setChildId(intent.childDevName);
      setMode('single');
    }
    if (intent.startDevName) {
      setChainStartId(intent.startDevName);
    }
    if (intent.goalDevName) {
      setChainGoalId(intent.goalDevName);
      setMode('chain');
    }
  }, [consumeBreedingIntent]);

  const [initialChoice, setInitialChoice] = useState<{ pair: string; sex: Sex }>();
  const [revision, setRevision] = useState(0);
  function restore(f: Favorite) {
    const available = (id: string) => ctx.palByDev.get(id)?.canParent ? id : '';
    if (f.kind === 'single_pair') {
      const a = ctx.palByDev.get(f.parentADevName), b = ctx.palByDev.get(f.parentBDevName);
      setParentAId(available(f.parentADevName));
      setParentBId(available(f.parentBDevName));
      const matches = a && b && ctx.breedAll(a, b).find((r) => r.child.devName === f.resultDevName);
      setInitialChoice(matches?.sexA ? { pair: f.parentADevName + '+' + f.parentBDevName, sex: matches.sexA } : undefined);
      setChildId(matches ? f.resultDevName : '');
      setMode('single');
    } else {
      setChainStartId(available(f.startDevName));
      setChainGoalId(available(f.goalDevName));
      setMode('chain');
    }
    setRevision((n) => n + 1);
    setDrawerOpen(false);
  }

  function switchMode(next: AppMode) {
    startTabTransition(() => setMode(next));
  }

  return (
    <>
      <FavoritesSidebarButton count={favorites.length} onClick={() => setDrawerOpen(true)} />
      {error && <div role="alert" className="profile-error">{error}</div>}
      <FavoritesDrawer onRestore={restore} open={drawerOpen} onClose={() => setDrawerOpen(false)} ctx={ctx} />

      <AppHeader
        pals={ctx.breedablePals}
        breedableCount={data.meta.breedableCount}
        uniqueBreedCount={data.meta.uniqueBreedCount}
        title="配种查询"
        subtitle={`Palworld ${data.meta.dataVersion} · ${data.meta.breedableCount} 只可配种 · ${data.meta.uniqueBreedCount} 条跨物种规则`}
        showBack
        onBack={onBackHome}
      />

      <main className="main">
        <div className="mode-tabs">
          <button
            type="button"
            className={mode === 'single' ? 'active' : ''}
            onClick={() => switchMode('single')}
          >
            单步查询
            <span className="tab-hint">A + B = C</span>
          </button>
          <button
            type="button"
            className={mode === 'chain' ? 'active' : ''}
            onClick={() => switchMode('chain')}
          >
            链路查询
            <span className="tab-hint">A → … → E（最长 5 步）</span>
          </button>
          <button
            type="button"
            className={mode === 'tree' ? 'active' : ''}
            onClick={() => switchMode('tree')}
          >
            配种树
            <span className="tab-hint">词条传递 · 素材展开</span>
          </button>
        </div>

        <section className="card">
          {mode === 'single' ? (
            <UnifiedQuery key={revision} initialChoice={initialChoice}
              ctx={ctx}
              parentAId={parentAId}
              parentBId={parentBId}
              childId={childId}
              onParentAChange={setParentAId}
              onParentBChange={setParentBId}
              onChildChange={setChildId}
            />
          ) : mode === 'chain' ? (
            <ChainQuery
              ctx={ctx}
              startId={chainStartId}
              goalId={chainGoalId}
              onStartChange={setChainStartId}
              onGoalChange={setChainGoalId}
            />
          ) : (
            <TreeQuery
              ctx={ctx}
              startId={chainStartId}
              goalId={chainGoalId}
              onStartChange={setChainStartId}
              onGoalChange={setChainGoalId}
            />
          )}
        </section>

        <footer className="footer">
          <p>© {new Date().getFullYear()} Nines99 · 著作权所有</p>
        </footer>
      </main>
    </>
  );
}
