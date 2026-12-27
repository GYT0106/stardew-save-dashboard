import fishRaw from 'stardew-valley-data/data/fish.json';
import mineralsRaw from 'stardew-valley-data/data/minerals.json';
import artifactsRaw from 'stardew-valley-data/data/artifacts.json';
import achievementsRaw from 'stardew-valley-data/data/achievements.json';
import cookingRaw from 'stardew-valley-data/data/cooking.json';
import craftingRaw from 'stardew-valley-data/data/crafting.json';
import eventsRaw from 'stardew-valley-data/data/events.json';
import secretNotesRaw from 'stardew-valley-data/data/secret-notes.json';
import professionsRaw from 'stardew-valley-data/data/professions.json';
import type { TooltipItem } from '../components/ItemTooltip';
import type { CollectionItem, CollectionKey } from './collections';
import { cursorIcon, getCategoryInfo, type TooltipStatLine } from './itemTooltip';
import { loadItemNames, translateItemDescription, translateItemName } from './itemNames';
import { loadObjectData, type ObjectDataEntry } from './objectData';
import { loadXnbJson } from './xnb';

interface FishEntry {
  id: string;
  name: string;
  description?: string;
  seasons?: string[];
  location?: string;
  weather?: string;
  time?: string;
  difficulty?: number;
  sellPrice?: number;
}

interface CollectibleEntry {
  id: string;
  name: string;
  description?: string;
  sellPrice?: number;
  locations?: string[];
  donationNotes?: string;
}

interface CookingEntry {
  id: string;
  name: string;
  description?: string;
  sellPrice?: number;
  energyHealth?: { energy?: number; health?: number };
  ingredients?: Array<{ id: string; name: string; quantity: number }>;
  buffs?: Array<{ stat: string; value: number }>;
  buffDuration?: number | null;
}

interface CraftingEntry {
  id: string;
  name: string;
  description?: string;
  source?: string;
  output?: { id: string; name: string; quantity: number; isBigCraftable?: boolean };
  ingredients?: Array<{ id: string; name: string; quantity: number }>;
}

interface EventEntry {
  id: string;
  villager: string;
  hearts: number;
  description?: string;
}

interface SecretNoteEntry {
  id: string;
  name: string;
  type?: string;
  description?: string;
}

interface ProfessionEntry {
  id: string;
  name: string;
  skill?: string;
  level?: number;
  description?: string;
}

interface AchievementEntry {
  id: string;
  name: string;
  description?: string;
  reward?: string;
}

const fishList = fishRaw as FishEntry[];
const mineralList = mineralsRaw as CollectibleEntry[];
const artifactList = artifactsRaw as CollectibleEntry[];
const achievementList = achievementsRaw as AchievementEntry[];
const cookingList = cookingRaw as CookingEntry[];
const craftingList = craftingRaw as CraftingEntry[];
const eventList = eventsRaw as EventEntry[];
const secretNoteList = secretNotesRaw as SecretNoteEntry[];
const professionList = professionsRaw as ProfessionEntry[];

const SEASON_ZH: Record<string, string> = {
  spring: '春季',
  summer: '夏季',
  fall: '秋季',
  winter: '冬季',
};

const WEATHER_ZH: Record<string, string> = {
  sunny: '晴天',
  rain: '雨天',
  both: '任意天气',
  any: '任意天气',
  wind: '大风',
  storm: '雷雨',
  snow: '雪天',
  'green rain': '苔雨',
};

const SKILL_ZH: Record<string, string> = {
  Farming: '耕种',
  Fishing: '钓鱼',
  Mining: '采矿',
  Foraging: '采集',
  Combat: '战斗',
};

