import { loadXnbJson } from './xnb';

export type SpriteKind = 'normal' | 'tall' | 'shirt' | 'pants';

export interface SpriteEntry {
  sheet: string;
  index: number;
  kind: SpriteKind;
}

interface RawSpriteData {
  Texture?: string | null;
  SpriteIndex?: number;
  MenuSpriteIndex?: number;
  SheetIndex?: number;
}

export interface SpriteTables {
  objects: Map<string, SpriteEntry>;
  tools: Map<string, SpriteEntry>;
  weapons: Map<string, SpriteEntry>;
  bigCraftables: Map<string, SpriteEntry>;
  trinkets: Map<string, SpriteEntry>;
  shirts: Map<string, SpriteEntry>;
  pants: Map<string, SpriteEntry>;
}

// 物品贴图资源名（如 TileSheets\Objects_2）转成游戏资源路径
function normalizeSheet(raw: string | null | undefined, fallback: string): string {
  const value = raw && raw.trim().length > 0 ? raw : fallback;
  const normalized = value.replace(/\\/g, '/').replace(/^\/+/, '');
  if (normalized.toLowerCase().startsWith('mods/')) {
    return normalizeSheet(null, fallback);
  }
  return normalized.toLowerCase().endsWith('.xnb') ? normalized : `${normalized}.xnb`;
}

type IndexMode = 'sprite' | 'menu' | 'sheetIndex';

function buildTable(
  raw: Record<string, RawSpriteData>,
  defaultSheet: string,
  mode: IndexMode,
  kind: SpriteKind,
): Map<string, SpriteEntry> {
  const map = new Map<string, SpriteEntry>();
  for (const [key, value] of Object.entries(raw)) {
    if (!value || typeof value !== 'object') {
      continue;
    }
    let index: number;
    if (mode === 'menu') {
      const menuIndex = value.MenuSpriteIndex ?? -1;
      index = menuIndex >= 0 ? menuIndex : value.SpriteIndex ?? -1;
    } else if (mode === 'sheetIndex') {
      index = value.SheetIndex ?? value.SpriteIndex ?? -1;
    } else {
      index = value.SpriteIndex ?? -1;
    }
    if (index < 0) {
      continue;
    }
    map.set(key.toLowerCase(), { sheet: normalizeSheet(value.Texture, defaultSheet), index, kind });
  }
  return map;
}

let cache: Promise<SpriteTables> | null = null;

// 读取游戏数据表（Data/Objects、Tools、Weapons、BigCraftables、Trinkets、Shirts、Pants），
// 与游戏一样按数据里的贴图与精灵索引绘制图标
export function loadItemSprites(): Promise<SpriteTables> {
  if (!cache) {
    cache = Promise.all([
      loadXnbJson<Record<string, RawSpriteData>>('Data/Objects.xnb').catch(() => ({}) as Record<string, RawSpriteData>),
      loadXnbJson<Record<string, RawSpriteData>>('Data/Tools.xnb').catch(() => ({}) as Record<string, RawSpriteData>),
      loadXnbJson<Record<string, RawSpriteData>>('Data/Weapons.xnb').catch(() => ({}) as Record<string, RawSpriteData>),
      loadXnbJson<Record<string, RawSpriteData>>('Data/BigCraftables.xnb').catch(
        () => ({}) as Record<string, RawSpriteData>,
      ),
      loadXnbJson<Record<string, RawSpriteData>>('Data/Trinkets.xnb').catch(
        () => ({}) as Record<string, RawSpriteData>,
      ),
      loadXnbJson<Record<string, RawSpriteData>>('Data/Shirts.xnb').catch(() => ({}) as Record<string, RawSpriteData>),
      loadXnbJson<Record<string, RawSpriteData>>('Data/Pants.xnb').catch(() => ({}) as Record<string, RawSpriteData>),
    ]).then(([objects, tools, weapons, bigCraftables, trinkets, shirts, pants]) => ({
      objects: buildTable(objects, 'Maps\\springobjects', 'sprite', 'normal'),
      tools: buildTable(tools, 'TileSheets\\tools', 'menu', 'normal'),
      weapons: buildTable(weapons, 'TileSheets\\weapons', 'sprite', 'normal'),
      bigCraftables: buildTable(bigCraftables, 'TileSheets\\Craftables', 'sprite', 'tall'),
      trinkets: buildTable(trinkets, 'TileSheets\\Objects_2', 'sheetIndex', 'normal'),
      shirts: buildTable(shirts, 'Characters\\Farmer\\shirts', 'sprite', 'shirt'),
      pants: buildTable(pants, 'Characters\\Farmer\\pants', 'sprite', 'pants'),
    }));
    cache.catch(() => {
      cache = null;
    });
  }
  return cache;
}

const TOOL_TYPES = new Set([
  'Pickaxe',
  'Axe',
  'Hoe',
  'WateringCan',
  'FishingRod',
  'Pan',
  'Wand',
  'Shears',
  'MilkPail',
  'ReturnScepter',
  'TrashCan',
]);

export function findItemSprite(
  sprites: SpriteTables,
  item: { type: string; itemId: string; bigCraftable?: boolean },
): SpriteEntry | null {
  const id = (item.itemId || '').replace(/^\([A-Za-z]+\)/, '').toLowerCase();
  if (!id) {
    return null;
  }
  if (item.bigCraftable) {
    return sprites.bigCraftables.get(id) ?? null;
  }
  const type = item.type;
  if (type === 'MeleeWeapon' || type === 'Weapon' || type === 'Slingshot') {
    return sprites.weapons.get(id) ?? null;
  }
  if (TOOL_TYPES.has(type)) {
    return sprites.tools.get(id) ?? null;
  }
  if (type === 'Trinket') {
    return sprites.trinkets.get(id) ?? null;
  }
  if (type === 'Clothing' || type === 'Shirt' || type === 'Pants') {
    return sprites.shirts.get(id) ?? sprites.pants.get(id) ?? null;
  }
  return sprites.objects.get(id) ?? null;
}
