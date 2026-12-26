import type { FarmBuildingDto } from '../api/client';
import type { FarmMapInfo } from '../lib/farmMaps';
import { FarmTerrainMap } from './FarmTerrainMap';

export interface MapChest {
  key: string;
  index: number;
  x: number;
  y: number;
  kindLabel: string;
  itemCount: number;
}

interface LocationMapProps {
  location: string;
  locationLabelText: string;
  chests: MapChest[];
  selectedKey?: string | null;
  onSelect: (key: string) => void;
  farmMap: FarmMapInfo | null;
  whichFarm?: string;
  buildings?: FarmBuildingDto[];
  houseUpgradeLevel?: number;
  compact?: boolean;
}

export function LocationMap({
  location,
  locationLabelText,
  chests,
  selectedKey,
  onSelect,
  farmMap,
  whichFarm,
  buildings = [],
  houseUpgradeLevel = 0,
  compact = false,
}: LocationMapProps) {
  if (farmMap && location === 'Farm') {
    return (
      <FarmTerrainMap
        whichFarm={whichFarm}
        buildings={buildings}
        houseUpgradeLevel={houseUpgradeLevel}
        farmMap={farmMap}
        chests={chests}
        selectedKey={selectedKey}
        onSelect={onSelect}
        compact={compact}
      />
    );
  }

  const maxX = chests.reduce((max, chest) => Math.max(max, chest.x), 0);
  const maxY = chests.reduce((max, chest) => Math.max(max, chest.y), 0);
  const cols = Math.max(24, Math.ceil((maxX + 5) / 4) * 4);
  const rows = Math.max(16, Math.ceil((maxY + 5) / 4) * 4);
  const cell = 16;

  const gridLines: number[] = [];
  for (let x = 4; x < cols; x += 4) {
    gridLines.push(x);
  }
  const horizontalLines: number[] = [];
  for (let y = 4; y < rows; y += 4) {
    horizontalLines.push(y);
  }

  return (
    <div className={`grid-map${compact ? ' compact' : ''}`}>
      <svg
        viewBox={`0 0 ${cols * cell} ${rows * cell}`}
        role="img"
        aria-label={`${locationLabelText}坐标网格地图`}
      >
        <rect x="0" y="0" width={cols * cell} height={rows * cell} fill="#f3e2b8" stroke="#5c3a1a" strokeWidth="4" />
        {gridLines.map((x) => (
          <line
            key={`v${x}`}
            x1={x * cell}
            y1="0"
            x2={x * cell}
            y2={rows * cell}
            stroke="rgba(122, 83, 48, 0.22)"
            strokeWidth="2"
          />
        ))}
        {horizontalLines.map((y) => (
          <line
            key={`h${y}`}
            x1="0"
            y1={y * cell}
            x2={cols * cell}
            y2={y * cell}
            stroke="rgba(122, 83, 48, 0.22)"
            strokeWidth="2"
          />
        ))}
        {chests.map((chest) => (
          <g
            key={chest.key}
            className={`grid-marker${selectedKey === chest.key ? ' selected' : ''}`}
            transform={`translate(${chest.x * cell + cell / 2}, ${chest.y * cell + cell / 2})`}
            onClick={() => onSelect(chest.key)}
          >
            <title>{`${chest.kindLabel} #${chest.index} (${chest.x}, ${chest.y}) · ${chest.itemCount} 种物品`}</title>
            <circle r="11" fill={selectedKey === chest.key ? '#4f8f3c' : '#8a5524'} stroke="#3b2210" strokeWidth="3" />
            <text
              y="4"
              textAnchor="middle"
              fontSize="13"
              fill="#fff3d6"
              style={{ pointerEvents: 'none', fontFamily: 'inherit' }}
            >
              {chest.index}
            </text>
          </g>
        ))}
      </svg>
      <span className="grid-map-hint">网格每格代表 1 格地砖，每 4 格加粗分界</span>
    </div>
  );
}
