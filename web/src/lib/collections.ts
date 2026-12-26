import fishRaw from 'stardew-valley-data/data/fish.json';
import mineralsRaw from 'stardew-valley-data/data/minerals.json';
import artifactsRaw from 'stardew-valley-data/data/artifacts.json';
import cookingRaw from 'stardew-valley-data/data/cooking.json';
import craftingRaw from 'stardew-valley-data/data/crafting.json';
import achievementsRaw from 'stardew-valley-data/data/achievements.json';
import cropsRaw from 'stardew-valley-data/data/crops.json';
import forageablesRaw from 'stardew-valley-data/data/forageables.json';
import artisanGoodsRaw from 'stardew-valley-data/data/artisan-goods.json';
import professionsRaw from 'stardew-valley-data/data/professions.json';
import collectionsRaw from 'stardew-valley-data/data/collections.json';
import treesRaw from 'stardew-valley-data/data/trees.json';
import animalsRaw from 'stardew-valley-data/data/animals.json';
import monsterLootRaw from 'stardew-valley-data/data/monster-loot.json';
import type { FarmerData } from './save';
import { loadItemNames, translateItemName } from './itemNames';
import { loadXnbJson } from './xnb';

export type CollectionKey =
  | 'fish'
  | 'shipped'
  | 'minerals'
  | 'artifacts'
  | 'cookingRecipes'
  | 'craftingRecipes'
  | 'achievements'
  | 'secretNotes'
  | 'events'
  | 'mail'
  | 'professions'
  | 'backpack';

export interface CollectionItem {
  id: string;
  name: string;
  nameEn: string;
  obtained: boolean;
  count: number;
}

export interface CollectionDetail {
  key: CollectionKey;
  title: string;
  subtitle: string;
  hasCatalog: boolean;
  obtainedKnown: number;
  totalKnown: number;
  items: CollectionItem[];
}

interface NamedEntry {
  id: string;
  name: string;
}

const fish = fishRaw as NamedEntry[];
const minerals = (mineralsRaw as Array<NamedEntry & { kind?: string }>).filter((item) => item.kind === 'mineral');
const artifacts = artifactsRaw as NamedEntry[];
const cooking = cookingRaw as NamedEntry[];
const crafting = craftingRaw as NamedEntry[];
const achievements = achievementsRaw as NamedEntry[];
const crops = cropsRaw as NamedEntry[];
const forageables = forageablesRaw as NamedEntry[];
const artisanGoods = artisanGoodsRaw as NamedEntry[];
const professions = professionsRaw as Array<{ id: string; name: string; skill?: string; level?: number }>;

const PROFESSION_NAMES: Record<string, string> = {
  '0': '牧场主',
  '1': '耕种者',
  '2': '鸡舍大师',
  '3': '牧羊人',
  '4': '工匠',
  '5': '农业学家',
  '6': '渔夫',
  '7': '捕兽者',
  '8': '垂钓者',
  '9': '海盗',
  '10': '海员',
  '11': '诱饵大师',
  '12': '林务员',
  '13': '采集者',
  '14': '伐木工',
  '15': '树液采集者',
  '16': '植物学家',
  '17': '追踪者',
  '18': '矿工',
  '19': '地质学家',
  '20': '铁匠',
  '21': '勘探者',
  '22': '挖掘者',
  '23': '宝石学家',
  '24': '战士',
  '25': '侦察兵',
  '26': '蛮力者',
  '27': '防御者',
  '28': '杂技演员',
  '29': '亡命徒',
};

const SHIPPED_IDS = (collectionsRaw as { itemsShipped: string[] }).itemsShipped;
const monsterLoot = monsterLootRaw as NamedEntry[];

