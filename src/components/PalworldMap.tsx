import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  MAP_MAX_ZOOM,
  MAP_TILE_BG,
  MAP_TILE_SIZE,
  clampZoom,
  localTileUrl,
  mapPixelSize,
  remoteTileUrl,
  tileRenderScale,
  tileZoomLevel,
  tilesPerSide,
  type MapTileCoord,
} from '../lib/mapTiles';
import { worldToScreen, worldToGameCoords } from '../lib/mapProject';
import type { MapPoiMarker } from '../types/map';

interface ViewportSize {
  width: number;
  height: number;
}

interface Pan {
  x: number;
  y: number;
}

export type MapFitMode = 'contain' | 'width' | 'height';

export interface MapFitInset {
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
}

function resolveInset(inset?: MapFitInset) {
  return {
    left: inset?.left ?? 0,
    right: inset?.right ?? 0,
    top: inset?.top ?? 0,
    bottom: inset?.bottom ?? 0,
  };
}

function computeFitView(
  viewport: ViewportSize,
  fitMode: MapFitMode = 'contain',
  inset?: MapFitInset,
): { zoom: number; pan: Pan } {
  const pad = resolveInset(inset);
  const visibleW = Math.max(1, viewport.width - pad.left - pad.right);
  const visibleH = Math.max(1, viewport.height - pad.top - pad.bottom);

  if (fitMode === 'width') {
    const fitZoom = clampZoom(Math.log2(visibleW / MAP_TILE_SIZE));
    const displaySize = mapPixelSize(fitZoom);
    return {
      zoom: fitZoom,
      pan: {
        x: pad.left,
        y: pad.top + (visibleH - displaySize) / 2,
      },
    };
  }

  if (fitMode === 'height') {
    const fitZoom = clampZoom(Math.log2(visibleH / MAP_TILE_SIZE));
    const displaySize = mapPixelSize(fitZoom);
    return {
      zoom: fitZoom,
      pan: {
        x: pad.left + (visibleW - displaySize) / 2,
        y: pad.top,
      },
    };
  }

  const margin = 0.94;
  const fitZoom = Math.log2((Math.min(visibleW, visibleH) * margin) / MAP_TILE_SIZE);
  const zoom = clampZoom(fitZoom);
  const displaySize = mapPixelSize(zoom);
  return {
    zoom,
    pan: {
      x: pad.left + (visibleW - displaySize) / 2,
      y: pad.top + (visibleH - displaySize) / 2,
    },
  };
}

function getVisibleTiles(
  zoom: number,
  pan: Pan,
  viewport: ViewportSize,
): MapTileCoord[] {
  const tileZ = tileZoomLevel(zoom);
  const scale = tileRenderScale(zoom);
  const side = tilesPerSide(tileZ);

  const left = -pan.x / scale;
  const top = -pan.y / scale;
  const right = (viewport.width - pan.x) / scale;
  const bottom = (viewport.height - pan.y) / scale;

  const x0 = Math.max(0, Math.floor(left / MAP_TILE_SIZE));
  const y0 = Math.max(0, Math.floor(top / MAP_TILE_SIZE));
  const x1 = Math.min(side - 1, Math.floor(right / MAP_TILE_SIZE));
  const y1 = Math.min(side - 1, Math.floor(bottom / MAP_TILE_SIZE));

  const tiles: MapTileCoord[] = [];
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      tiles.push({ z: tileZ, x, y });
    }
  }
  return tiles;
}

const BUTTON_ZOOM_STEP = 0.45;

/** 鼠标滚轮 / 触控板捏合 → 缩放；触控板双指滑动 → 平移 */
function isPanWheel(event: WheelEvent): boolean {
  if (event.ctrlKey || event.metaKey) return false;

  const absX = Math.abs(event.deltaX);
  const absY = Math.abs(event.deltaY);

  // 触控板水平/斜向双指滑动
  if (absX > 2 && absX >= absY * 0.4) return true;

  // 触控板平滑小步进滚动（与鼠标滚轮大步进区分）
  if (event.deltaMode === WheelEvent.DOM_DELTA_PIXEL && absY < 40 && absX < 10) {
    return true;
  }

  return false;
}

