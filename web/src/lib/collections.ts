import fishRaw from 'stardew-valley-data/data/fish.json';
import mineralsRaw from 'stardew-valley-data/data/minerals.json';
import artifactsRaw from 'stardew-valley-data/data/artifacts.json';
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
import { isEnglish, langFile, t } from './i18n';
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
const minerals = mineralsRaw as NamedEntry[];
const artifacts = artifactsRaw as NamedEntry[];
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

// 官方收集页图鉴（collections.json 与游戏内收集页一致）：
// 鱼 72 种（不含二代传说鱼等不在收集页的鱼）、矿物 53 种、文物 42 种、料理 81 种、配方 149 种
const OFFICIAL_FISH_IDS = (collectionsRaw as { fish: string[] }).fish;
const OFFICIAL_MINERAL_IDS = (collectionsRaw as { minerals: string[] }).minerals;
const OFFICIAL_ARTIFACT_IDS = (collectionsRaw as { artifacts: string[] }).artifacts;
const OFFICIAL_COOKING_NAMES = (collectionsRaw as { cooking: string[] }).cooking;
const OFFICIAL_CRAFTING_NAMES = (collectionsRaw as { crafting: string[] }).crafting;

function nameById(list: NamedEntry[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const entry of list) {
    const id = String(entry.id);
    if (!map.has(id)) {
      map.set(id, entry.name);
    }
  }
  return map;
}

const fishNames = nameById(fish);
const mineralNames = nameById(minerals);
const artifactNames = nameById(artifacts);

const OFFICIAL_FISH: NamedEntry[] = OFFICIAL_FISH_IDS.map((rawId) => {
  const id = String(rawId);
  return { id, name: fishNames.get(id) ?? id };
});
const OFFICIAL_MINERALS: NamedEntry[] = OFFICIAL_MINERAL_IDS.map((rawId) => {
  const id = String(rawId);
  return { id, name: mineralNames.get(id) ?? id };
});
const OFFICIAL_ARTIFACTS: NamedEntry[] = OFFICIAL_ARTIFACT_IDS.map((rawId) => {
  const id = String(rawId);
  return { id, name: artifactNames.get(id) ?? id };
});
const OFFICIAL_COOKING: NamedEntry[] = OFFICIAL_COOKING_NAMES.map((name) => ({ id: name, name }));
const OFFICIAL_CRAFTING: NamedEntry[] = OFFICIAL_CRAFTING_NAMES.map((name) => ({ id: name, name }));

// 游戏内料理名称别名（存档里的烹饪配方键名与收集页名称不完全一致）
const COOKING_ALIASES: Record<string, string> = {
  'cheese cauli.': 'cheese cauliflower',
  'vegetable stew': 'vegetable medley',
  cookies: 'cookie',
  'eggplant parm.': 'eggplant parmesan',
  'cran. sauce': 'cranberry sauce',
  "dish o' the sea": "dish o' the sea",
};

function normalizeCookingName(name: string): string {
  const lower = name.trim().toLowerCase();
  return COOKING_ALIASES[lower] ?? lower;
}