// 常见地点词的英文 -> 中文（用于 wiki 数据中的地点说明）
const LOCATION_TERMS: Array<[string, string]> = [
  ['Saltwater locations', '所有海水水域'],
  ['Freshwater locations', '所有淡水水域'],
  ['Ginger Island', '姜岛'],
  ['Island North', '姜岛北部'],
  ['Island South', '姜岛南部'],
  ['Island West', '姜岛西部'],
  ['Island East', '姜岛东部'],
  ['Pirate Cove', '海盗湾'],
  ['Volcano Caldera', '火山口'],
  ['Volcano Mines', '火山矿井'],
  ['Skull Cavern', '骷髅洞穴'],
  ['The Mines', '矿井'],
  ['Secret Woods', '秘密森林'],
  ['Mountain Lake', '山间湖泊'],
  ['Forest Pond', '森林池塘'],
  ['Forest River', '森林河流'],
  ['Town River', '小镇河流'],
  ['Cindersap Forest', '煤矿森林'],
  ['Mutant Bug Lair', '变异虫穴'],
  ['Witch\'s Swamp', '女巫沼泽'],
  ['Garbage Can', '垃圾桶'],
  ['Artifact Trove', '古物宝藏'],
  ['Omni Geode', '万象晶球'],
  ['Frozen Geode', '冰封晶球'],
  ['Magma Geode', '岩浆晶球'],
  ['Mystery Box', '谜之盒'],
  ['Golden Coconut', '金椰子'],
  ['Fishing', '钓鱼'],
  ['Foraging', '采集'],
  ['Panning', '淘金'],
  ['Tilling', '耕地'],
  ['Monsters', '怪物'],
  ['Ocean', '海洋'],
  ['Beach', '海滩'],
  ['Desert', '沙漠'],
  ['Mountain', '山区'],
  ['Forest', '森林'],
  ['River', '河流'],
  ['Pond', '池塘'],
  ['Lake', '湖泊'],
  ['Town', '小镇'],
  ['Farm', '农场'],
  ['Sewers', '下水道'],
  ['Mines', '矿井'],
  ['Cavern', '洞穴'],
  ['Cave', '洞穴'],
  ['any floor', '任意层'],
  ['any weather', '任意天气'],
  ['any season', '任意季节'],
  ['Spring', '春季'],
  ['Summer', '夏季'],
  ['Fall', '秋季'],
  ['Winter', '冬季'],
];

const FESTIVALS: Record<string, { name: string; date: string; description: string }> = {
  spring13: { name: '复活节', date: '春季 13 日', description: '在煤矿森林的河边寻找彩蛋，与村民一起庆祝春天的到来。' },
  spring24: { name: '花舞节', date: '春季 24 日', description: '在煤矿森林与村民共舞，单身村民可以邀请舞伴。' },
  summer11: { name: '夏威夷宴会', date: '夏季 11 日', description: '在海滩举办百乐餐，每位村民带来一道菜放进大锅。' },
  summer28: { name: '月光水母之舞', date: '夏季 28 日', description: '夜晚在海滩观看月光水母迁徙的浪漫节日。' },
  fall16: { name: '星露谷展览会', date: '秋季 16 日', description: '在鹈鹕镇广场展示农副产品，参加小游戏并赢取星之果实。' },
  fall27: { name: '万灵节', date: '秋季 27 日', description: '夜晚在鹈鹕镇广场参加万圣节活动，挑战迷宫赢取黄金南瓜。' },
  winter8: { name: '冰雪节', date: '冬季 8 日', description: '在煤矿森林参加冰钓比赛，并欣赏村民制作的冰雕。' },
  winter25: { name: '冬日星盛宴', date: '冬季 25 日', description: '在鹈鹕镇广场与村民交换礼物，共享节日大餐。' },
  spring15: { name: '沙漠节', date: '春季 15 日', description: '在卡利科沙漠举办的三天节日，有商店、比赛和演出。' },
  spring16: { name: '沙漠节', date: '春季 16 日', description: '在卡利科沙漠举办的三天节日，有商店、比赛和演出。' },
  spring17: { name: '沙漠节', date: '春季 17 日', description: '在卡利科沙漠举办的三天节日，有商店、比赛和演出。' },
  summer20: { name: '鳟鱼大赛', date: '夏季 20 日', description: '在煤矿森林举办的钓鱼比赛，钓到带标签的虹鳟鱼可兑换奖励。' },
  summer21: { name: '鳟鱼大赛', date: '夏季 21 日', description: '在煤矿森林举办的钓鱼比赛，钓到带标签的虹鳟鱼可兑换奖励。' },
  winter12: { name: '鱿鱼节', date: '冬季 12 日', description: '在海滩举办的鱿鱼垂钓节日，可兑换奖励。' },
  winter13: { name: '鱿鱼节', date: '冬季 13 日', description: '在海滩举办的鱿鱼垂钓节日，可兑换奖励。' },
};

