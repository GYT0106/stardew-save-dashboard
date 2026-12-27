import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import type { FarmBuildingDto } from '../api/client';
import { BASE_TILE, composeFarmMap, composeInteriorMap, type FarmTerrain } from '../lib/farmTerrain';
import { t } from '../lib/i18n';
import type { MapChest } from './LocationMap';

interface TerrainMapProps {
  mapName: string;
  kind: 'farm' | 'interior';
  buildings?: FarmBuildingDto[];
  houseUpgradeLevel?: number;
  chests: MapChest[];
  selectedKey?: string | null;
  onSelect: (key: string) => void;
  compact?: boolean;
  fallbackImage?: string;
  fallbackCols?: number;
  fallbackRows?: number;
  renderFallback?: () => ReactNode;
}

const VIEWPORT = {
  normal: { w: 640, h: 480 },
  compact: { w: 420, h: 300 },
};

// 稳定引用：避免每次渲染生成新数组导致地形重复加载、视角被重置（室内地图无法缩放）
const EMPTY_BUILDINGS: FarmBuildingDto[] = [];

interface ViewState {
  scale: number;
  tx: number;
  ty: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clampPercent(value: number): number {
  return Math.min(97, Math.max(3, value));
}

function clampPan(
  tx: number,
  ty: number,
  scale: number,
  baseW: number,
  baseH: number,
  vw: number,
  vh: number,
): { tx: number; ty: number } {
  const w = baseW * scale;
  const h = baseH * scale;
  const minTx = w <= vw ? (vw - w) / 2 : vw - w;
  const maxTx = w <= vw ? (vw - w) / 2 : 0;
  const minTy = h <= vh ? (vh - h) / 2 : vh - h;
  const maxTy = h <= vh ? (vh - h) / 2 : 0;
  return { tx: clamp(tx, minTx, maxTx), ty: clamp(ty, minTy, maxTy) };
}

function fitView(baseW: number, baseH: number, vw: number, vh: number): ViewState {
  const scale = Math.min(vw / baseW, vh / baseH);
  return { scale, tx: (vw - baseW * scale) / 2, ty: (vh - baseH * scale) / 2 };
}

// 用游戏内真实地图（tBIN 图块渲染）展示地点，支持滚轮缩放与拖动平移
export function TerrainMap({
  mapName,
  kind,
  buildings = EMPTY_BUILDINGS,
  houseUpgradeLevel = 0,
  chests,
  selectedKey,
  onSelect,
  compact = false,
  fallbackImage,
  fallbackCols = 1,
  fallbackRows = 1,
  renderFallback,
}: TerrainMapProps) {
  const [terrain, setTerrain] = useState<FarmTerrain | null | undefined>(undefined);
  const [view, setView] = useState<ViewState | null>(null);
  const [dragging, setDragging] = useState(false);
  const [viewportBox, setViewportBox] = useState<{ w: number; h: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const suppressClickRef = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    tx: number;
    ty: number;
    moved: boolean;
  } | null>(null);

  const size = viewportBox ?? (compact ? VIEWPORT.compact : VIEWPORT.normal);
  const baseW = terrain ? terrain.cols * BASE_TILE : 0;
  const baseH = terrain ? terrain.rows * BASE_TILE : 0;
  const activeCols = terrain ? terrain.cols : 1;
  const activeRows = terrain ? terrain.rows : 1;
  const activeOriginX = terrain ? terrain.originX : 0;
  const activeOriginY = terrain ? terrain.originY : 0;
  const fitScale = terrain ? Math.min(size.w / baseW, size.h / baseH) : 1;
  const maxScale = Math.max(3, fitScale * 4);

  useEffect(() => {
    let cancelled = false;
    setTerrain(undefined);
    setView(null);

    const loader =
      kind === 'farm'
        ? composeFarmMap(mapName, buildings, houseUpgradeLevel)
        : composeInteriorMap(mapName);

    void loader.then((result) => {
      if (!cancelled) {
        setTerrain(result);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [mapName, kind, buildings, houseUpgradeLevel]);

  // 视口尺寸随容器自适应（箱子弹窗中的地图会铺满外框）
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) {
      return;
    }
    const update = (): void => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return;
      }
      setViewportBox((prev) =>
        prev && Math.abs(prev.w - rect.width) < 0.5 && Math.abs(prev.h - rect.height) < 0.5
          ? prev
          : { w: rect.width, h: rect.height },
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [terrain]);

  useEffect(() => {
    if (!terrain) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    canvas.width = terrain.canvas.width;
    canvas.height = terrain.canvas.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(terrain.canvas, 0, 0);
    setView(fitView(terrain.cols * BASE_TILE, terrain.rows * BASE_TILE, size.w, size.h));
  }, [terrain, size.w, size.h]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || !terrain) {
      return;
    }

    const onWheel = (event: WheelEvent): void => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      const factor = event.deltaY < 0 ? 1.2 : 1 / 1.2;
      setView((prev) => {
        if (!prev) {
          return prev;
        }
        const nextScale = clamp(prev.scale * factor, fitScale, maxScale);
        const k = nextScale / prev.scale;
        const tx = px - k * (px - prev.tx);
        const ty = py - k * (py - prev.ty);
        const clamped = clampPan(tx, ty, nextScale, baseW, baseH, size.w, size.h);
        return { scale: nextScale, tx: clamped.tx, ty: clamped.ty };
      });
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [terrain, fitScale, maxScale, baseW, baseH, size.w, size.h]);

  const zoomBy = (factor: number): void => {
    setView((prev) => {
      if (!prev) {
        return prev;
      }
      const px = size.w / 2;
      const py = size.h / 2;
      const nextScale = clamp(prev.scale * factor, fitScale, maxScale);
      const k = nextScale / prev.scale;
      const tx = px - k * (px - prev.tx);
      const ty = py - k * (py - prev.ty);
      const clamped = clampPan(tx, ty, nextScale, baseW, baseH, size.w, size.h);
      return { scale: nextScale, tx: clamped.tx, ty: clamped.ty };
    });
  };

  const resetView = (): void => {
    setView(fitView(baseW, baseH, size.w, size.h));
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0 || !view) {
      return;
    }
    if ((event.target as HTMLElement).closest('button')) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      tx: view.tx,
      ty: view.ty,
      moved: false,
    };
    suppressClickRef.current = false;
    setDragging(true);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !view) {
      return;
    }
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 4) {
      drag.moved = true;
    }
    if (drag.moved) {
      const clamped = clampPan(drag.tx + dx, drag.ty + dy, view.scale, baseW, baseH, size.w, size.h);
      setView((prev) => (prev ? { ...prev, tx: clamped.tx, ty: clamped.ty } : prev));
    }
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    if (drag.moved) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    }
    dragRef.current = null;
    setDragging(false);
  };

  const handleSelect = (key: string): void => {
    if (suppressClickRef.current) {
      return;
    }
    onSelect(key);
  };

  if (terrain === null && !fallbackImage) {
    return <>{renderFallback ? renderFallback() : null}</>;
  }

  return (
    <div className={`terrain-map-wrap${compact ? ' compact' : ''}`}>
      {terrain === null && fallbackImage ? (
        <div className={`farm-map real${compact ? ' compact' : ''}`}>
          <img src={fallbackImage} alt={t('农场地图', 'Farm Map')} draggable={false} />
          {chests.map((chest) => (
            <button
              key={chest.key}
              type="button"
              className={`map-marker${selectedKey === chest.key ? ' selected' : ''}`}
              style={{
                left: `${clampPercent(((chest.x + 0.5) / fallbackCols) * 100)}%`,
                top: `${clampPercent(((chest.y + 0.5) / fallbackRows) * 100)}%`,
              }}
              title={t(
                `${chest.kindLabel} #${chest.index} (${chest.x}, ${chest.y}) · ${chest.itemCount} 种物品`,
                `${chest.kindLabel} #${chest.index} (${chest.x}, ${chest.y}) · ${chest.itemCount} item types`,
              )}
              onClick={() => onSelect(chest.key)}
            >
              {chest.index}
            </button>
          ))}
        </div>
      ) : (
        <div
          ref={viewportRef}
          className={`terrain-viewport${compact ? ' compact' : ''}${dragging ? ' dragging' : ''}`}
          style={
            terrain
              ? ({
                  aspectRatio: `${terrain.cols} / ${terrain.rows}`,
                  '--map-ratio': String(terrain.cols / terrain.rows),
                } as CSSProperties)
              : undefined
          }
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {terrain === undefined ? (
            fallbackImage ? (
              <img className="terrain-loading-img" src={fallbackImage} alt="" draggable={false} />
            ) : (
              <span className="terrain-loading">{t('正在加载地图…', 'Loading map…')}</span>
            )
          ) : (
            <div
              className="terrain-stage"
              style={{
                width: baseW,
                height: baseH,
                transform: view
                  ? `translate(${view.tx}px, ${view.ty}px) scale(${view.scale})`
                  : undefined,
              }}
            >
              <canvas ref={canvasRef} className="terrain-canvas" />
              {chests.map((chest) => (
                <button
                  key={chest.key}
                  type="button"
                  className={`map-marker${selectedKey === chest.key ? ' selected' : ''}`}
                  style={{
                    left: `${clampPercent(((chest.x - activeOriginX + 0.5) / activeCols) * 100)}%`,
                    top: `${clampPercent(((chest.y - activeOriginY + 0.5) / activeRows) * 100)}%`,
                    transform: `translate(-50%, -50%) scale(${view ? 1 / view.scale : 1})`,
                  }}
                  title={t(
                `${chest.kindLabel} #${chest.index} (${chest.x}, ${chest.y}) · ${chest.itemCount} 种物品`,
                `${chest.kindLabel} #${chest.index} (${chest.x}, ${chest.y}) · ${chest.itemCount} item types`,
              )}
                  onClick={() => handleSelect(chest.key)}
                >
                  {chest.index}
                </button>
              ))}
            </div>
          )}

          {terrain ? (
            <>
              <div className="terrain-controls">
                <button type="button" className="terrain-ctrl" onClick={() => zoomBy(1.25)} title={t('放大', 'Zoom in')}>
                  ＋
                </button>
                <button type="button" className="terrain-ctrl" onClick={() => zoomBy(0.8)} title={t('缩小', 'Zoom out')}>
                  －
                </button>
                <button type="button" className="terrain-ctrl wide" onClick={resetView} title={t('恢复默认视图', 'Reset view')}>
                  {t('重置', 'Reset')}
                </button>
              </div>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
