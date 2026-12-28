import { isEnglish, langFile, t } from './i18n';
import { loadXnbJson } from './xnb';

export interface ItemLike {
  name: string;
  type?: string;
  itemId?: string;
  parentSheetIndex?: number;
  bigCraftable?: boolean;
  preserve?: string;
  preservedParentSheetIndex?: number;
}

// 游戏本地化文本缺失或名称不一致的物品，用官方中文名补齐
const OVERRIDES: Record<string, string> = {
  'Basilisk Paw': '蛇怪之爪',
  'Book of Mysteries': '谜之书',
  'Combat Quarterly': '战斗季刊',
  'Dwarvish Safety Manual': '矮人安全手册',
  'Fairy Box': '仙灵宝盒',
  'Frog Egg': '青蛙蛋',
  'FrogEgg': '青蛙蛋',
  'Jack Be Nimble Jack Be Thick': '身轻如燕，身强体壮',
  'Jewels of the Sea': '海之宝石',
  'Large Goat Milk': '大瓶羊奶',
  'Mining Monthly': '采矿月刊',
  'Monster Compendium': '怪物图鉴',
  'Parrot Egg': '鹦鹉蛋',
  'ParrotEgg': '鹦鹉蛋',
  'Piña Colada': '椰林飘香',
  'Price Catalogue': '价格目录',
  'Stardew Valley Almanac': '星露谷年鉴',
  'Strange Doll (green)': '诡异玩偶（绿）',
  'Strange Doll (yellow)': '诡异玩偶（黄）',
  "The Alleyway Buffet": '小巷自助餐',
  "The Art O' Crabbing": '捕蟹秘籍',
  'White Turban': '白色头巾',
  "Woodcutter's Weekly": '樵夫周刊',
  "Woody's Secret": '伍迪的秘密',
  'Sturgeon Roe': '鲟鱼籽',
  'Dried Fruit': '果干',
  'Dried Mushrooms': '蘑菇干货',
  'Smoked Fish': '熏鱼',
  'Large Egg': '大鸡蛋',
};

const DESCRIPTION_OVERRIDES: Record<string, string> = {
  'White Turban': '一条镶着蓝边的精致白色丝绸头巾。',
  'Fairy Box': '召唤一个跟随你的仙灵，帮你攻击附近的敌人。',
  'Parrot Egg': '召唤一只跟随你的鹦鹉，杀怪时有几率掉落金币。',
  'ParrotEgg': '召唤一只跟随你的鹦鹉，杀怪时有几率掉落金币。',
  'Frog Egg': '召唤一只跟随你的饥饿青蛙。',
  'FrogEgg': '召唤一只跟随你的饥饿青蛙。',
  'Monster Compendium': '记载着山谷中各种怪物的图鉴。',
  'Dried Fruit': '有嚼劲的果干。',
  'Dried Mushrooms': '一包美味蘑菇。',
  'Smoked Fish': '一整条鱼，烟熏风味恰到好处。',
  'Large Goat Milk': '一加仑口感细腻的山羊奶。',
};

const TOOL_TYPES = new Set([
  'Pickaxe',
  'Axe',
  'Hoe',
  'WateringCan',
  'FishingRod',
  'Pan',
  'TrashCan',
  'Shears',
  'MilkPail',
  'Wand',
  'Slingshot',
  'ReturnScepter',
]);

const ROD_KEYS: Record<string, string> = {
  'Bamboo Pole': 'FishingRod_Bamboo',
  'Training Rod': 'FishingRod_Training',
  'Fiberglass Rod': 'FishingRod_Fiberglass',
  'Iridium Rod': 'FishingRod_Iridium',
  'Advanced Iridium Rod': 'FishingRod_AdvancedIridium',
};

const TOOL_TIERS = ['Copper', 'Steel', 'Gold', 'Iridium'];

const PRESERVE_FALLBACK_NAMES: Record<string, string> = {
  Wine: '{0}酒',
  Jelly: '{0}果酱',
  Juice: '{0}果汁',
  Pickles: '腌制{0}',
  Roe: '{0}鱼籽',
  AgedRoe: '腌制的{0}鱼籽',
  DriedFruit: '{0}干',
  DriedMushrooms: '蘑菇干货',
  SmokedFish: '烟熏{0}',
  Honey: '{0}蜂蜜',
  SpecificBait: '{0}鱼饵',
};

const PRESERVE_FALLBACK_NAMES_EN: Record<string, string> = {
  Wine: '{0} Wine',
  Jelly: '{0} Jelly',
  Juice: '{0} Juice',
  Pickles: 'Pickled {0}',
  Roe: '{0} Roe',
  AgedRoe: 'Aged {0} Roe',
  DriedFruit: 'Dried {0}',
  DriedMushrooms: 'Dried Mushrooms',
  SmokedFish: 'Smoked {0}',
  Honey: '{0} Honey',
  SpecificBait: '{0} Bait',
};

const EGG_ID_NAMES: Record<string, string> = {
  '176': 'WhiteEgg',
  '180': 'BrownEgg',
  WhiteEgg: 'WhiteEgg',
  BrownEgg: 'BrownEgg',
};