const PROFESSION_DESCRIPTIONS: Record<string, string> = {
  '0': '动物产品价值提高 20%。',
  '1': '农作物价值提高 10%。',
  '2': '与鸡舍动物友好度提升速度翻倍，孵化时间减半。',
  '3': '与畜棚动物友好度提升速度翻倍，绵羊更快长出羊毛。',
  '4': '工匠物品（酒、奶酪、蛋黄酱等）价值提高 40%。',
  '5': '农作物生长速度提高 10%。',
  '6': '鱼的价值提高 25%。',
  '7': '制作蟹笼所需材料减少。',
  '8': '鱼的价值提高 50%。',
  '9': '钓鱼时宝箱出现几率翻倍。',
  '10': '蟹笼不再产出垃圾。',
  '11': '蟹笼不需要放鱼饵。',
  '12': '砍伐树木获得的木材增加 25%。',
  '13': '采集时有 20% 几率获得双倍物品。',
  '14': '砍树有几率获得硬木。',
  '15': '树液采集器产出速度翻倍。',
  '16': '采集品总是最高品质。',
  '17': '显示附近可采集物品的位置。',
  '18': '采矿时矿石 +1。',
  '19': '有几率获得双倍矿物。',
  '20': '金属锭价值提高 50%。',
  '21': '有几率获得双倍煤炭。',
  '22': '挖掘时获得双倍古物。',
  '23': '宝石有 10% 几率以最高品质出现。',
  '24': '所有攻击伤害提高 10%。',
  '25': '暴击几率提高 50%。',
  '26': '伤害提高 15%。',
  '27': '生命值提高 25。',
  '28': '暴击冷却时间减半。',
  '29': '暴击造成 2 倍伤害。',
};

let extrasCache: Promise<{
  names: Record<string, string>;
  objects: Map<string, ObjectDataEntry>;
  npcNames: Record<string, string>;
  achievementsZh: Record<string, string>;
  mailData: Record<string, string>;
}> | null = null;

function loadExtras() {
  if (!extrasCache) {
    extrasCache = Promise.all([
      loadItemNames(),
      loadObjectData(),
      loadXnbJson<Record<string, string>>('Strings/NPCNames.zh-CN.xnb').catch(() => ({}) as Record<string, string>),
      loadXnbJson<Record<string, string>>('Data/Achievements.zh-CN.xnb').catch(() => ({}) as Record<string, string>),
      loadXnbJson<Record<string, string>>('Data/Mail.xnb').catch(() => ({}) as Record<string, string>),
    ]).then(([names, objects, npcNames, achievementsZh, mailData]) => ({
      names,
      objects,
      npcNames,
      achievementsZh,
      mailData,
    }));
    extrasCache.catch(() => {
      extrasCache = null;
    });
  }
  return extrasCache;
}

function translateSeasons(seasons?: string[]): string {
  if (!seasons || seasons.length === 0) {
    return '';
  }
  if (seasons.length >= 4) {
    return '全年';
  }
  return seasons.map((season) => SEASON_ZH[season.toLowerCase()] ?? season).join('、');
}

function parseClock(raw: string): string | null {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(raw.trim());
  if (!match) {
    return null;
  }
  let hour = Number(match[1]) % 12;
  if (match[3].toUpperCase() === 'PM') {
    hour += 12;
  }
  return `${String(hour).padStart(2, '0')}:${match[2]}`;
}

// 把 wiki 数据里的 "12:00 PM – 4:00 PM" 转成 24 小时制
function translateTime(raw?: string): string {
  if (!raw) {
    return '';
  }
  const parts = raw.split(/\s*[–—-]\s*/);
  if (parts.length !== 2) {
    return raw;
  }
  const start = parseClock(parts[0]);
  const end = parseClock(parts[1]);
  if (!start || !end) {
    return raw;
  }
  return `${start} – ${end}`;
}

