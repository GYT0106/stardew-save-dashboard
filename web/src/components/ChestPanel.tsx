import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  fetchChests,
  fetchFarmInfo,
  type ChestDto,
  type ChestItemDto,
  type FarmBuildingDto,
  type ModItemDto,
} from '../api/client';
import { farmMapFor } from '../lib/farmMaps';
import { t } from '../lib/i18n';
import { resolveItemDisplay } from '../lib/itemDisplay';
import { loadItemNames } from '../lib/itemNames';
import { attachmentLabel, buildTooltipExtras } from '../lib/itemTooltip';
import { locationLabel } from '../lib/locations';
import { loadModItemsLower } from '../lib/modItems';
import { loadObjectData, type ObjectDataEntry } from '../lib/objectData';
import { ChestSprite } from './ChestSprite';
import { ItemIcon } from './ItemIcon';
import { ItemTooltip, type TooltipItem, type TooltipState } from './ItemTooltip';
import { LocationMap, type MapChest } from './LocationMap';
import { Panel } from './Panel';
import { QualityStar } from './QualityStar';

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
  preserve: string;
  preservedParentSheetIndex: number;
  description: string;
  modItem: ModItemDto | null;
  ammo: { name: string; stack: number } | null;
  attachmentLines: string[];
  source: ChestItemDto;
}

