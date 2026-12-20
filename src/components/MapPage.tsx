import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFavoritesContext } from '../context/FavoritesContext';
import type { BreedingContext } from '../lib/breeding';
import { BackupPanel } from './BackupPanel';
import { worldToGameCoords, gameToWorld, worldToMapPixel } from '../lib/mapProject';
import type { MapFitInset } from '../components/PalworldMap';
import type { MapPoiMarker } from '../types/map';
import { EFFIGY_GROUP, ENEMY_CAMP_FILTER, JOURNAL_FILTER, SKILL_FRUIT_FILTER } from '../types/map';
import { poiData } from '../lib/mapCollected';
import { PalworldMap } from './PalworldMap';



function measureViewportObstruction(stage: HTMLElement): MapFitInset {
  const viewport = stage.querySelector('.palworld-map-viewport');
  const panel = stage.querySelector('.map-sidebar-panel');
  const toggle = stage.querySelector('.map-sidebar-toggle');
  if (!viewport) return { left: 0 };

  const vRect = viewport.getBoundingClientRect();
  let obstructedRight = vRect.left;

  for (const el of [panel, toggle]) {
    if (!el) continue;
    if (!el.classList.contains('is-open')) continue;
    const r = el.getBoundingClientRect();
    if (r.right > vRect.left && r.left < vRect.right) {
      obstructedRight = Math.max(obstructedRight, Math.min(r.right, vRect.right));
    }
  }

  return { left: Math.max(0, Math.round(obstructedRight - vRect.left)) };
}

function buildDefaultEffigyEnabled(): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const m of poiData.markers) {
    if (m.category === 'effigy') map[m.label] = true;
  }
  return map;
}