export function normalizeItemKey(raw: string): string {
  const ascii = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return `${ascii.replace(/[^A-Za-z0-9]/g, '')}_Name`;
}

function normalizeRaw(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toLowerCase();
}

function overrideKey(raw: string): string {
  return normalizeRaw(raw);
}

const OVERRIDE_NORM = new Map<string, string>();
for (const [key, value] of Object.entries(OVERRIDES)) {
  OVERRIDE_NORM.set(overrideKey(key), value);
}

const DESC_OVERRIDE_NORM = new Map<string, string>();
for (const [key, value] of Object.entries(DESCRIPTION_OVERRIDES)) {
  DESC_OVERRIDE_NORM.set(overrideKey(key), value);
}

// 本地化字典的小写键索引（游戏不同文本文件里的键大小写不统一）
const lowerCache = new WeakMap<Record<string, string>, Map<string, string>>();

function lowerDict(dict: Record<string, string>): Map<string, string> {
  let map = lowerCache.get(dict);
  if (!map) {
    map = new Map<string, string>();
    for (const [key, value] of Object.entries(dict)) {
      if (typeof value === 'string' && value.trim().length > 0) {
        map.set(key.toLowerCase(), value);
      }
    }
    lowerCache.set(dict, map);
  }
  return map;
}

let cache: Promise<Record<string, string>> | null = null;

export function loadItemNames(): Promise<Record<string, string>> {
  if (!cache) {
    cache = (async () => {
      const files = [
        'Strings/Objects.xnb',
        'Strings/BigCraftables.xnb',
        'Strings/Weapons.xnb',
        'Strings/Tools.xnb',
        'Strings/Furniture.xnb',
        'Strings/Shirts.xnb',
        'Strings/Pants.xnb',
        'Strings/1_6_Strings.xnb',
      ].map((file) => langFile(file));
      const sources = await Promise.all(
        files.map((file) =>
          loadXnbJson<Record<string, string>>(file).catch(() => ({}) as Record<string, string>),
        ),
      );

      const merged: Record<string, string> = {};
      for (const source of sources) {
        Object.assign(merged, source);
      }
      return merged;
    })();
    cache.catch(() => {
      cache = null;
    });
  }
  return cache;
}

function toItem(item: ItemLike | string): ItemLike {
  return typeof item === 'string' ? { name: item } : item;
}

function stripPreserveBase(rawName: string, preserve: string): string {
  switch (preserve) {
    case 'Wine':
      return rawName.replace(/\s+Wine$/i, '');
    case 'Jelly':
      return rawName.replace(/\s+Jelly$/i, '');
    case 'Juice':
      return rawName.replace(/\s+Juice$/i, '');
    case 'Pickles':
      return rawName.replace(/^Pickled\s+/i, '').replace(/\s+Pickles$/i, '');
    case 'Roe':
      return rawName.replace(/\s+Roe$/i, '');
    case 'AgedRoe':
      return rawName.replace(/^Aged\s+/i, '').replace(/\s+Roe$/i, '');
    case 'SmokedFish':
      return rawName.replace(/^Smoked\s+/i, '');
    case 'Honey':
      return rawName.replace(/\s+Honey$/i, '');
    case 'SpecificBait':
      return rawName.replace(/\s+Bait$/i, '');
    case 'DriedFruit':
    case 'DriedMushrooms':
      return rawName.replace(/^Dried\s+/i, '').replace(/\s+Dried$/i, '');
    default:
      return rawName;
  }
}

function toolKeys(rawName: string, type?: string): string[] {
  const keys: string[] = [];
  const trimmed = rawName.trim();
  if (ROD_KEYS[trimmed]) {
    keys.push(ROD_KEYS[trimmed]);
  }

  const words = trimmed.split(/\s+/);
  if (words.length >= 2 && TOOL_TIERS.includes(words[0])) {
    const tier = words[0];
    const tool = words.slice(1).join('');
    if (tool) {
      keys.push(`${tool}_${tier}`);
    }
  }

  const base = trimmed.replace(/^(Iridium|Gold|Steel|Copper)\s+/i, '').replace(/\s+/g, '');
  if (base) {
    keys.push(base);
  }
  if (type) {
    keys.push(type);
  }
  return keys;
}

function isFurnitureType(type?: string): boolean {
  return Boolean(type && type.toLowerCase().includes('furniture'));
}