interface DisplayChest {
  key: string;
  kindLabel: string;
  source: ChestDto;
  modItem: ModItemDto | null;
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

const CHEST_SLOT_COUNT = 36;

// 原版各类箱子的中文名称（模组箱子使用模组物品自身的名称）
function chestKindLabel(chest: ChestDto, modItem: ModItemDto | null): string {
  if (modItem?.name) {
    return modItem.name;
  }

  const special = chest.specialChestType ?? 'None';
  if (special === 'BigChest') {
    return t('大箱子', 'Big Chest');
  }
  if (special === 'JunimoChest') {
    return t('祝尼魔箱', 'Junimo Chest');
  }
  if (special === 'MiniShippingBin') {
    return t('迷你出货箱', 'Mini Shipping Bin');
  }
  if (special === 'AutoLoader') {
    return t('自动装载箱', 'Auto-Loader');
  }
  if (special === 'Enricher') {
    return t('施肥箱', 'Enricher');
  }

  if (chest.itemId === 'BigChest') {
    return t('大箱子', 'Big Chest');
  }
  if (chest.itemId === 'BigStoneChest') {
    return t('石制大箱子', 'Big Stone Chest');
  }
  if (chest.itemId === '256' || chest.name === 'JunimoChest') {
    return t('祝尼魔箱', 'Junimo Chest');
  }
  if (chest.itemId === '248' || chest.name === 'MiniShippingBin') {
    return t('迷你出货箱', 'Mini Shipping Bin');
  }
  if (chest.itemId === '232' || chest.name === 'StoneChest') {
    return t('石箱', 'Stone Chest');
  }
  if (chest.name === '冰箱' || chest.name === 'Fridge') {
    return t('冰箱', 'Fridge');
  }
  if (chest.itemId === '216' || chest.name === 'Mini-Fridge') {
    return t('迷你冰箱', 'Mini-Fridge');
  }
  if (chest.itemId === '130' || chest.name === 'Chest') {
    return t('箱子', 'Chest');
  }
  return chest.name || chest.kind;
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

// 模糊匹配：支持子串，以及按顺序逐字匹配（如「金镰刀」可匹配「金色的镰刀」）
function fuzzyTokenMatch(text: string, token: string): boolean {
  if (text.includes(token)) {
    return true;
  }
  let pos = 0;
  for (const ch of token) {
    const hit = text.indexOf(ch, pos);
    if (hit < 0) {
      return false;
    }
    pos = hit + 1;
  }
  return true;
}

// 同一组内用空格分隔多个关键词时需全部匹配（中文名或英文名任一满足即可）
function matchesKeywordGroup(name: string, nameEn: string, group: string): boolean {
  const tokens = group.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return true;
  }
  const zh = name.toLowerCase();
  const en = nameEn.toLowerCase();
  return tokens.every((token) => fuzzyTokenMatch(zh, token) || fuzzyTokenMatch(en, token));
}

// 支持用中英文逗号分隔多组关键词，任意一组匹配即可（如“铱，金”同时搜索铱物品和金物品）
function matchesKeyword(name: string, nameEn: string, keyword: string): boolean {
  const groups = keyword
    .split(/[,，]/)
    .map((group) => group.trim())
    .filter(Boolean);
  if (groups.length === 0) {
    return true;
  }
  return groups.some((group) => matchesKeywordGroup(name, nameEn, group));
}

function toTooltipItem(item: DisplayItem, objects: Map<string, ObjectDataEntry> | null): TooltipItem {
  return {
    name: item.name,
    nameEn: item.nameEn,
    description: item.description,
    stack: item.stack,
    quality: item.quality,
    ammo: item.ammo,
    attachmentLines: item.attachmentLines,
    ...buildTooltipExtras(item.source, objects),
  };
}

function ItemSlot({
  item,
  highlight,
  dimmed,
  onHover,
  onLeave,
}: {
  item: DisplayItem | null;
  highlight?: boolean;
  dimmed?: boolean;
  onHover?: (item: DisplayItem, x: number, y: number) => void;
  onLeave?: () => void;
}) {
  if (!item) {
    return <div className="inventory-slot chest-slot" />;
  }

  return (
    <div
      className={`inventory-slot chest-slot filled${highlight ? ' highlight' : ''}${dimmed ? ' dimmed' : ''}`}
      onMouseEnter={(event) => onHover?.(item, event.clientX, event.clientY)}
      onMouseMove={(event) => onHover?.(item, event.clientX, event.clientY)}
      onMouseLeave={() => onLeave?.()}
    >
      <ItemIcon item={item} modItem={item.modItem} />
      {item.quality > 0 ? <QualityStar quality={item.quality} /> : null}
      {item.ammo ? (
        <span className="slot-count">{item.ammo.stack}</span>
      ) : item.stack > 1 ? (
        <span className="slot-count">{item.stack}</span>
      ) : null}
    </div>
  );
}

export function ChestPanel({ saveId, whichFarm, houseUpgradeLevel = 0 }: ChestPanelProps) {
  const [chests, setChests] = useState<ChestDto[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [modItems, setModItems] = useState<Map<string, ModItemDto> | null>(null);
  const [objects, setObjects] = useState<Map<string, ObjectDataEntry> | null>(null);
  const [buildings, setBuildings] = useState<FarmBuildingDto[]>([]);
  const [interiorMaps, setInteriorMaps] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [view, setView] = useState<'map' | 'list'>('list');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  useEffect(() => {
    if (!selectedKey) {
      setTooltip(null);
    }
  }, [selectedKey]);

  // 箱子详情弹窗支持按 Esc 关闭
  useEffect(() => {
    if (!selectedKey) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setTooltip(null);
        setSelectedKey(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedKey]);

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

    void loadModItemsLower().then((map) => {
      if (!cancelled) {
        setModItems(map);
      }
    });

    void loadObjectData().then((map) => {
      if (!cancelled) {
        setObjects(map);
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

    return chests.map((chest, index) => {
      const modChest =
        modItems?.get((chest.itemId || '').toLowerCase()) ??
        modItems?.get((chest.name || '').toLowerCase()) ??
        null;
      return {
      key: `${index}`,
      kindLabel: chestKindLabel(chest, modChest),
      source: chest,
      modItem: modChest,
      location: chest.location,
      locationType: chest.locationType,
      locationLabel: locationLabel(chest.location || chest.locationType),
      tileX: chest.tileX,
      tileY: chest.tileY,
      items: chest.items.map((item) => {
        const resolved = resolveItemDisplay(
          {
            name: item.name,
            type: item.type,
            itemId: item.itemId,
            parentSheetIndex: item.parentSheetIndex,
            bigCraftable: item.bigCraftable,
            preserve: item.preserve,
            preservedParentSheetIndex: item.preservedParentSheetIndex,
          },
          names,
          modItems,
        );
        // 可装配物品上的附件（弹弓弹药、鱼竿的鱼饵与浮漂等）
        const attachmentLines: string[] = [];
        for (const attachment of item.attachments ?? []) {
          if (!attachment || !(attachment.name || attachment.itemId)) {
            continue;
          }
          const attachmentResolved = resolveItemDisplay(
            {
              name: attachment.name,
              type: attachment.type,
              itemId: attachment.itemId,
              parentSheetIndex: attachment.parentSheetIndex,
              bigCraftable: attachment.bigCraftable,
              preserve: attachment.preserve,
              preservedParentSheetIndex: attachment.preservedParentSheetIndex,
            },
            names,
            modItems,
          );
          const label = item.type === 'Slingshot' ? t('弹药', 'Ammo') : attachmentLabel(attachment.category);
          attachmentLines.push(
            t(
              `${label}：${attachmentResolved.name} ×${attachment.stack}`,
              `${label}: ${attachmentResolved.name} ×${attachment.stack}`,
            ),
          );
        }
        // 弹弓装载的弹药（原版在物品栏格子右下角显示弹药数量）
        let ammo: { name: string; stack: number } | null = null;
        if (item.type === 'Slingshot' && attachmentLines.length > 0) {
          const first = item.attachments?.find((entry) => entry && (entry.name || entry.itemId));
          ammo = { name: first?.name ?? '', stack: first?.stack ?? 0 };
        }
        return {
          type: item.type,
          name: resolved.name,
          nameEn: item.name,
          itemId: item.itemId,
          parentSheetIndex: item.parentSheetIndex,
          menuIndex: item.menuIndex,
          stack: item.stack,
          quality: item.quality,
          bigCraftable: item.bigCraftable,
          preserve: item.preserve,
          preservedParentSheetIndex: item.preservedParentSheetIndex,
          description: resolved.description,
          modItem: resolved.modItem,
          ammo,
          attachmentLines,
          source: item,
        };
      }),
      totalStack: chest.items.reduce((total, item) => total + item.stack, 0),
      };
    });
  }, [chests, names, modItems]);

  const keyword = search.trim().toLowerCase();

  const filtered = useMemo<FilteredEntry[]>(() => {
    if (!keyword) {
      return display.map((chest) => ({ chest, matched: null }));
    }

    return display
      .map((chest) => ({
        chest,
        matched: chest.items.filter((item) => matchesKeyword(item.name, item.nameEn, keyword)),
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
    setTooltip({ item: toTooltipItem(item, objects), x, y });
  };

  const handleLeave = (): void => {
    setTooltip(null);
  };

  const modalSlots: (DisplayItem | null)[] = selected ? [...selected.items] : [];
  if (selected) {
    while (modalSlots.length < CHEST_SLOT_COUNT || modalSlots.length % 12 !== 0) {
      modalSlots.push(null);
    }
  }

  return (
    <Panel
      title={t('箱子与物品', 'Chests & Items')}
      extra={chests ? t(`存档中共有 ${chests.length} 个箱子`, `${chests.length} chests in this save`) : t('读取中…', 'Loading…')}
    >
      <div className="chest-toolbar">
        <input
          className="input chest-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t(
            '搜索物品，若多样物品可以用逗号隔开',
            'Search items; separate multiple items with commas',
          )}
        />
        <div className="view-toggle">
          <button
            type="button"
            className={`btn small${view === 'map' ? ' active' : ''}`}
            onClick={() => setView('map')}
          >
            {t('地图视图', 'Map View')}
          </button>
          <button
            type="button"
            className={`btn small${view === 'list' ? ' active' : ''}`}
            onClick={() => setView('list')}
          >
            {t('列表视图', 'List View')}
          </button>
        </div>
        {keyword ? (
          <span className="hint">{t(`找到 ${filtered.length} 个相关箱子`, `Found ${filtered.length} matching chests`)}</span>
        ) : (
          <span className="hint">
            {t(
              '点击地图上的箱子标记或箱子卡片查看内部物品与位置',
              'Click a chest marker on the map or a chest card to view its contents and location',
            )}
          </span>
        )}
      </div>

      {error ? <div className="error-box">{error}</div> : null}

      {chests === null ? (
        <p className="hint">{t('正在读取箱子数据…', 'Loading chest data…')}</p>
      ) : display.length === 0 ? (
        <p className="empty">{t('这个存档里还没有放置任何箱子', 'No chests placed in this save yet')}</p>
      ) : filtered.length === 0 ? (
        <p className="empty">
          {t(`没有找到匹配「${search.trim()}」的箱子`, `No chests match "${search.trim()}"`)}
        </p>
      ) : view === 'map' ? (
        <div className="map-locations">
          {groups.map((group) => (
            <div key={group.key} className="map-card">
              <div className="map-card-head">
                <span className="map-card-title">{group.label}</span>
                <span className="badge">{t(`${group.entries.length} 个箱子`, `${group.entries.length} chests`)}</span>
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
                  <ChestSprite chest={chest.source} modItem={chest.modItem} size={36} />
                  <div className="chest-card-title">
                    <span className="chest-kind">{chest.kindLabel}</span>
                    <span className="chest-location">
                      {chest.locationLabel} · ({chest.tileX}, {chest.tileY})
                    </span>
                  </div>
                  <span className="badge">{t(`${chest.items.length} 种`, `${chest.items.length} types`)}</span>
                </div>
                {preview.length === 0 ? (
                  <div className="chest-card-preview">{t('空箱子', 'Empty chest')}</div>
                ) : (
                  <div className="chest-card-icons">
                    {preview.slice(0, 8).map((item, index) => (
                      <span
                        key={`${item.nameEn}-${index}`}
                        className="chest-card-icon"
                        onMouseEnter={(event) => handleHover(item, event.clientX, event.clientY)}
                        onMouseMove={(event) => handleHover(item, event.clientX, event.clientY)}
                        onMouseLeave={handleLeave}
                      >
                        <ItemIcon item={item} modItem={item.modItem} />
                        {item.quality > 0 ? <QualityStar quality={item.quality} /> : null}
                        {item.ammo ? (
                          <span className="slot-count">{item.ammo.stack}</span>
                        ) : item.stack > 1 ? (
                          <span className="slot-count">{item.stack}</span>
                        ) : null}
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

      {selected
        ? createPortal(
            <div className="modal-backdrop" onClick={() => setSelectedKey(null)}>
              <div className="modal chest-modal" onClick={(event) => event.stopPropagation()}>
                <div className="modal-head">
                  <div className="chest-modal-title">
                    <ChestSprite chest={selected.source} modItem={selected.modItem} size={34} />
                    <div>
                    <h3 className="modal-title">
                      {selected.kindLabel} · {selected.locationLabel}
                    </h3>
                    <span className="modal-sub">
                      {t(
                        `位置：${locationLabel(selected.location || '')} (${selected.tileX}, ${selected.tileY}) · 共 ${selected.items.length} 种物品 / ${selected.totalStack} 个`,
                        `Location: ${locationLabel(selected.location || '')} (${selected.tileX}, ${selected.tileY}) · ${selected.items.length} item types / ${selected.totalStack} items`,
                      )}
                    </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="modal-close-x"
                    onClick={() => setSelectedKey(null)}
                    aria-label={t('关闭箱子', 'Close chest')}
                    title={t('关闭', 'Close')}
                  >
                    ×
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
                  <p className="empty">{t('这个箱子是空的', 'This chest is empty')}</p>
                ) : (
                  <div className="chest-items-grid">
                    {modalSlots.map((item, index) => {
                      const highlight =
                        item !== null && keyword.length > 0 && matchesKeyword(item.name, item.nameEn, keyword);
                      return (
                        <ItemSlot
                          key={index}
                          item={item}
                          highlight={highlight}
                          dimmed={keyword.length > 0 && !highlight}
                          onHover={handleHover}
                          onLeave={handleLeave}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            </div>,
            document.body,
          )
        : null}

      <ItemTooltip tooltip={tooltip} />
    </Panel>
  );
}