function translateWeather(raw?: string): string {
  if (!raw) {
    return '';
  }
  const lower = raw.toLowerCase();
  if (WEATHER_ZH[lower]) {
    return WEATHER_ZH[lower];
  }
  return raw
    .split(/[,/]/)
    .map((part) => WEATHER_ZH[part.trim().toLowerCase()] ?? part.trim())
    .join('、');
}

function translateLocation(raw?: string | string[]): string {
  const text = Array.isArray(raw) ? raw.join('；') : raw;
  if (!text) {
    return '';
  }
  let result = text;
  for (const [en, zh] of LOCATION_TERMS) {
    if (result.includes(en)) {
      result = result.split(en).join(zh);
    }
  }
  return result;
}

function translateIngredient(
  ingredient: { id: string; name: string },
  names: Record<string, string>,
): string {
  const id = String(ingredient.id);
  if (id === '-5') {
    return '任意蛋';
  }
  if (id === '-6') {
    return '任意牛奶';
  }
  if (id === '-4') {
    return '任意鱼';
  }
  const translated = translateItemName({ name: ingredient.name, type: 'Object', itemId: id }, names);
  return translated || ingredient.name;
}

function translateCraftSource(source: string | undefined, npcNames: Record<string, string>): string {
  if (!source) {
    return '';
  }
  if (source === 'Starter') {
    return '初始解锁';
  }
  if (source === 'Special') {
    return '特殊来源';
  }
  const levelMatch = /^(.+?) Level (\d+)$/.exec(source);
  if (levelMatch) {
    const skill = SKILL_ZH[levelMatch[1]] ?? levelMatch[1];
    return `${skill} ${levelMatch[2]} 级`;
  }
  const heartsMatch = /^(.+?) \((\d+) hearts\)$/.exec(source);
  if (heartsMatch) {
    const npc = npcNames[heartsMatch[1]] ?? heartsMatch[1];
    return `${npc} ${heartsMatch[2]} 心好感`;
  }
  return source;
}

function cleanMailBody(raw: string, farmerName: string): string {
  const body = raw.split('[#]')[0];
  return body
    .replace(/%[^%]*%+/g, '')
    .replace(/\^/g, '\n')
    .replace(/@/g, farmerName || '农夫')
    .trim();
}

function mailGiftLines(raw: string, names: Record<string, string>): TooltipStatLine[] {
  const lines: TooltipStatLine[] = [];
  const giftPattern = /%item id \(([A-Z]+)\)([^\s%]+)\s+(\d+)\s*%%/g;
  let match: RegExpExecArray | null;
  while ((match = giftPattern.exec(raw)) !== null) {
    const id = match[2];
    const count = Number(match[3]);
    const name = translateItemName({ name: id, type: 'Object', itemId: id }, names);
    lines.push({ text: `附赠：${name || id} ×${count}` });
  }
  const money = /%item money (\d+)/.exec(raw);
  if (money) {
    lines.push({ text: `附赠：${money[1]} 金` });
  }
  if (/%item cookingRecipe/.test(raw)) {
    lines.push({ text: '附赠：一份烹饪食谱' });
  }
  return lines;
}

function objectInfo(
  objects: Map<string, ObjectDataEntry>,
  id: string,
): { entry: ObjectDataEntry | null; categoryName: string; categoryColor: string | null; price: number } {
  const entry = objects.get(id.toLowerCase()) ?? null;
  const info = entry ? getCategoryInfo(entry.Category ?? 0) : null;
  return {
    entry,
    categoryName: info?.name ?? '',
    categoryColor: info?.color ?? null,
    price: entry?.Price ?? 0,
  };
}