function lookupName(item: ItemLike, dict: Record<string, string>): string | null {
  const low = lowerDict(dict);
  const raw = item.name ?? '';
  const normRaw = normalizeRaw(raw);
  const type = item.type ?? '';

  // 1. 手工覆盖（仅中文界面使用）
  const override = isEnglish() ? undefined : OVERRIDES[raw] ?? OVERRIDE_NORM.get(normRaw);
  if (override) {
    return override;
  }

  // 2. 果酒 / 果酱 / 鱼籽等彩色物品
  const preserve = item.preserve?.trim();
  if (preserve) {
    const baseRaw = stripPreserveBase(raw, preserve);
    if (baseRaw !== raw && baseRaw.length > 0) {
      const baseItem: ItemLike = { ...item, name: baseRaw, preserve: '', type: 'Object', bigCraftable: false };
      const baseTranslated = lookupName(baseItem, dict);
      if (baseTranslated && baseTranslated !== baseRaw) {
        const fallback = isEnglish() ? PRESERVE_FALLBACK_NAMES_EN[preserve] : PRESERVE_FALLBACK_NAMES[preserve];
        const template = low.get(`${preserve.toLowerCase()}_flavored_name`) ?? fallback;
        if (template) {
          return template.replace('{0}', baseTranslated);
        }
        return `${baseTranslated}${preserve}`;
      }
    }
  }

  // 3. 工具（十字镐、斧头、鱼竿、喷壶等）
  if (TOOL_TYPES.has(type)) {
    for (const key of toolKeys(raw, type)) {
      const hit = low.get(`${key.toLowerCase()}_name`);
      if (hit) {
        return hit;
      }
    }
  }

  // 4. 家具（Furniture 文本键没有 _Name 后缀）
  if (isFurnitureType(type)) {
    const hit = low.get(normRaw) ?? low.get(`${normRaw}_name`);
    if (hit) {
      return hit;
    }
  }

  // 5. 服饰（上衣 / 裤子）
  if (type === 'Clothing' || type === 'Shirt' || type === 'Pants') {
    const id = item.itemId ?? '';
    const candidates = [
      id ? low.get(`${normRaw}_${id}_name`) : undefined,
      low.get(`${normRaw}_name`),
      low.get(normRaw),
    ];
    for (const candidate of candidates) {
      if (candidate) {
        return candidate;
      }
    }
  }

  // 6. 帽子、饰品（1_6_Strings）
  if (type === 'Hat' || type === 'Trinket') {
    const hit = low.get(`${normRaw}_name`) ?? low.get(normRaw);
    if (hit) {
      return hit;
    }
  }

  // 7. 鸡蛋等与物品 ID 名称不一致的原版物品
  if (type === 'Object' && raw === 'Egg') {
    const idKey = String(item.itemId ?? item.parentSheetIndex ?? '');
    const mapped = EGG_ID_NAMES[idKey];
    if (mapped) {
      const hit = low.get(`${mapped.toLowerCase()}_name`);
      if (hit) {
        return hit;
      }
    }
  }

  if (item.bigCraftable && /^rarecrow$/i.test(raw)) {
    return low.get('rarecrow_1_name') ?? t('珍奇乌鸦', 'Rarecrow');
  }

  // 8. 通用查找
  const generic = low.get(`${normRaw}_name`) ?? low.get(normRaw);
  if (generic) {
    return generic;
  }

  return null;
}

function lookupDescription(item: ItemLike, dict: Record<string, string>): string | null {
  const low = lowerDict(dict);
  const raw = item.name ?? '';
  const normRaw = normalizeRaw(raw);
  const type = item.type ?? '';

  const override = isEnglish() ? undefined : DESCRIPTION_OVERRIDES[raw] ?? DESC_OVERRIDE_NORM.get(normRaw);
  if (override) {
    return override;
  }

  const preserve = item.preserve?.trim();
  if (preserve) {
    const hit = low.get(`${preserve.toLowerCase()}_description`);
    if (hit) {
      return hit;
    }
  }

  if (TOOL_TYPES.has(type)) {
    for (const key of toolKeys(raw, type)) {
      const hit = low.get(`${key.toLowerCase()}_description`);
      if (hit) {
        return hit;
      }
    }
  }

  if (isFurnitureType(type)) {
    const hit = low.get(`${normRaw}_description`);
    if (hit) {
      return hit;
    }
  }

  if (type === 'Clothing' || type === 'Shirt' || type === 'Pants') {
    const id = item.itemId ?? '';
    const candidates = [
      id ? low.get(`${normRaw}_${id}_description`) : undefined,
      low.get(`${normRaw}_description`),
    ];
    for (const candidate of candidates) {
      if (candidate) {
        return candidate;
      }
    }
  }

  if (type === 'Hat' || type === 'Trinket') {
    const hit = low.get(`${normRaw}_description`);
    if (hit) {
      // 饰品描述里的数值占位符用问号代替
      return hit.replace(/\{\d+\}/g, '?');
    }
  }

  if (item.bigCraftable && /^rarecrow$/i.test(raw)) {
    return t('将它们全部收齐！', 'Collect them all!');
  }

  if (type === 'Object' && raw === 'Egg') {
    const idKey = String(item.itemId ?? item.parentSheetIndex ?? '');
    const mapped = EGG_ID_NAMES[idKey];
    if (mapped) {
      const hit = low.get(`${mapped.toLowerCase()}_description`);
      if (hit) {
        return hit;
      }
    }
  }

  const generic = low.get(`${normRaw}_description`);
  return generic ?? null;
}

export function translateItemName(item: ItemLike | string, dict: Record<string, string>): string {
  const target = toItem(item);
  return lookupName(target, dict) ?? target.name ?? '';
}

export function translateItemDescription(item: ItemLike | string, dict: Record<string, string>): string {
  const target = toItem(item);
  return lookupDescription(target, dict) ?? '';
}
