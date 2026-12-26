import { useEffect, useMemo, useState } from 'react';
import { fetchChests, fetchFarmInfo, type ChestDto, type FarmBuildingDto } from '../api/client';
import { farmMapFor } from '../lib/farmMaps';
import { loadItemNames, translateItemDescription, translateItemName } from '../lib/itemNames';
import { locationLabel } from '../lib/locations';
import { ItemIcon } from './ItemIcon';
import { LocationMap, type MapChest } from './LocationMap';
import { Panel } from './Panel';

interface ChestPanelProps {
  saveId: string;
  whichFarm?: string;
  houseUpgradeLevel?: number;
}

interface DisplayItem {
  type: string;
  name: string;
  nameEn: string;
  itemId: string;
  parentSheetIndex: number;
  menuIndex: number;
  stack: number;
  quality: number;
  bigCraftable: boolean;
  description: string;
}

interface DisplayChest {
  key: string;
  kindLabel: string;
  location: string;
  locationType: string;
  locationLabel: string;
  tileX: number;
  tileY: number;
  items: DisplayItem[];
  totalStack: number;
}

interface FilteredEntry {
  chest: DisplayChest;
  matched: DisplayItem[] | null;
}

const CHEST_KIND_LABEL: Record<string, string> = {
  Chest: '箱子',
  BigChest: '大箱子',
  'Mini-Fridge': '迷你冰箱',
  冰箱: '冰箱',
};

const QUALITY_CLASS: Record<number, string> = {
  1: 'q1',
  2: 'q2',
  3: 'q3',
  4: 'q4',
};

const QUALITY_LABEL: Record<number, string> = {
  1: '银星',
  2: '金星',
  3: '铱星',
  4: '铱星',
};

const CHEST_SLOT_COUNT = 36;

function kindLabel(kind: string): string {
  return CHEST_KIND_LABEL[kind] ?? kind;
}

function ChestIcon() {
  return (
    <svg className="chest-icon" viewBox="0 0 16 14" width="32" height="28" aria-hidden="true">
      <rect x="1" y="1" width="14" height="5" fill="#b3742f" />
      <rect x="1" y="1" width="14" height="1" fill="#e0a45c" />
      <rect x="1" y="6" width="14" height="7" fill="#8a5524" />
      <rect x="1" y="12" width="14" height="1" fill="#4a2c12" />
      <rect x="1" y="1" width="1" height="12" fill="#4a2c12" />
      <rect x="14" y="1" width="1" height="12" fill="#4a2c12" />
      <rect x="7" y="5" width="2" height="3" fill="#f2c14e" />
      <rect x="7" y="7" width="2" height="1" fill="#b98a1e" />
    </svg>
  );
}

function toMapChests(chests: DisplayChest[]): MapChest[] {
  return chests.map((chest, index) => ({
    key: chest.key,
    index: index + 1,
    x: chest.tileX,
    y: chest.tileY,
    kindLabel: chest.kindLabel,
    itemCount: chest.items.length,
  }));
}

function ItemSlot({
  item,
  highlight,
  onHover,
  onLeave,
}: {
  item: DisplayItem | null;
  highlight?: boolean;
  onHover?: (item: DisplayItem, x: number, y: number) => void;
  onLeave?: () => void;
}) {
  if (!item) {
    return <div className="inventory-slot chest-slot" />;
  }

  return (
    <div
      className={`inventory-slot chest-slot filled${highlight ? ' highlight' : ''}`}
      onMouseEnter={(event) => onHover?.(item, event.clientX, event.clientY)}
      onMouseMove={(event) => onHover?.(item, event.clientX, event.clientY)}
      onMouseLeave={() => onLeave?.()}
    >
      <ItemIcon item={item} />
      {item.quality > 0 ? (
        <span className={`quality-star ${QUALITY_CLASS[item.quality] ?? 'q1'}`}>★</span>
      ) : null}
      {item.stack > 1 ? <span className="slot-count">{item.stack}</span> : null}
    </div>
  );
}