// 按原版与 wiki 资料生成收集页条目的悬停详情
export async function buildCollectionTooltip(
  key: CollectionKey,
  item: CollectionItem,
  farmerName: string,
): Promise<TooltipItem> {
  const { names, objects, npcNames, achievementsZh, mailData } = await loadExtras();

  const base: TooltipItem = {
    name: item.name,
    nameEn: item.nameEn,
    description: '',
    stack: 0,
    quality: 0,
    meta: `${item.obtained ? '已获得' : '未获得'} · ${item.nameEn}`,
  };
  const stats: TooltipStatLine[] = [];

  const objectDescription = (nameEn: string, id: string, type = 'Object'): string =>
    translateItemDescription({ name: nameEn, type, itemId: id }, names);

  if (key === 'fish') {
    const entry = fishList.find((fish) => String(fish.id) === item.id || fish.name === item.nameEn);
    base.categoryName = '鱼';
    base.categoryColor = 'rgb(0, 0, 139)';
    base.description = objectDescription(item.nameEn, item.id) || entry?.description || '';
    if (entry) {
      const seasons = translateSeasons(entry.seasons);
      if (seasons) {
        stats.push({ text: `季节：${seasons}` });
      }
      const time = translateTime(entry.time);
      if (time) {
        stats.push({ text: `时间：${time}` });
      }
      const weather = translateWeather(entry.weather);
      if (weather) {
        stats.push({ text: `天气：${weather}` });
      }
      const location = translateLocation(entry.location);
      if (location) {
        stats.push({ text: `地点：${location}` });
      }
      if (typeof entry.difficulty === 'number') {
        stats.push({ text: `钓鱼难度：${entry.difficulty}` });
      }
      if (typeof entry.sellPrice === 'number') {
        stats.push({ text: `基础售价：${entry.sellPrice} 金` });
      }
    }
  } else if (key === 'minerals' || key === 'artifacts') {
    const list = key === 'minerals' ? mineralList : artifactList;
    const entry = list.find((mineral) => String(mineral.id) === item.id || mineral.name === item.nameEn);
    base.categoryName = key === 'minerals' ? '矿物' : '古物';
    base.categoryColor = key === 'minerals' ? 'rgb(110, 0, 90)' : null;
    base.description = objectDescription(item.nameEn, item.id) || entry?.description || '';
    if (entry) {
      if (typeof entry.sellPrice === 'number') {
        stats.push({ text: `基础售价：${entry.sellPrice} 金` });
      }
      const location = translateLocation(entry.locations);
      if (location) {
        stats.push({ text: `获取地点：${location}` });
      }
      if (entry.donationNotes) {
        stats.push({ text: `捐赠备注：${entry.donationNotes}` });
      }
    }
  } else if (key === 'shipped') {
    const info = objectInfo(objects, item.id);
    base.categoryName = info.categoryName;
    base.categoryColor = info.categoryColor;
    base.description = objectDescription(item.nameEn, item.id) || item.nameEn;
    if (info.price > 0) {
      stats.push({ text: `基础售价：${info.price} 金` });
    }
  } else if (key === 'cookingRecipes') {
    const entry = cookingList.find((dish) => dish.name === item.nameEn);
    base.categoryName = '料理';
    base.categoryColor = 'rgb(220, 60, 0)';
    base.description = objectDescription(item.nameEn, entry?.id ?? '') || entry?.description || '';
    if (entry) {
      if (entry.ingredients?.length) {
        const parts = entry.ingredients.map(
          (ingredient) => `${translateIngredient(ingredient, names)} ×${ingredient.quantity}`,
        );
        stats.push({ text: `所需食材：${parts.join('、')}` });
      }
      if (entry.energyHealth) {
        const energy = entry.energyHealth.energy ?? 0;
        const health = entry.energyHealth.health ?? 0;
        if (energy > 0) {
          stats.push({ icon: cursorIcon(0, 428), text: `+${energy} 能量` });
        }
        if (health > 0) {
          stats.push({ icon: cursorIcon(0, 438), text: `+${health} 生命值` });
        }
      }
      if (typeof entry.sellPrice === 'number' && entry.sellPrice > 0) {
        stats.push({ text: `基础售价：${entry.sellPrice} 金` });
      }
    }
  } else if (key === 'craftingRecipes') {
    const entry = craftingList.find((recipe) => recipe.name === item.nameEn);
    base.categoryName = '制作配方';
    base.description = objectDescription(entry?.output?.name ?? item.nameEn, entry?.output?.id ?? '') || entry?.description || '';
    if (entry) {
      if (entry.ingredients?.length) {
        const parts = entry.ingredients.map(
          (ingredient) => `${translateIngredient(ingredient, names)} ×${ingredient.quantity}`,
        );
        stats.push({ text: `所需材料：${parts.join('、')}` });
      }
      if (entry.output) {
        stats.push({ text: `产物：${translateIngredient(entry.output, names)} ×${entry.output.quantity}` });
      }
      const source = translateCraftSource(entry.source, npcNames);
      if (source) {
        stats.push({ text: `解锁条件：${source}` });
      }
    }
  } else if (key === 'achievements') {
    const raw = achievementsZh[item.id];
    const zhDescription = raw ? raw.split('^')[1] ?? '' : '';
    const entry = achievementList.find((achievement) => String(achievement.id) === item.id);
    base.categoryName = '成就';
    base.description = zhDescription || entry?.description || '';
    if (entry?.reward) {
      stats.push({ text: `奖励：${entry.reward}` });
    }
    base.meta = `${item.obtained ? '已解锁' : '未解锁'} · ${item.nameEn}`;
  } else if (key === 'secretNotes') {
    const entry = secretNoteList.find((note) => String(note.id) === item.id);
    const isJournal = Number(item.id) >= 1000;
    base.categoryName = isJournal ? '日记残页' : '秘密笔记';
    base.description = entry?.description || '';
    base.meta = `${item.obtained ? '已发现' : '未发现'} · ${item.nameEn}`;
  } else if (key === 'events') {
    const eventId = item.nameEn;
    if (eventId.startsWith('festival_')) {
      const festival = FESTIVALS[eventId.replace('festival_', '')];
      base.categoryName = '节日';
      if (festival) {
        base.name = festival.name;
        base.description = festival.description;
        stats.push({ text: `日期：${festival.date}` });
      } else {
        base.description = '节日活动。';
      }
      base.meta = `已触发 · ${eventId}`;
    } else if (eventId === 'prizeTicketIntro') {
      base.categoryName = '剧情事件';
      base.description = '镇长刘易斯介绍兑奖券用途的引导事件。';
      base.meta = `已触发 · ${eventId}`;
    } else if (eventId === 'MovieTheaterScreening') {
      base.categoryName = '剧情事件';
      base.description = '在电影院观看电影的事件。';
      base.meta = `已触发 · ${eventId}`;
    } else {
      const entry = eventList.find((event) => String(event.id) === eventId);
      base.categoryName = '村民事件';
      if (entry) {
        const npc = npcNames[entry.villager] ?? entry.villager;
        base.description = entry.description || '';
        stats.push({ text: `相关角色：${npc}` });
        stats.push({ text: `好感度要求：${entry.hearts} 心` });
      } else {
        base.description = `剧情事件（事件 ID：${eventId}）`;
      }
      base.meta = `已触发 · ${eventId}`;
    }
  } else if (key === 'mail') {
    const raw = mailData[item.nameEn] ?? '';
    base.categoryName = '信件';
    base.description = cleanMailBody(raw, farmerName);
    stats.push(...mailGiftLines(raw, names));
    base.meta = `已收到 · ${item.nameEn}`;
  } else if (key === 'professions') {
    const entry = professionList.find((profession) => String(profession.id) === item.id);
    if (entry) {
      const skill = entry.skill ? SKILL_ZH[entry.skill] ?? entry.skill : '';
      base.categoryName = skill ? `${skill} · ${entry.level ?? 5} 级` : '职业';
      base.description = PROFESSION_DESCRIPTIONS[item.id] ?? entry.description ?? '';
    } else {
      base.categoryName = '职业';
    }
  } else if (key === 'backpack') {
    base.categoryName = '背包';
    base.description = item.obtained ? `当前可容纳 ${item.id} 格物品。` : `拥有 ${item.id} 格容量的背包。`;
  }

  if (stats.length > 0) {
    base.stats = stats;
  }
  return base;
}
