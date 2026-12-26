import { useEffect, useRef, useState } from 'react';
import type { FarmBuildingDto } from '../api/client';
import type { FarmMapInfo } from '../lib/farmMaps';
import { composeFarmMap, type FarmTerrain } from '../lib/farmTerrain';
import type { MapChest } from './LocationMap';

interface FarmTerrainMapProps {
  whichFarm?: string;
  buildings: FarmBuildingDto[];
  houseUpgradeLevel: number;
  farmMap: FarmMapInfo;
  chests: MapChest[];
  selectedKey?: string | null;
  onSelect: (key: string) => void;
  compact?: boolean;
}

function clampPercent(value: number): number {
  return Math.min(97, Math.max(3, value));
}

// 用游戏内真实农场地图（Maps/Farm*.xnb 的图块 + 存档中的建筑）渲染，失败时回退到概览缩略图
export function FarmTerrainMap({
  whichFarm,
  buildings,
  houseUpgradeLevel,
  farmMap,
  chests,
  selectedKey,
  onSelect,
  compact = false,
}: FarmTerrainMapProps) {
  const [terrain, setTerrain] = useState<FarmTerrain | null | undefined>(undefined);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    setTerrain(undefined);

    void composeFarmMap(whichFarm, buildings, houseUpgradeLevel).then((result) => {
      if (!cancelled) {
        setTerrain(result);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [whichFarm, buildings, houseUpgradeLevel]);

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
  }, [terrain]);

  const cols = terrain?.cols ?? farmMap.cols;
  const rows = terrain?.rows ?? farmMap.rows;
  const ready = terrain !== undefined && terrain !== null;

  return (
    <div className={`farm-map-wrap${compact ? ' compact' : ''}`}>
      <div className={`farm-map real${compact ? ' compact' : ''}`}>
        {ready ? (
          <canvas ref={canvasRef} className="farm-terrain-canvas" />
        ) : (
          <img src={farmMap.image} alt={`${farmMap.label}地图`} draggable={false} />
        )}
        {chests.map((chest) => (
          <button
            key={chest.key}
            type="button"
            className={`map-marker${selectedKey === chest.key ? ' selected' : ''}`}
            style={{
              left: `${clampPercent(((chest.x + 0.5) / cols) * 100)}%`,
              top: `${clampPercent(((chest.y + 0.5) / rows) * 100)}%`,
            }}
            title={`${chest.kindLabel} #${chest.index} (${chest.x}, ${chest.y}) · ${chest.itemCount} 种物品`}
            onClick={() => onSelect(chest.key)}
          >
            {chest.index}
          </button>
        ))}
      </div>
      {ready ? <span className="farm-map-hint">真实存档地图：游戏内农场地形 + 存档中的建筑与箱子</span> : null}
    </div>
  );
}