function countByEffigyLabel(): { label: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const m of poiData.markers) {
    if (m.category !== 'effigy') continue;
    counts.set(m.label, (counts.get(m.label) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => a.label.localeCompare(b.label, 'zh'));
}

const EFFIGY_TYPES = countByEffigyLabel();

function isMarkerVisible(
  marker: MapPoiMarker,
  effigyEnabled: Record<string, boolean>,
  journalEnabled: boolean,
  skillFruitEnabled: boolean,
  enemyCampEnabled: boolean,
): boolean {
  if (marker.category === 'journal') return journalEnabled;
  if (marker.category === 'skill_fruit') return skillFruitEnabled;
  if (marker.category === 'enemy_camp') return enemyCampEnabled;
  if (marker.category === 'effigy') return effigyEnabled[marker.label] ?? false;
  return false;
}

export function MapPage({ ctx }: { ctx: BreedingContext }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [effigyExpanded, setEffigyExpanded] = useState(true);
  const [journalExpanded, setJournalExpanded] = useState(true);
  const [skillFruitExpanded, setSkillFruitExpanded] = useState(true);
  const [enemyCampExpanded, setEnemyCampExpanded] = useState(true);
  const [effigyEnabled, setEffigyEnabled] = useState(buildDefaultEffigyEnabled);
  const [journalEnabled, setJournalEnabled] = useState(true);
  const [skillFruitEnabled, setSkillFruitEnabled] = useState(true);
  const [enemyCampEnabled, setEnemyCampEnabled] = useState(true);
  const [fitInset, setFitInset] = useState<MapFitInset>({ left: 0 });
  const { collectedIds, toggleMarkerCollected, error } = useFavoritesContext();
  const [target, setTarget] = useState<{ x: number; y: number; label: string }>();
  const [invalid, setInvalid] = useState(false);
  const [limit, setLimit] = useState(30);
  const [search, setSearch] = useState('');
  const [missingOnly, setMissingOnly] = useState(false);

  function jump(worldX: number, worldY: number) {
    const point = worldToMapPixel(worldX, worldY);
    setInvalid(!point);
    if (!point) return;
    const game = worldToGameCoords(worldX, worldY);
    setTarget({ ...point, label: game.x + ', ' + game.y });
  }

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const updateInset = () => {
      setFitInset(measureViewportObstruction(stage));
    };

    updateInset();

    const ro = new ResizeObserver(updateInset);
    ro.observe(stage);
    const viewport = stage.querySelector('.palworld-map-viewport');
    const panel = stage.querySelector('.map-sidebar-panel');
    const toggle = stage.querySelector('.map-sidebar-toggle');
    if (viewport) ro.observe(viewport);
    if (panel) ro.observe(panel);
    if (toggle) ro.observe(toggle);

    panel?.addEventListener('transitionend', updateInset);

    return () => {
      ro.disconnect();
      panel?.removeEventListener('transitionend', updateInset);
    };
  }, [sidebarOpen]);

  const visibleMarkers = useMemo(
    () =>
      poiData.markers.filter((m) =>
        isMarkerVisible(m, effigyEnabled, journalEnabled, skillFruitEnabled, enemyCampEnabled),
      ),
    [effigyEnabled, journalEnabled, skillFruitEnabled, enemyCampEnabled],
  );

  const effigyAllChecked = EFFIGY_TYPES.every((t) => effigyEnabled[t.label]);
  const effigySomeChecked = EFFIGY_TYPES.some((t) => effigyEnabled[t.label]);

  const toggleEffigyLabel = (label: string) => {
    setEffigyEnabled((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const toggleAllEffigy = () => {
    const next = !effigyAllChecked;
    setEffigyEnabled((prev) => {
      const updated = { ...prev };
      for (const t of EFFIGY_TYPES) updated[t.label] = next;
      return updated;
    });
  };

  const matches = visibleMarkers.filter((m) =>
    (!missingOnly || !collectedIds.has(m.id)) && m.label.includes(search.trim()));

  const sidebarPanel = (
    <div className={`map-sidebar-panel${sidebarOpen ? ' is-open' : ''}`}>
      <aside className="map-sidebar" aria-label="地图标记筛选" aria-hidden={!sidebarOpen}>
        <div className="map-sidebar-scroll">
        <div className="map-sidebar-head">
          <h2 className="map-sidebar-title">地图标记</h2>
          <p className="map-sidebar-desc">已获取 {collectedIds.size} / {poiData.markers.length} · 当前显示 {visibleMarkers.length}</p>
        </div>

        <BackupPanel ctx={ctx} />
        <form className="coord-jump" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const { worldX, worldY } = gameToWorld(Number(form.get('x')), Number(form.get('y')));
          jump(worldX, worldY);
        }}>
          <input required type="number" name="x" placeholder="游戏 X" aria-label="游戏 X" />
          <input required type="number" name="y" placeholder="游戏 Y" aria-label="游戏 Y" />
          <button>定位</button>
        </form>
        {invalid && <p className="review-note" role="alert">坐标超出主岛范围</p>}
        <details className="poi-list">
          <summary>点位列表 · {matches.length}</summary>
          <input type="search" placeholder="筛选名称" value={search} onChange={(e) => setSearch(e.target.value)} />
          <label><input type="checkbox" checked={missingOnly} onChange={(e) => setMissingOnly(e.target.checked)} /> 仅未获取</label>
          {matches.slice(0, limit).map((marker) => {
            const coords = worldToGameCoords(marker.worldX, marker.worldY);
            return <div className="poi-row" key={marker.id}>
              <input type="checkbox" aria-label={'已获取 ' + marker.label + ' ' + coords.x + ',' + coords.y}
                checked={collectedIds.has(marker.id)} onChange={() => toggleMarkerCollected(marker.id)} />
              <button type="button" onClick={() => jump(marker.worldX, marker.worldY)}>
                {marker.label} <small>{coords.x}, {coords.y}</small>
              </button>
            </div>;
          })}
          {limit < matches.length && <button onClick={() => setLimit(limit + 30)}>显示更多</button>}
        </details>
        <div className="map-filter-group">
          <div className="map-filter-group-head">
            <button
              type="button"
              className="map-filter-group-toggle"
              aria-expanded={effigyExpanded}
              onClick={() => setEffigyExpanded((v) => !v)}
            >
              <span className="map-filter-chevron" aria-hidden="true">
                {effigyExpanded ? '▾' : '▸'}
              </span>
              <span
                className="map-filter-dot map-filter-dot-lg"
                style={{ background: EFFIGY_GROUP.color }}
              />
              <span className="map-filter-group-label">{EFFIGY_GROUP.label}</span>
              <span className="map-filter-group-count">{poiData.meta.counts.effigy}</span>
            </button>
            <label
              className="map-filter-group-all"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
            >
              <input
                type="checkbox"
                checked={effigyAllChecked}
                ref={(el) => {
                  if (el) el.indeterminate = effigySomeChecked && !effigyAllChecked;
                }}
                onChange={toggleAllEffigy}
              />
              全选
            </label>
          </div>

          {effigyExpanded && (
            <div className="map-filter-group-body">
              <p className="map-filter-group-desc">{EFFIGY_GROUP.description}</p>
              <ul className="map-filter-sublist">
                {EFFIGY_TYPES.map(({ label, count }) => {
                  const checked = effigyEnabled[label] ?? false;
                  return (
                    <li key={label}>
                      <label
                        className={`map-filter-item map-filter-item-sub${checked ? ' is-active' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleEffigyLabel(label)}
                        />
                        <span className="map-filter-text">
                          <span className="map-filter-label">{label}</span>
                        </span>
                        <span className="map-filter-count">{count}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        <div className="map-filter-group">
          <div className="map-filter-group-head">
            <button
              type="button"
              className="map-filter-group-toggle"
              aria-expanded={journalExpanded}
              onClick={() => setJournalExpanded((v) => !v)}
            >
              <span className="map-filter-chevron" aria-hidden="true">
                {journalExpanded ? '▾' : '▸'}
              </span>
              <span
                className="map-filter-dot map-filter-dot-lg"
                style={{ background: JOURNAL_FILTER.color }}
              />
              <span className="map-filter-group-label">{JOURNAL_FILTER.label}</span>
              <span className="map-filter-group-count">{poiData.meta.counts.journal}</span>
            </button>
          </div>

          {journalExpanded && (
            <div className="map-filter-group-body">
              <ul className="map-filter-list">
                <li>
                  <label className={`map-filter-item${journalEnabled ? ' is-active' : ''}`}>
                    <input
                      type="checkbox"
                      checked={journalEnabled}
                      onChange={() => setJournalEnabled((v) => !v)}
                    />
                    <span className="map-filter-text">
                      <span className="map-filter-label">{JOURNAL_FILTER.label}</span>
                      <span className="map-filter-meta">{JOURNAL_FILTER.description}</span>
                    </span>
                  </label>
                </li>
              </ul>
            </div>
          )}
        </div>

        <div className="map-filter-group">
          <div className="map-filter-group-head">
            <button
              type="button"
              className="map-filter-group-toggle"
              aria-expanded={skillFruitExpanded}
              onClick={() => setSkillFruitExpanded((v) => !v)}
            >
              <span className="map-filter-chevron" aria-hidden="true">
                {skillFruitExpanded ? '▾' : '▸'}
              </span>
              <span
                className="map-filter-dot map-filter-dot-lg"
                style={{ background: SKILL_FRUIT_FILTER.color }}
              />
              <span className="map-filter-group-label">{SKILL_FRUIT_FILTER.label}</span>
              <span className="map-filter-group-count">{poiData.meta.counts.skill_fruit}</span>
            </button>
          </div>

          {skillFruitExpanded && (
            <div className="map-filter-group-body">
              <ul className="map-filter-list">
                <li>
                  <label className={`map-filter-item${skillFruitEnabled ? ' is-active' : ''}`}>
                    <input
                      type="checkbox"
                      checked={skillFruitEnabled}
                      onChange={() => setSkillFruitEnabled((v) => !v)}
                    />
                    <span className="map-filter-text">
                      <span className="map-filter-label">{SKILL_FRUIT_FILTER.label}</span>
                      <span className="map-filter-meta">{SKILL_FRUIT_FILTER.description}</span>
                    </span>
                  </label>
                </li>
              </ul>
            </div>
          )}
        </div>

        <div className="map-filter-group">
          <div className="map-filter-group-head">
            <button
              type="button"
              className="map-filter-group-toggle"
              aria-expanded={enemyCampExpanded}
              onClick={() => setEnemyCampExpanded((v) => !v)}
            >
              <span className="map-filter-chevron" aria-hidden="true">
                {enemyCampExpanded ? '▾' : '▸'}
              </span>
              <span
                className="map-filter-dot map-filter-dot-lg"
                style={{ background: ENEMY_CAMP_FILTER.color }}
              />
              <span className="map-filter-group-label">{ENEMY_CAMP_FILTER.label}</span>
              <span className="map-filter-group-count">{poiData.meta.counts.enemy_camp}</span>
            </button>
          </div>

          {enemyCampExpanded && (
            <div className="map-filter-group-body">
              <ul className="map-filter-list">
                <li>
                  <label className={`map-filter-item${enemyCampEnabled ? ' is-active' : ''}`}>
                    <input
                      type="checkbox"
                      checked={enemyCampEnabled}
                      onChange={() => setEnemyCampEnabled((v) => !v)}
                    />
                    <span className="map-filter-text">
                      <span className="map-filter-label">{ENEMY_CAMP_FILTER.label}</span>
                      <span className="map-filter-meta">{ENEMY_CAMP_FILTER.description}</span>
                    </span>
                  </label>
                </li>
              </ul>
            </div>
          )}
        </div>

        <p className="map-sidebar-foot">
          共显示 {visibleMarkers.length} / {poiData.markers.length} 个标点
        </p>
        </div>
      </aside>
    </div>
  );

  return (
    <div className="map-page">
      {error && <div className="profile-error" role="alert">{error}</div>}
      <div className="map-stage" ref={stageRef}>
        <PalworldMap
          className="map-page-widget"
          fitMode="height"
          fitInset={fitInset}
          target={target}
          markers={visibleMarkers}
          collectedMarkerIds={collectedIds}
          onToggleMarkerCollected={toggleMarkerCollected}
          sidebarPanel={sidebarPanel}
          sidebarToggle={
            <button
              type="button"
              className={`map-sidebar-toggle${sidebarOpen ? ' is-open' : ''}`}
              aria-label={sidebarOpen ? '收起标记筛选' : '展开标记筛选'}
              aria-expanded={sidebarOpen}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => setSidebarOpen((v) => !v)}
            >
              {sidebarOpen ? '‹' : '›'}
            </button>
          }
        />
      </div>
    </div>
  );
}