function isZoomWheel(event: WheelEvent): boolean {
  if (event.ctrlKey || event.metaKey) return true;
  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) return true;
  if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) return true;
  return !isPanWheel(event);
}

function wheelDeltaToZoomDelta(event: WheelEvent): number {
  let raw: number;
  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
    raw = -event.deltaY * 0.05;
  } else if (event.deltaMode === WheelEvent.DOM_DELTA_PIXEL) {
    raw = -event.deltaY * 0.0012;
  } else {
    raw = -event.deltaY * 0.035;
  }
  return Math.sign(raw) * Math.min(Math.abs(raw), 0.1);
}

function zoomTowardPoint(
  zoom: number,
  pan: Pan,
  delta: number,
  focalX: number,
  focalY: number,
): { zoom: number; pan: Pan } {
  const nextZoom = clampZoom(zoom + delta);
  if (nextZoom === zoom) return { zoom, pan };

  const oldSize = mapPixelSize(zoom);
  const newSize = mapPixelSize(nextZoom);
  const worldX = (focalX - pan.x) / oldSize;
  const worldY = (focalY - pan.y) / oldSize;

  return {
    zoom: nextZoom,
    pan: {
      x: focalX - worldX * newSize,
      y: focalY - worldY * newSize,
    },
  };
}

interface MapTileImageProps {
  tile: MapTileCoord;
  onUnavailable: () => void;
  preferLocal: boolean;
}

function MapTileImage({ tile, preferLocal, onUnavailable }: MapTileImageProps) {
  const [src, setSrc] = useState(() =>
    preferLocal ? localTileUrl(tile.z, tile.x, tile.y) : remoteTileUrl(tile.z, tile.x, tile.y),
  );

  return (
    <img
      className="palworld-map-tile"
      src={src}
      alt=""
      draggable={false}
      loading="lazy"
      decoding="async"
      style={{
        left: tile.x * MAP_TILE_SIZE,
        top: tile.y * MAP_TILE_SIZE,
        width: MAP_TILE_SIZE,
        height: MAP_TILE_SIZE,
      }}
      onError={(event) => {
        if (preferLocal && src === localTileUrl(tile.z, tile.x, tile.y)) {
          setSrc(remoteTileUrl(tile.z, tile.x, tile.y));
        } else {
          event.currentTarget.hidden = true;
          onUnavailable();
        }
      }}
    />
  );
}

export interface PalworldMapProps {
  /** 优先使用 public/map/ 本地瓦片（离线/Electron 打包） */
  preferLocalTiles?: boolean;
  /** contain：完整显示；width：宽度铺满；height：高度铺满并横向居中 */
  fitMode?: MapFitMode;
  /** fit 时排除的区域（如侧边栏遮挡） */
  fitInset?: MapFitInset;
  markers?: MapPoiMarker[];
  target?: { x: number; y: number; label: string };
  /** 已获取的标点 id 集合 */
  collectedMarkerIds?: ReadonlySet<string>;
  onToggleMarkerCollected?: (markerId: string) => void;
  /** 与视口同高的左侧筛选面板 */
  sidebarPanel?: ReactNode;
  /** 地图视口内左侧悬浮控件（如侧边栏折叠钮） */
  sidebarToggle?: ReactNode;
  className?: string;
}