// 出货收集（“全部出货”成就）里部分物品的英文名与 ID 无法直接从分类图鉴取到，单独补充
const SHIPPED_EXTRA_NAMES: Record<string, string> = {
  '91': 'Banana',
  '92': 'Sap',
  '334': 'Copper Bar',
  '335': 'Iron Bar',
  '336': 'Gold Bar',
  '337': 'Iridium Bar',
  '338': 'Refined Quartz',
  '378': 'Copper Ore',
  '379': 'Iron Ore',
  '380': 'Gold Ore',
  '382': 'Coal',
  '384': 'Stone',
  '386': 'Iridium Ore',
  '174': 'Large White Egg',
  '176': 'White Egg',
  '180': 'Brown Egg',
  '182': 'Large Brown Egg',
  '184': 'Milk',
  '186': 'Large Milk',
  '289': 'Ostrich Egg',
  '305': 'Void Egg',
  '430': 'Truffle',
  '436': 'Goat Milk',
  '438': 'Large Goat Milk',
  '440': 'Wool',
  '442': 'Duck Egg',
  '444': 'Duck Feather',
  '446': "Rabbit's Foot",
  '613': 'Apple',
  '634': 'Apricot',
  '635': 'Orange',
  '636': 'Peach',
  '637': 'Pomegranate',
  '638': 'Cherry',
  '834': 'Mango',
  DriedFruit: 'Dried Fruit',
  DriedMushrooms: 'Dried Mushrooms',
  SmokedFish: 'Smoked Fish',
};

let shippedCatalogCache: NamedEntry[] | null = null;
let achievementStringsCache: Promise<Record<string, string>> | null = null;

function loadAchievementStrings(): Promise<Record<string, string>> {
  if (!achievementStringsCache) {
    achievementStringsCache = loadXnbJson<Record<string, string>>('Data/Achievements.zh-CN.xnb').catch(
      () => ({}) as Record<string, string>,
    );
  }
  return achievementStringsCache;
}

function stripItemPrefix(id: string): string {
  return id.replace(/^\([A-Za-z]+\)/, '');
}

// 按游戏内“全部出货”成就/收集页要求构建出货图鉴：
// 只包含 collections.itemsShipped 里的物品（作物、采集、工匠品、动物产品等），
// 不含鱼、料理、矿物、文物等另有独立收集页的物品。
function shippedCatalog(): NamedEntry[] {
  if (!shippedCatalogCache) {
    const namesById = new Map<string, string>();
    const add = (id: unknown, name: unknown): void => {
      if (id === null || id === undefined || typeof name !== 'string' || name.length === 0) {
        return;
      }
      const key = String(id);
      if (!namesById.has(key)) {
        namesById.set(key, name);
      }
    };

    for (const list of [crops, forageables, artisanGoods, monsterLoot, fish, cooking, minerals, artifacts]) {
      for (const entry of list) {
        add(entry.id, entry.name);
      }
    }
    for (const tree of treesRaw as Array<{ produce?: NamedEntry }>) {
      if (tree.produce) {
        add(tree.produce.id, tree.produce.name);
      }
    }
    for (const animal of animalsRaw as Array<{ produce?: NamedEntry | NamedEntry[]; deluxeProduce?: NamedEntry }>) {
      const produces = Array.isArray(animal.produce) ? animal.produce : animal.produce ? [animal.produce] : [];
      for (const produce of produces) {
        add(produce.id, produce.name);
      }
      if (animal.deluxeProduce) {
        add(animal.deluxeProduce.id, animal.deluxeProduce.name);
      }
    }

    shippedCatalogCache = SHIPPED_IDS.map((rawId) => {
      const id = String(rawId);
      const name = SHIPPED_EXTRA_NAMES[id] ?? namesById.get(id) ?? id;
      return { id, name };
    });
  }
  return shippedCatalogCache;
}

/** “全部出货”成就进度：已出货种数 / 成就要求的出货种数 */
export function getShippedProgress(farmer: FarmerData): { obtained: number; total: number } {
  const shipped = new Set(Object.keys(farmer.basicShipped).map(stripItemPrefix));
  const catalog = shippedCatalog();
  const obtained = catalog.filter((entry) => shipped.has(entry.id)).length;
  return { obtained, total: catalog.length };
}

function translate(raw: string, names: Record<string, string>, id?: string): string {
  return translateItemName(id ? { name: raw, type: 'Object', itemId: id } : raw, names);
}