export function ChestPanel({ saveId, whichFarm, houseUpgradeLevel = 0 }: ChestPanelProps) {
  const [chests, setChests] = useState<ChestDto[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [buildings, setBuildings] = useState<FarmBuildingDto[]>([]);
  const [interiorMaps, setInteriorMaps] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [view, setView] = useState<'map' | 'list'>('list');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<{ item: DisplayItem; x: number; y: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setChests(null);
    setBuildings([]);
    setInteriorMaps({});
    setError(null);
    setSelectedKey(null);

    void loadItemNames().then((dict) => {
      if (!cancelled) {
        setNames(dict);
      }
    });

    void fetchFarmInfo(saveId)
      .then((res) => {
        if (!cancelled) {
          setBuildings(res.buildings);
          setInteriorMaps(res.interiorMaps ?? {});
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBuildings([]);
          setInteriorMaps({});
        }
      });

    void fetchChests(saveId)
      .then((res) => {
        if (!cancelled) {
          setChests(res.chests);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setChests([]);
          setError(err instanceof Error ? err.message : String(err));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [saveId]);

  const farmMap = farmMapFor(whichFarm);

  const display = useMemo<DisplayChest[]>(() => {
    if (!chests) {
      return [];
    }

    return chests.map((chest, index) => ({
      key: `${index}`,
      kindLabel: kindLabel(chest.kind),
      location: chest.location,
      locationType: chest.locationType,
      locationLabel: locationLabel(chest.location || chest.locationType),
      tileX: chest.tileX,
      tileY: chest.tileY,
      items: chest.items.map((item) => ({
        type: item.type,
        name: translateItemName(item.name, names),
        nameEn: item.name,
        itemId: item.itemId,
        parentSheetIndex: item.parentSheetIndex,
        menuIndex: item.menuIndex,
        stack: item.stack,
        quality: item.quality,
        bigCraftable: item.bigCraftable,
        description: translateItemDescription(item.name, names),
      })),
      totalStack: chest.items.reduce((total, item) => total + item.stack, 0),
    }));
  }, [chests, names]);

  const keyword = search.trim().toLowerCase();

  const filtered = useMemo<FilteredEntry[]>(() => {
    if (!keyword) {
      return display.map((chest) => ({ chest, matched: null }));
    }

    return display
      .map((chest) => ({
        chest,
        matched: chest.items.filter(
          (item) => item.name.toLowerCase().includes(keyword) || item.nameEn.toLowerCase().includes(keyword),
        ),
      }))
      .filter((entry) => entry.matched.length > 0);
  }, [display, keyword]);

  const groups = useMemo(() => {
    const map = new Map<
      string,
      { key: string; location: string; locationType: string; label: string; entries: FilteredEntry[] }
    >();

    for (const entry of filtered) {
      const groupKey = `${entry.chest.location}|${entry.chest.locationType}`;
      const existing = map.get(groupKey);
      if (existing) {
        existing.entries.push(entry);
      } else {
        map.set(groupKey, {
          key: groupKey,
          location: entry.chest.location,
          locationType: entry.chest.locationType,
          label: entry.chest.locationLabel,
          entries: [entry],
        });
      }
    }

    return Array.from(map.values());
  }, [filtered]);

  const selected = display.find((chest) => chest.key === selectedKey) ?? null;
  const selectedGroup = selected
    ? display.filter(
        (chest) => chest.location === selected.location && chest.locationType === selected.locationType,
      )
    : [];

  const interiorMapFor = (location: string, locationType: string): string | null => {
    const key = `${location}|${locationType}`;
    return interiorMaps[key] ?? interiorMaps[`${locationType}|${locationType}`] ?? null;
  };

  const handleHover = (item: DisplayItem, x: number, y: number): void => {
    setTooltip({ item, x, y });
  };

  const modalSlots: (DisplayItem | null)[] = selected ? [...selected.items] : [];
  if (selected) {
    while (modalSlots.length < CHEST_SLOT_COUNT || modalSlots.length % 12 !== 0) {
      modalSlots.push(null);
    }
  }

  return (
    <Panel title="箱子与物品" extra={chests ? `存档中共有 ${chests.length} 个箱子` : '读取中…'}>
      <div className="chest-toolbar">
        <input
          className="input chest-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="搜索物品在哪个箱子里，例如：石头、上古种子…"
        />
        <div className="view-toggle">
          <button
            type="button"
            className={`btn small${view === 'map' ? ' active' : ''}`}
            onClick={() => setView('map')}
          >
            地图视图
          </button>
          <button
            type="button"
            className={`btn small${view === 'list' ? ' active' : ''}`}
            onClick={() => setView('list')}
          >
            列表视图
          </button>
        </div>
        {keyword ? (
          <span className="hint">找到 {filtered.length} 个相关箱子</span>
        ) : (
          <span className="hint">点击地图上的箱子标记或箱子卡片查看内部物品与位置</span>
        )}
      </div>

      {error ? <div className="error-box">{error}</div> : null}

      {chests === null ? (
        <p className="hint">正在读取箱子数据…</p>
      ) : display.length === 0 ? (
        <p className="empty">这个存档里还没有放置任何箱子</p>
      ) : filtered.length === 0 ? (
        <p className="empty">没有找到包含「{search.trim()}」的箱子</p>
      ) : view === 'map' ? (
        <div className="map-locations">
          {groups.map((group) => (
            <div key={group.key} className="map-card">
              <div className="map-card-head">
                <span className="map-card-title">{group.label}</span>
                <span className="badge">{group.entries.length} 个箱子</span>
              </div>
              <LocationMap
                location={group.location}
                locationLabelText={group.label}
                chests={toMapChests(group.entries.map((entry) => entry.chest))}
                selectedKey={selectedKey}
                onSelect={setSelectedKey}
                farmMap={farmMap}
                buildings={buildings}
                houseUpgradeLevel={houseUpgradeLevel}
                interiorMapName={interiorMapFor(group.location, group.locationType)}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="chest-grid">
          {filtered.map((entry) => {
            const chest = entry.chest;
            const matched = entry.matched;
            const preview = matched ?? chest.items;
            return (
              <button
                key={chest.key}
                type="button"
                className="chest-card"
                onClick={() => setSelectedKey(chest.key)}
              >
                <div className="chest-card-head">
                  <ChestIcon />
                  <div className="chest-card-title">
                    <span className="chest-kind">{chest.kindLabel}</span>
                    <span className="chest-location">
                      {chest.locationLabel} · ({chest.tileX}, {chest.tileY})
                    </span>
                  </div>
                  <span className="badge">{chest.items.length} 种</span>
                </div>
                {preview.length === 0 ? (
                  <div className="chest-card-preview">空箱子</div>
                ) : (
                  <div className="chest-card-icons">
                    {preview.slice(0, 8).map((item, index) => (
                      <span
                        key={`${item.nameEn}-${index}`}
                        className="chest-card-icon"
                        title={`${item.name} ×${item.stack}`}
                      >
                        <ItemIcon item={item} />
                        {item.quality > 0 ? (
                          <span className={`quality-star ${QUALITY_CLASS[item.quality] ?? 'q1'}`}>★</span>
                        ) : null}
                        {item.stack > 1 ? <span className="slot-count">{item.stack}</span> : null}
                      </span>
                    ))}
                    {preview.length > 8 ? <span className="chest-card-more">+{preview.length - 8}</span> : null}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {selected ? (
        <div className="modal-backdrop" onClick={() => setSelectedKey(null)}>
          <div className="modal chest-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3 className="modal-title">
                  {selected.kindLabel} · {selected.locationLabel}
                </h3>
                <span className="modal-sub">
                  位置：{locationLabel(selected.location || '')} ({selected.tileX}, {selected.tileY}) · 共{' '}
                  {selected.items.length} 种物品 / {selected.totalStack} 个
                </span>
              </div>
              <button type="button" className="btn small" onClick={() => setSelectedKey(null)}>
                关闭
              </button>
            </div>

            <div className="chest-modal-map">
              <LocationMap
                location={selected.location}
                locationLabelText={selected.locationLabel}
                chests={toMapChests(selectedGroup)}
                selectedKey={selectedKey}
                onSelect={setSelectedKey}
                farmMap={farmMap}
                buildings={buildings}
                houseUpgradeLevel={houseUpgradeLevel}
                interiorMapName={interiorMapFor(selected.location, selected.locationType)}
                compact
              />
            </div>

            {selected.items.length === 0 ? (
              <p className="empty">这个箱子是空的</p>
            ) : (
              <div className="chest-items-grid">
                {modalSlots.map((item, index) => {
                  const highlight =
                    item !== null &&
                    keyword.length > 0 &&
                    (item.name.toLowerCase().includes(keyword) ||
                      item.nameEn.toLowerCase().includes(keyword));
                  return (
                    <ItemSlot
                      key={index}
                      item={item}
                      highlight={highlight}
                      onHover={handleHover}
                      onLeave={() => setTooltip(null)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {tooltip ? (
        <div
          className="item-tooltip"
          style={{
            left: Math.min(tooltip.x + 18, window.innerWidth - 280),
            top: Math.min(tooltip.y + 18, window.innerHeight - 150),
          }}
        >
          <div className={`item-tooltip-name${tooltip.item.quality > 0 ? ` ${QUALITY_CLASS[tooltip.item.quality] ?? 'q1'}` : ''}`}>
            {tooltip.item.name}
            {tooltip.item.quality > 0 ? `（${QUALITY_LABEL[tooltip.item.quality] ?? ''}）` : ''}
          </div>
          {tooltip.item.description ? (
            <div className="item-tooltip-desc">{tooltip.item.description}</div>
          ) : null}
          <div className="item-tooltip-meta">
            ×{tooltip.item.stack} · {tooltip.item.nameEn}
          </div>
        </div>
      ) : null}
    </Panel>
  );
}