// 官方秘密笔记：秘密笔记 1-27、日记残页 1-11（对应存档里的 1001-1011），共 38 项
const OFFICIAL_SECRET_NOTES: Array<{ id: string; nameZh: string; nameEn: string }> = [
  ...Array.from({ length: 27 }, (_, index) => {
    const num = index + 1;
    return { id: String(num), nameZh: `秘密笔记 #${num}`, nameEn: `Secret Note #${num}` };
  }),
  ...Array.from({ length: 11 }, (_, index) => {
    const num = index + 1;
    return { id: String(1000 + num), nameZh: `日记残页 #${num}`, nameEn: `Journal Scrap #${num}` };
  }),
];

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
    achievementStringsCache = loadXnbJson<Record<string, string>>(langFile('Data/Achievements.xnb')).catch(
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

    for (const list of [crops, forageables, artisanGoods, monsterLoot, fish, minerals, artifacts]) {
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

export interface OfficialProgress {
  fish: { obtained: number; total: number };
  shipped: { obtained: number; total: number };
  minerals: { obtained: number; total: number };
  artifacts: { obtained: number; total: number };
  cookingRecipes: { obtained: number; total: number };
  craftingRecipes: { obtained: number; total: number };
  achievements: { obtained: number; total: number };
  secretNotes: { obtained: number; total: number };
  professions: { obtained: number; total: number };
}

/** 按官方收集图鉴统计各项进度（已获得 / 官方总数） */
export function getOfficialProgress(farmer: FarmerData): OfficialProgress {
  const caught = new Set(Object.keys(farmer.fishCaught).map(stripItemPrefix));
  const mineralsFound = new Set(Object.keys(farmer.mineralsFound).map(stripItemPrefix));
  const artifactsFound = new Set(Object.keys(farmer.archaeologyFound).map(stripItemPrefix));
  const cookingLearned = new Set(farmer.cookingRecipes.map((name) => normalizeCookingName(name)));
  const craftingLearned = new Set(farmer.craftingRecipes.map((name) => name.toLowerCase()));
  const unlocked = new Set(farmer.achievements.map(String));
  const notesSeen = new Set(farmer.secretNotesSeen.map(String));
  const ownedProfessions = new Set(farmer.professions.map(String));

  return {
    fish: { obtained: OFFICIAL_FISH.filter((entry) => caught.has(entry.id)).length, total: OFFICIAL_FISH.length },
    shipped: getShippedProgress(farmer),
    minerals: {
      obtained: OFFICIAL_MINERALS.filter((entry) => mineralsFound.has(entry.id)).length,
      total: OFFICIAL_MINERALS.length,
    },
    artifacts: {
      obtained: OFFICIAL_ARTIFACTS.filter((entry) => artifactsFound.has(entry.id)).length,
      total: OFFICIAL_ARTIFACTS.length,
    },
    cookingRecipes: {
      obtained: OFFICIAL_COOKING.filter((entry) => cookingLearned.has(normalizeCookingName(entry.name))).length,
      total: OFFICIAL_COOKING.length,
    },
    craftingRecipes: {
      obtained: OFFICIAL_CRAFTING.filter((entry) => craftingLearned.has(entry.name.toLowerCase())).length,
      total: OFFICIAL_CRAFTING.length,
    },
    achievements: {
      obtained: achievements.filter((entry) => unlocked.has(String(entry.id))).length,
      total: achievements.length,
    },
    secretNotes: {
      obtained: OFFICIAL_SECRET_NOTES.filter((entry) => notesSeen.has(entry.id)).length,
      total: OFFICIAL_SECRET_NOTES.length,
    },
    professions: {
      obtained: professions.filter((entry) => ownedProfessions.has(String(entry.id))).length,
      total: professions.length,
    },
  };
}

function translate(raw: string, names: Record<string, string>, id?: string): string {
  return translateItemName(id ? { name: raw, type: 'Object', itemId: id } : raw, names);
}

const FESTIVAL_NAMES: Record<string, { zh: string; en: string }> = {
  spring13: { zh: '复活节', en: 'Egg Festival' },
  spring24: { zh: '花舞节', en: 'Flower Dance' },
  summer11: { zh: '夏威夷宴会', en: 'Luau' },
  summer28: { zh: '月光水母之舞', en: 'Dance of the Moonlight Jellies' },
  fall16: { zh: '星露谷展览会', en: 'Stardew Valley Fair' },
  fall27: { zh: '万灵节', en: "Spirit's Eve" },
  winter8: { zh: '冰雪节', en: 'Festival of Ice' },
  winter25: { zh: '冬日星盛宴', en: 'Feast of the Winter Star' },
  spring15: { zh: '沙漠节', en: 'Desert Festival' },
  spring16: { zh: '沙漠节', en: 'Desert Festival' },
  spring17: { zh: '沙漠节', en: 'Desert Festival' },
  summer20: { zh: '鳟鱼大赛', en: 'Trout Derby' },
  summer21: { zh: '鳟鱼大赛', en: 'Trout Derby' },
  winter12: { zh: '鱿鱼节', en: 'SquidFest' },
  winter13: { zh: '鱿鱼节', en: 'SquidFest' },
};

function eventDisplayName(id: string): string {
  if (id.startsWith('festival_')) {
    const key = id.replace('festival_', '');
    const festival = FESTIVAL_NAMES[key];
    return festival ? t(festival.zh, festival.en) : t(`节日事件 ${key}`, `Festival Event ${key}`);
  }
  if (id === 'prizeTicketIntro') {
    return t('兑奖券引导事件', 'Prize Ticket Intro');
  }
  if (id === 'MovieTheaterScreening') {
    return t('电影院观影事件', 'Movie Theater Screening');
  }
  return t(`事件 #${id}`, `Event #${id}`);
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
        name: t(`物品 #${id}`, `Item #${id}`),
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
        title: t('钓到的鱼', 'Fish Caught'),
        subtitle: t(
          '按官方鱼类收集图鉴：已钓到与还未钓到的鱼',
          'Official fish collection: fish you have caught and those still missing',
        ),
        hasCatalog: true,
        items: buildNamedList(OFFICIAL_FISH, obtained, names, { includeExtras: false }),
      });
    }

    case 'minerals': {
      const obtained = new Map<string, number>();
      for (const [id, count] of Object.entries(farmer.mineralsFound)) {
        obtained.set(stripItemPrefix(id), count);
      }
      return summarize({
        key,
        title: t('发现矿物', 'Minerals Found'),
        subtitle: t(
          '按官方矿物收集图鉴：已发现与尚未发现的矿物',
          'Official mineral collection: minerals discovered and those still missing',
        ),
        hasCatalog: true,
        items: buildNamedList(OFFICIAL_MINERALS, obtained, names, { includeExtras: false }),
      });
    }

    case 'artifacts': {
      const obtained = new Map<string, number>();
      for (const [id, count] of Object.entries(farmer.archaeologyFound)) {
        obtained.set(stripItemPrefix(id), count);
      }
      return summarize({
        key,
        title: t('出土文物', 'Artifacts Found'),
        subtitle: t(
          '按官方文物收集图鉴：已出土与尚未出土的文物',
          'Official artifact collection: artifacts unearthed and those still missing',
        ),
        hasCatalog: true,
        items: buildNamedList(OFFICIAL_ARTIFACTS, obtained, names, { includeExtras: false }),
      });
    }

    case 'shipped': {
      const obtained = new Map<string, number>();
      for (const [id, count] of Object.entries(farmer.basicShipped)) {
        obtained.set(stripItemPrefix(id), count);
      }
      return summarize({
        key,
        title: t('出货作物', 'Items Shipped'),
        subtitle: t(
          '按“全部出货”成就要求：已出货与尚未出货的物品',
          'Based on the "Full Shipment" achievement: items shipped and those still missing',
        ),
        hasCatalog: true,
        items: buildNamedList(shippedCatalog(), obtained, names, { includeExtras: false }),
      });
    }

    case 'cookingRecipes': {
      const learned = new Set(farmer.cookingRecipes.map((name) => normalizeCookingName(name)));
      const items: CollectionItem[] = OFFICIAL_COOKING.map((entry) => {
        const obtained = learned.has(normalizeCookingName(entry.name));
        return {
          id: entry.name,
          name: translate(entry.name, names),
          nameEn: entry.name,
          obtained,
          count: obtained ? 1 : 0,
        };
      });
      return summarize({
        key,
        title: t('烹饪食谱', 'Cooking Recipes'),
        subtitle: t(
          '按官方食谱：已学会的料理与尚未学会的料理',
          'Official recipes: dishes learned and those still unlearned',
        ),
        hasCatalog: true,
        items,
      });
    }

    case 'craftingRecipes': {
      const learned = new Set(farmer.craftingRecipes.map((name) => name.toLowerCase()));
      const items: CollectionItem[] = OFFICIAL_CRAFTING.map((entry) => {
        const obtained = learned.has(entry.name.toLowerCase());
        return {
          id: entry.name,
          name: translate(entry.name, names),
          nameEn: entry.name,
          obtained,
          count: obtained ? 1 : 0,
        };
      });
      return summarize({
        key,
        title: t('制作配方', 'Crafting Recipes'),
        subtitle: t(
          '按官方配方：已学会的配方与尚未学会的配方',
          'Official recipes: recipes learned and those still unlearned',
        ),
        hasCatalog: true,
        items,
      });
    }

    case 'achievements': {
      const unlocked = new Set(farmer.achievements.map(String));
      const items: CollectionItem[] = achievements.map((entry) => {
        const localized = achievementStrings[String(entry.id)];
        const localizedName = localized ? localized.split('^')[0] : '';
        return {
          id: String(entry.id),
          name: localizedName || entry.name,
          nameEn: entry.name,
          obtained: unlocked.has(String(entry.id)),
          count: unlocked.has(String(entry.id)) ? 1 : 0,
        };
      });
      return summarize({
        key,
        title: t('成就', 'Achievements'),
        subtitle: t('已解锁与尚未解锁的成就', 'Unlocked and locked achievements'),
        hasCatalog: true,
        items,
      });
    }

    case 'secretNotes': {
      const seen = new Set(farmer.secretNotesSeen.map(String));
      const items: CollectionItem[] = OFFICIAL_SECRET_NOTES.map((entry) => ({
        id: entry.id,
        name: t(entry.nameZh, entry.nameEn),
        nameEn: entry.nameEn,
        obtained: seen.has(entry.id),
        count: seen.has(entry.id) ? 1 : 0,
      }));
      return summarize({
        key,
        title: t('秘密笔记', 'Secret Notes'),
        subtitle: t(
          '按官方收集页：已发现的秘密笔记与日记残页',
          'Official collection: secret notes and journal scraps found',
        ),
        hasCatalog: true,
        items,
      });
    }

    case 'events': {
      const items: CollectionItem[] = farmer.eventsSeen.map((id, index) => ({
        id: `${index}`,
        name: eventDisplayName(id),
        nameEn: id,
        obtained: true,
        count: 1,
      }));
      return summarize({
        key,
        title: t('经历事件', 'Events Seen'),
        subtitle: t(`已触发 ${items.length} 个剧情/节日事件`, `Triggered ${items.length} story/festival events`),
        hasCatalog: false,
        items,
      });
    }

    case 'mail': {
      // 官方收集页的信件页签只统计存档 mailReceived 中属于 Data/Mail 的信件
      const [mailKeys, mailLocalized] = await Promise.all([
        loadXnbJson<Record<string, string>>('Data/Mail.xnb').catch(() => ({}) as Record<string, string>),
        loadXnbJson<Record<string, string>>(langFile('Data/Mail.xnb')).catch(() => ({}) as Record<string, string>),
      ]);
      const hasMailData = Object.keys(mailKeys).length > 0;
      const mailData = Object.keys(mailLocalized).length > 0 ? mailLocalized : mailKeys;
      const items: CollectionItem[] = farmer.mailReceived
        .filter((id) => !hasMailData || Object.prototype.hasOwnProperty.call(mailKeys, id))
        .map((id, index) => {
          const raw = mailData[id] ?? '';
          const title = raw.includes('[#]') ? raw.split('[#]')[1].trim() : '';
          return {
            id: `${index}`,
            name: title || id,
            nameEn: id,
            obtained: true,
            count: 1,
          };
        });
      return summarize({
        key,
        title: t('收到信件', 'Mail Received'),
        subtitle: t(`按官方信件收集：已收到 ${items.length} 封信件`, `Official mail collection: ${items.length} letters received`),
        hasCatalog: false,
        items,
      });
    }

    case 'professions': {
      const owned = new Set(farmer.professions.map(String));
      const items: CollectionItem[] = professions.map((entry) => ({
        id: String(entry.id),
        name: isEnglish() ? entry.name : (PROFESSION_NAMES[String(entry.id)] ?? entry.name),
        nameEn: entry.name,
        obtained: owned.has(String(entry.id)),
        count: owned.has(String(entry.id)) ? 1 : 0,
      }));
      return summarize({
        key,
        title: t('职业', 'Professions'),
        subtitle: t('已选择的职业与尚未选择的职业', 'Professions chosen and those not yet chosen'),
        hasCatalog: true,
        items,
      });
    }

    case 'backpack':
    default: {
      const items: CollectionItem[] = [
        {
          id: '12',
          name: t('初始背包（12 格）', 'Backpack (12 slots)'),
          nameEn: 'Backpack',
          obtained: true,
          count: 1,
        },
        {
          id: '24',
          name: t('大背包（24 格）', 'Large Pack (24 slots)'),
          nameEn: 'Large Pack',
          obtained: farmer.maxItems >= 24,
          count: farmer.maxItems >= 24 ? 1 : 0,
        },
        {
          id: '36',
          name: t('豪华背包（36 格）', 'Deluxe Pack (36 slots)'),
          nameEn: 'Deluxe Pack',
          obtained: farmer.maxItems >= 36,
          count: farmer.maxItems >= 36 ? 1 : 0,
        },
      ];
      return {
        key: 'backpack',
        title: t('背包容量', 'Backpack Capacity'),
        subtitle: t(
          `当前背包可容纳 ${farmer.maxItems} 格物品`,
          `Backpack can currently hold ${farmer.maxItems} items`,
        ),
        hasCatalog: false,
        obtainedKnown: farmer.maxItems,
        totalKnown: farmer.maxItems,
        items,
      };
    }
  }
}