function buildNamedList(
  catalog: NamedEntry[],
  obtained: Map<string, number>,
  names: Record<string, string>,
  options: { includeExtras?: boolean } = {},
): CollectionItem[] {
  const seen = new Set<string>();
  const items: CollectionItem[] = catalog.map((entry) => {
    const id = String(entry.id);
    seen.add(id);
    const count = obtained.get(id);
    return {
      id,
      name: translate(entry.name, names, id),
      nameEn: entry.name,
      obtained: count !== undefined && count > 0,
      count: count ?? 0,
    };
  });

  if (options.includeExtras !== false) {
    for (const [id, count] of obtained) {
      if (seen.has(id)) {
        continue;
      }
      items.push({
        id,
        name: `物品 #${id}`,
        nameEn: `Item #${id}`,
        obtained: count > 0,
        count,
      });
    }
  }

  return items;
}

function summarize(detail: Omit<CollectionDetail, 'obtainedKnown' | 'totalKnown'>): CollectionDetail {
  const known = detail.items.filter((item) => item.id !== '' && !item.id.startsWith('extra-'));
  const obtainedKnown = known.filter((item) => item.obtained).length;
  const totalKnown = detail.hasCatalog ? known.length : known.filter((item) => item.obtained).length;
  return { ...detail, obtainedKnown, totalKnown };
}