export function PalworldMap({
  preferLocalTiles = false,
  fitMode = 'contain',
  fitInset,
  markers = [],
  target,
  collectedMarkerIds,
  onToggleMarkerCollected,
  sidebarPanel,
  sidebarToggle,
  className,
}: PalworldMapProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; panX: number; panY: number } | null>(
    null,
  );

  const [viewport, setViewport] = useState<ViewportSize>({ width: 640, height: 420 });
  const [zoom, setZoom] = useState(0);
  const [pan, setPan] = useState<Pan>({ x: 0, y: 0 });
  const [offline, setOffline] = useState(false);
  const [retry, setRetry] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [hoveredMarker, setHoveredMarker] = useState<{
    marker: MapPoiMarker;
    screen: { x: number; y: number };
  } | null>(null);

  useEffect(() => {
    const node = viewportRef.current;
    if (!node) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setViewport({ width: Math.round(width), height: Math.round(height) });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const insetKey = `${fitInset?.left ?? 0}|${fitInset?.right ?? 0}|${fitInset?.top ?? 0}|${fitInset?.bottom ?? 0}`;
  const lastAutoFitKeyRef = useRef('');

  const resetView = useCallback(() => {
    const fit = computeFitView(viewport, fitMode, fitInset);
    setZoom(fit.zoom);
    setPan(fit.pan);
    lastAutoFitKeyRef.current = '';
  }, [viewport, fitMode, fitInset]);

  useEffect(() => {
    if (viewport.width <= 0 || viewport.height <= 0) return;

    const autoFitKey = `${viewport.width}x${viewport.height}|${insetKey}|${fitMode}`;
    if (lastAutoFitKeyRef.current === autoFitKey) return;

    lastAutoFitKeyRef.current = autoFitKey;
    const fit = computeFitView(viewport, fitMode, fitInset);
    setZoom(fit.zoom);
    setPan(fit.pan);
  }, [viewport, fitMode, fitInset, insetKey]);

  const tileZ = tileZoomLevel(zoom);
  const renderScale = tileRenderScale(zoom);
  const layerSize = mapPixelSize(tileZ);

  const stateRef = useRef({ zoom, pan });
  stateRef.current = { zoom, pan };

  const visibleTiles = useMemo(
    () => getVisibleTiles(zoom, pan, viewport),
    [zoom, pan, viewport],
  );

  useEffect(() => {
    const node = viewportRef.current;
    if (!node) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const { zoom: currentZoom, pan: currentPan } = stateRef.current;

      if (isZoomWheel(event)) {
        const rect = node.getBoundingClientRect();
        const focalX = event.clientX - rect.left;
        const focalY = event.clientY - rect.top;
        const delta = wheelDeltaToZoomDelta(event);
        const next = zoomTowardPoint(currentZoom, currentPan, delta, focalX, focalY);
        setZoom(next.zoom);
        setPan(next.pan);
      } else {
        setPan({
          x: currentPan.x - event.deltaX,
          y: currentPan.y - event.deltaY,
        });
      }
    };

    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, []);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      const target = event.target as HTMLElement;
      if (target.closest('button, a, input, label, [role="button"], .map-sidebar-toggle')) {
        return;
      }
      setHoveredMarker(null);
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      setIsDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [pan],
  );

  const handlePointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setPan({
      x: drag.panX + (event.clientX - drag.startX),
      y: drag.panY + (event.clientY - drag.startY),
    });
  }, []);

  const finishDrag = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setIsDragging(false);
    setHoveredMarker(null);
    event.currentTarget.releasePointerCapture(event.pointerId);
  }, []);

  const handleDoubleClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return;
      const focalX = event.clientX - rect.left;
      const focalY = event.clientY - rect.top;
      const next = zoomTowardPoint(zoom, pan, BUTTON_ZOOM_STEP, focalX, focalY);
      setZoom(next.zoom);
      setPan(next.pan);
    },
    [zoom, pan],
  );

  const zoomIn = useCallback(() => {
    const next = zoomTowardPoint(zoom, pan, BUTTON_ZOOM_STEP, viewport.width / 2, viewport.height / 2);
    setZoom(next.zoom);
    setPan(next.pan);
  }, [zoom, pan, viewport]);

  const zoomOut = useCallback(() => {
    const next = zoomTowardPoint(zoom, pan, -BUTTON_ZOOM_STEP, viewport.width / 2, viewport.height / 2);
    setZoom(next.zoom);
    setPan(next.pan);
  }, [zoom, pan, viewport]);

  const left = fitInset?.left ?? 0;
  useEffect(() => {
    if (!target) return;
    const center = worldToScreen(target.x, target.y, 5, { x: 0, y: 0 });
    setZoom(5);
    setPan({ x: (left + viewport.width) / 2 - center.x, y: viewport.height / 2 - center.y });
    setHoveredMarker(null);
  }, [target, left, viewport]);

  const pin = target && worldToScreen(target.x, target.y, zoom, pan);
  const zoomPercent = Math.round((zoom / MAP_MAX_ZOOM) * 100);

  const markerScreens = useMemo(
    () =>
      markers.map((marker) => ({
        marker,
        screen: worldToScreen(marker.mapX, marker.mapY, zoom, pan),
      })),
    [markers, zoom, pan],
  );

  const hoveredCoords = useMemo(
    () =>
      hoveredMarker
        ? worldToGameCoords(hoveredMarker.marker.worldX, hoveredMarker.marker.worldY)
        : null,
    [hoveredMarker],
  );

  return (
    <div className={`palworld-map${className ? ` ${className}` : ''}`}>
      {sidebarPanel}

      <div className="palworld-map-toolbar">
        <span className="palworld-map-title">帕鲁戈斯岛 · 互动地图</span>
        {offline && <button className="tile-retry" onClick={() => {
          setOffline(false);
          setRetry((n) => n + 1);
        }}>底图未完整加载 · 重试</button>}
        <div className="palworld-map-controls">
          <button type="button" className="palworld-map-btn" onClick={zoomOut} aria-label="缩小">
            −
          </button>
          <span className="palworld-map-zoom-label" aria-live="polite">
            {zoomPercent}%
          </span>
          <button type="button" className="palworld-map-btn" onClick={zoomIn} aria-label="放大">
            +
          </button>
          <button type="button" className="palworld-map-btn palworld-map-btn-text" onClick={resetView}>
            重置
          </button>
        </div>
      </div>

      <div
        ref={viewportRef}
        className={`palworld-map-viewport${isDragging ? ' is-dragging' : ''}`}
        style={{ backgroundColor: MAP_TILE_BG }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onDoubleClick={handleDoubleClick}
        role="application"
        aria-label="幻兽帕鲁世界地图，可拖动平移，滚轮缩放，双击放大"
      >
        {sidebarToggle}

        <div
          className="palworld-map-layer"
          style={{
            width: layerSize,
            height: layerSize,
            backgroundColor: MAP_TILE_BG,
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${renderScale})`,
          }}
        >
          {visibleTiles.map((tile) => (
            <MapTileImage
              onUnavailable={() => setOffline(true)}
              key={`${retry}-${tile.z}-${tile.x}-${tile.y}`}
              tile={tile}
              preferLocal={preferLocalTiles}
            />
          ))}
        </div>

        {(markerScreens.length > 0 || pin) && (
          <div className="palworld-map-markers">
            {pin && <span className="map-pin" style={{ left: pin.x, top: pin.y }}>{target?.label}</span>}
            {markerScreens.map(({ marker, screen }) => {
              const isCollected = collectedMarkerIds?.has(marker.id) ?? false;
              return (
              <div
                key={marker.id}
                className={`palworld-map-marker-wrap${isCollected ? ' is-collected' : ''}`}
                style={{ left: screen.x, top: screen.y }}
                onPointerEnter={() => setHoveredMarker({ marker, screen })}
                onPointerLeave={() => setHoveredMarker(null)}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onToggleMarkerCollected?.(marker.id)}
              >
                <div
                  className={`palworld-map-marker palworld-map-marker-${marker.category}${isCollected ? ' is-collected' : ''}`}
                />
              </div>
            );
            })}

            {hoveredMarker && !isDragging && (() => {
              const isCollected = collectedMarkerIds?.has(hoveredMarker.marker.id) ?? false;
              return (
              <div
                className="palworld-map-tooltip"
                style={{
                  left: hoveredMarker.screen.x,
                  top: hoveredMarker.screen.y,
                }}
                role="tooltip"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <span className="palworld-map-tooltip-name">{hoveredMarker.marker.label}</span>
                <span className="palworld-map-tooltip-coords">
                  坐标 ({hoveredCoords!.x}, {hoveredCoords!.y})
                </span>
                {onToggleMarkerCollected && (
                  <button
                    type="button"
                    className={`palworld-map-tooltip-action${isCollected ? ' is-collected' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleMarkerCollected(hoveredMarker.marker.id);
                    }}
                  >
                    {isCollected ? '取消已获取' : '标记已获取'}
                  </button>
                )}
              </div>
            );
            })()}
          </div>
        )}
      </div>

      <p className="palworld-map-hint">
        点击标点标记已获取 · 滚轮缩放 · 双指滑动平移 · 双击放大 · 瓦片 {MAP_MAX_ZOOM + 1} 级高清
      </p>
    </div>
  );
}