export async function buildCollectionDetail(key: CollectionKey, farmer: FarmerData): Promise<CollectionDetail> {
  const [names, achievementStrings] = await Promise.all([loadItemNames(), loadAchievementStrings()]);

  switch (key) {
    case 'fish': {
      const obtained = new Map<string, number>();
      for (const [rawId, count] of Object.entries(farmer.fishCaught)) {
        obtained.set(stripItemPrefix(rawId), count);
      }
      return summarize({
        key,
        title: '钓到的鱼',
        subtitle: '点击查看已钓到与还未钓到的鱼',
        hasCatalog: true,
        items: buildNamedList(fish, obtained, names),
      });
    }

    case 'minerals': {
      const obtained = new Map<string, number>();
      for (const [id, count] of Object.entries(farmer.mineralsFound)) {
        obtained.set(stripItemPrefix(id), count);
      }
      return summarize({
        key,
        title: '发现矿物',
        subtitle: '已发现的矿物与尚未发现的矿物',
        hasCatalog: true,
        items: buildNamedList(minerals, obtained, names),
      });
    }

    case 'artifacts': {
      const obtained = new Map<string, number>();
      for (const [id, count] of Object.entries(farmer.archaeologyFound)) {
        obtained.set(stripItemPrefix(id), count);
      }
      return summarize({
        key,
        title: '出土文物',
        subtitle: '已出土的文物与尚未出土的文物',
        hasCatalog: true,
        items: buildNamedList(artifacts, obtained, names),
      });
    }

    case 'shipped': {
      const obtained = new Map<string, number>();
      for (const [id, count] of Object.entries(farmer.basicShipped)) {
        obtained.set(stripItemPrefix(id), count);
      }
      return summarize({
        key,
        title: '出货作物',
        subtitle: '按“全部出货”成就要求：已出货与尚未出货的物品',
        hasCatalog: true,
        items: buildNamedList(shippedCatalog(), obtained, names, { includeExtras: false }),
      });
    }

    case 'cookingRecipes': {
      const learned = new Set(farmer.cookingRecipes.map((name) => name.toLowerCase()));
      const catalog: NamedEntry[] = cooking.map((entry) => ({ id: entry.name, name: entry.name }));
      const items: CollectionItem[] = catalog.map((entry) => {
        const obtained = learned.has(entry.name.toLowerCase());
        return {
          id: entry.id,
          name: translate(entry.name, names),
          nameEn: entry.name,
          obtained,
          count: obtained ? 1 : 0,
        };
      });
      return summarize({
        key,
        title: '烹饪食谱',
        subtitle: '已学会的料理与尚未学会的料理',
        hasCatalog: true,
        items,
      });
    }

    case 'craftingRecipes': {
      const learned = new Set(farmer.craftingRecipes.map((name) => name.toLowerCase()));
      const items: CollectionItem[] = crafting.map((entry) => {
        const obtained = learned.has(entry.name.toLowerCase());
        return {
          id: entry.name,
          name: translate(entry.name, names),
          nameEn: entry.name,
          obtained,
          count: obtained ? 1 : 0,
        };
      });
      for (const name of farmer.craftingRecipes) {
        if (!crafting.some((entry) => entry.name.toLowerCase() === name.toLowerCase())) {
          items.push({ id: name, name: translate(name, names), nameEn: name, obtained: true, count: 1 });
        }
      }
      return summarize({
        key,
        title: '制作配方',
        subtitle: '已学会的配方与尚未学会的配方',
        hasCatalog: true,
        items,
      });
    }

    case 'achievements': {
      const unlocked = new Set(farmer.achievements.map(String));
      const items: CollectionItem[] = achievements.map((entry) => {
        const localized = achievementStrings[String(entry.id)];
        const zhName = localized ? localized.split('^')[0] : entry.name;
        return {
          id: String(entry.id),
          name: zhName || entry.name,
          nameEn: entry.name,
          obtained: unlocked.has(String(entry.id)),
          count: unlocked.has(String(entry.id)) ? 1 : 0,
        };
      });
      return summarize({
        key,
        title: '成就',
        subtitle: '已解锁与尚未解锁的成就',
        hasCatalog: true,
        items,
      });
    }

    case 'secretNotes': {
      const seen = new Set(farmer.secretNotesSeen.map(String));
      const items: CollectionItem[] = [];
      for (let i = 1; i <= 35; i++) {
        const id = String(i);
        const isJournal = i > 25;
        const name = isJournal ? `日记残页 #${i - 25}` : `秘密笔记 #${i}`;
        items.push({
          id,
          name,
          nameEn: isJournal ? `Journal Scrap #${i - 25}` : `Secret Note #${i}`,
          obtained: seen.has(id),
          count: seen.has(id) ? 1 : 0,
        });
      }
      return summarize({
        key,
        title: '秘密笔记',
        subtitle: '已发现的秘密笔记与日记残页',
        hasCatalog: true,
        items,
      });
    }

    case 'events': {
      const items: CollectionItem[] = farmer.eventsSeen.map((id, index) => ({
        id: `${index}`,
        name: id.startsWith('festival_') ? `节日事件 ${id.replace('festival_', '')}` : `事件 #${id}`,
        nameEn: id,
        obtained: true,
        count: 1,
      }));
      return summarize({
        key,
        title: '经历事件',
        subtitle: `已触发 ${items.length} 个剧情/节日事件`,
        hasCatalog: false,
        items,
      });
    }

    case 'mail': {
      const items: CollectionItem[] = farmer.mailReceived.map((id, index) => ({
        id: `${index}`,
        name: id,
        nameEn: id,
        obtained: true,
        count: 1,
      }));
      return summarize({
        key,
        title: '收到信件',
        subtitle: `已收到 ${items.length} 封信件`,
        hasCatalog: false,
        items,
      });
    }

    case 'professions': {
      const owned = new Set(farmer.professions.map(String));
      const items: CollectionItem[] = professions.map((entry) => ({
        id: String(entry.id),
        name: PROFESSION_NAMES[String(entry.id)] ?? entry.name,
        nameEn: entry.name,
        obtained: owned.has(String(entry.id)),
        count: owned.has(String(entry.id)) ? 1 : 0,
      }));
      return summarize({
        key,
        title: '职业',
        subtitle: '已选择的职业与尚未选择的职业',
        hasCatalog: true,
        items,
      });
    }

    case 'backpack':
    default: {
      const items: CollectionItem[] = [
        { id: '12', name: '初始背包（12 格）', nameEn: 'Backpack', obtained: true, count: 1 },
        {
          id: '24',
          name: '大背包（24 格）',
          nameEn: 'Large Pack',
          obtained: farmer.maxItems >= 24,
          count: farmer.maxItems >= 24 ? 1 : 0,
        },
        {
          id: '36',
          name: '豪华背包（36 格）',
          nameEn: 'Deluxe Pack',
          obtained: farmer.maxItems >= 36,
          count: farmer.maxItems >= 36 ? 1 : 0,
        },
      ];
      return {
        key: 'backpack',
        title: '背包容量',
        subtitle: `当前背包可容纳 ${farmer.maxItems} 格物品`,
        hasCatalog: false,
        obtainedKnown: farmer.maxItems,
        totalKnown: farmer.maxItems,
        items,
      };
    }
  }
}
