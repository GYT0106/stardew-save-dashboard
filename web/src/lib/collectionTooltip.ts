import fishRaw from 'stardew-valley-data/data/fish.json';
import mineralsRaw from 'stardew-valley-data/data/minerals.json';
import artifactsRaw from 'stardew-valley-data/data/artifacts.json';
import achievementsRaw from 'stardew-valley-data/data/achievements.json';
import cookingRaw from 'stardew-valley-data/data/cooking.json';
import craftingRaw from 'stardew-valley-data/data/crafting.json';
import eventsRaw from 'stardew-valley-data/data/events.json';
import secretNotesRaw from 'stardew-valley-data/data/secret-notes.json';
import professionsRaw from 'stardew-valley-data/data/professions.json';
import cropsRaw from 'stardew-valley-data/data/crops.json';
import forageablesRaw from 'stardew-valley-data/data/forageables.json';
import artisanGoodsRaw from 'stardew-valley-data/data/artisan-goods.json';
import treesRaw from 'stardew-valley-data/data/trees.json';
import animalsRaw from 'stardew-valley-data/data/animals.json';
import monsterLootRaw from 'stardew-valley-data/data/monster-loot.json';
import eventZhRaw from './eventZh.json';
import type { TooltipItem } from '../components/ItemTooltip';
import type { CollectionItem, CollectionKey } from './collections';
import { isEnglish, langFile, t } from './i18n';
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

interface EnergyHealth {
  energy?: number;
  health?: number;
}

interface CropEntry {
  id: string;
  name: string;
  seasons?: string[];
  growDays?: number;
  regrowDays?: number | null;
  seedId?: string;
  seedName?: string;
  seedBuyPrices?: Array<{ place: string; price: number }>;
  seedSellPrice?: number;
  cropSellPrice?: number;
  harvestQuantity?: { min: number; max: number };
  trellis?: boolean;
  giant?: boolean;
  energyHealth?: EnergyHealth;
  farmingXP?: number;
  artisanUses?: Record<string, boolean>;
}

interface ForageEntry {
  id: string;
  name: string;
  seasons?: string[];
  locations?: string;
  sellPrice?: number;
  energyHealth?: EnergyHealth;
  artisanUses?: Record<string, boolean>;
}

interface ArtisanEntry {
  id: string;
  name: string;
  equipment?: string;
  ingredients?: Array<{ id?: string | null; name: string; quantity?: number | null }>;
  processingMinutes?: number;
  processingDays?: number;
  sellPrice?: number | null;
  sellPriceFormula?: string | null;
  qualityLevels?: boolean;
  cask?: { silverDays: number; goldDays: number; iridiumDays: number } | null;
  energyHealth?: EnergyHealth | null;
  energyHealthFormula?: string | null;
  buffs?: Array<{ stat: string; value: number }>;
  buffDuration?: number | null;
}

interface TreeProduce {
  id: string;
  name: string;
  sellPrice?: number;
  energyHealth?: EnergyHealth;
  artisanUses?: Record<string, boolean>;
}

interface TreeEntry {
  type: string;
  id: string;
  name: string;
  saplingName?: string;
  saplingBuyPrices?: Array<{ place: string; price: number }>;
  saplingSellPrice?: number;
  seasons?: string[];
  daysToMature?: number;
  produce?: TreeProduce;
}

interface AnimalProduce {
  id: string;
  name: string;
  sellPrice?: number;
}

interface AnimalEntry {
  type: string;
  id: string;
  name: string;
  produce?: AnimalProduce | AnimalProduce[] | null;
  deluxeProduce?: AnimalProduce | null;
}

interface LootEntry {
  id: string;
  name: string;
  sellPrice?: number;
  droppedBy?: string[];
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
const cropList = cropsRaw as CropEntry[];
const forageList = forageablesRaw as ForageEntry[];
const artisanList = artisanGoodsRaw as ArtisanEntry[];
const treeList = treesRaw as TreeEntry[];
const animalList = animalsRaw as AnimalEntry[];
const lootList = monsterLootRaw as LootEntry[];
const eventZh = eventZhRaw as Record<string, string>;

const SEASON_LABELS: Record<string, { zh: string; en: string }> = {
  spring: { zh: '春季', en: 'Spring' },
  summer: { zh: '夏季', en: 'Summer' },
  fall: { zh: '秋季', en: 'Fall' },
  winter: { zh: '冬季', en: 'Winter' },
  'ginger island': { zh: '姜岛', en: 'Ginger Island' },
};

const WEATHER_LABELS: Record<string, { zh: string; en: string }> = {
  sunny: { zh: '晴天', en: 'Sunny' },
  rain: { zh: '雨天', en: 'Rain' },
  both: { zh: '任意天气', en: 'Any weather' },
  any: { zh: '任意天气', en: 'Any weather' },
  wind: { zh: '大风', en: 'Windy' },
  storm: { zh: '雷雨', en: 'Storm' },
  snow: { zh: '雪天', en: 'Snow' },
  'green rain': { zh: '苔雨', en: 'Green Rain' },
};

const SKILL_LABELS: Record<string, { zh: string; en: string }> = {
  Farming: { zh: '耕种', en: 'Farming' },
  Fishing: { zh: '钓鱼', en: 'Fishing' },
  Mining: { zh: '采矿', en: 'Mining' },
  Foraging: { zh: '采集', en: 'Foraging' },
  Combat: { zh: '战斗', en: 'Combat' },
};

// 矿物 / 古物 / 鱼类在 wiki 数据中的英文地点词 -> 中文
const LOCATION_TERMS_ZH: Array<[string, string]> = [
  ['Hill-top / Four Corners farm', '山顶农场 / 四角农场'],
  ['Crates and barrels in Mines/Skull Cavern/Volcano Dungeon', '矿井/骷髅洞穴/火山地牢中的板条箱和木桶'],
  ['Coal Nodes (Quarry, Quarry Mine, Volcano Dungeon)', '煤矿节点（采石场、采石场矿井、火山地牢）'],
  ['Dust Sprites (50% drop, Floors 41-79)', '灰尘精灵（50% 掉落，41-79 层）'],
  ['Magma Sprite, Magma Sparker, Magma Duggy, False Magma Cap drops', '岩浆精灵、岩浆火花怪、岩浆掘地虫、假岩浆菇掉落'],
  ['Ghost, Frost Bat, Dust Sprite, Blue Slime drop (0.5%)', '幽灵、冰霜蝙蝠、灰尘精灵、蓝色史莱姆掉落（0.5%）'],
  ['Shadow Brute, Shadow Shaman, Spider drop (0.3%)', '暗影狂徒、暗影萨满、蜘蛛掉落（0.3%）'],
  ['Bug, Cave Fly, Grub drop (0.5%)', '臭虫、洞穴苍蝇、蛆掉落（0.5%）'],
  ['Tilling in Mines/Skull Cavern (any floor)', '在矿井/骷髅洞穴耕地（任意层）'],
  ['Tilling in Mines/Skull Cavern', '在矿井/骷髅洞穴耕地'],
  ['Breaking rocks in The Mines', '在矿井砸石头'],
  ['Prehistoric floors in Skull Cavern', '骷髅洞穴的史前层'],
  ['Skull Cavern (Desert Festival only)', '骷髅洞穴（仅限沙漠节）'],
  ['Skull Cavern (crates and barrels)', '骷髅洞穴（板条箱和木桶）'],
  ['Skull Cavern treasure rooms', '骷髅洞穴宝箱房'],
  ['Stingray Fish Pond (population 7+)', '刺鳐鱼塘（数量 7 条以上）'],
  ['Volcano Dungeon (Cinder Shard Nodes)', '火山地牢（煤渣碎片节点）'],
  ['Charcoal Kiln (10 Wood → 1 Coal)', '木炭窑（10 木材 → 1 煤炭）'],
  ['Recycling Machine (Trash or Driftwood)', '回收机（垃圾或浮木）'],
  ['Desert Trader (3 Omni Geodes)', '沙漠商人（3 个万象晶球）'],
  ['Mystic Stone (Mines Floor 100+)', '神秘石（矿井 100 层以上）'],
  ['Ginger Island (dropped by enemies)', '姜岛（敌人掉落）'],
  ['Ginger Island (Pirate Cove)', '姜岛（海盗湾）'],
  ['Ginger Island (freshwater)', '姜岛（淡水）'],
  ['Ginger Island (foraged)', '姜岛（采集）'],
  ['Ginger Island West (beach)', '姜岛西部（海滩）'],
  ['Ginger Island Dig Site', '姜岛挖掘场'],
  ['Bone Nodes on Ginger Island', '姜岛上的骨头节点'],
  ['Ocean (crab pot)', '海洋（蟹笼）'],
  ['Freshwater (crab pot)', '淡水（蟹笼）'],
  ['Forest (Arrowhead Island)', '森林（箭头岛）'],
  ['Forest (waterfalls)', '森林（瀑布）'],
  ['Night Market submarine', '夜市潜艇'],
  ['Saltwater locations', '所有海水水域'],
  ['Freshwater locations', '所有淡水水域'],
  ['Various dig spots (very rare)', '各种挖掘点（非常稀有）'],
  ['Various outdoor areas', '各种户外区域'],
  ['Several monsters (0.5% each)', '多种怪物（各 0.5%）'],
  ['Skeleton and Lava Lurk drops', '骷髅和熔岩潜伏怪掉落'],
  ['Fishing Treasure Chests', '钓鱼宝箱'],
  ['Fishing Treasure Chest', '钓鱼宝箱'],
  ['Dangerous Skull Cavern', '危险骷髅洞穴'],
  ['Dangerous Mines', '危险矿井'],
  ['Artifact Spots', '古物挖掘点'],
  ['Special Rewards', '特殊奖励'],
  ['Various Events', '各种事件'],
  ['Monster Drops', '怪物掉落'],
  ['Monster drops', '怪物掉落'],
  ['Skeleton Drops', '骷髅掉落'],
  ['Skeleton drop', '骷髅掉落'],
  ['Pepper Rex drop', '霸王喷火龙掉落'],
  ['Haunted Skull drop', '闹鬼骷髅掉落'],
  ['Duggy drop', '掘地虫掉落'],
  ['Most monsters', '大多数怪物'],
  ['Most Bats', '大多数蝙蝠'],
  ['Several monsters', '多种怪物'],
  ['Duggy', '掘地虫'],
  ['Stone Golem', '石头傀儡'],
  ['Dwarvish Sentry', '矮人哨兵'],
  ['Green Slimes', '绿色史莱姆'],
  ['Blue Slimes', '蓝色史莱姆'],
  ['Black Slime', '黑色史莱姆'],
  ['Slime Ball', '史莱姆球'],
  ['Shadow creatures', '暗影生物'],
  ['Carbon Ghost', '碳魂'],
  ['Emerald Node', '绿宝石节点'],
  ['Aquamarine Node', '海蓝宝石节点'],
  ['Amethyst Node', '紫水晶节点'],
  ['Diamond Node', '钻石节点'],
  ['Topaz Node', '黄水晶节点'],
  ['Ruby Node', '红宝石节点'],
  ['Jade Node', '翡翠节点'],
  ['Iridium Node', '铱矿石节点'],
  ['Gem Node', '宝石节点'],
  ['Bone Nodes', '骨头节点'],
  ['Coal Nodes', '煤矿节点'],
  ['Mystic Stone', '神秘石'],
  ['Artifact Trove', '古物宝藏'],
  ['Frozen Geode', '冰封晶球'],
  ['Magma Geode', '岩浆晶球'],
  ['Omni Geode', '万象晶球'],
  ['Geodes (all types)', '各种晶球'],
  ['Garbage Can', '垃圾桶'],
  ['Quarry Mine', '采石场矿井'],
  ['Skull Cavern', '骷髅洞穴'],
  ['Volcano Dungeon', '火山地牢'],
  ['Volcano Caldera', '火山口'],
  ['Secret Woods', '秘密森林'],
  ['Mutant Bug Lair', '变异虫穴'],
  ["Witch's Swamp", '女巫沼泽'],
  ['Mountain Lake', '山间湖泊'],
  ['Forest Pond', '森林池塘'],
  ['Ginger Island', '姜岛'],
  ['Blacksmith shop', '铁匠铺'],
  ['Tilling in Mines', '在矿井耕地'],
  ['Winter Tilling', '冬季耕地'],
  ['The Farm', '农场'],
  ['The Mines', '矿井'],
  ['Backwoods', '后山'],
  ['Bus Stop', '巴士站'],
  ['Railroad', '铁路'],
  ['Mountain', '山区'],
  ['Forest', '森林'],
  ['Beach', '海滩'],
  ['Desert', '沙漠'],
  ['Ocean', '海洋'],
  ['River', '河流'],
  ['Sewers', '下水道'],
  ['Oasis', '绿洲'],
  ['Krobus', '科罗布斯'],
  ['Quarry', '采石场'],
  ['Panning', '淘金'],
  ['Fishing', '钓鱼'],
  ['Tilling', '耕地'],
  ['Monsters', '怪物'],
  ['Farm', '农场'],
  ['Town', '小镇'],
  ['Mines', '矿井'],
  ['Geode', '晶球'],
];

// 保持长词优先替换，避免短词抢先匹配
const SORTED_LOCATION_TERMS_ZH = [...LOCATION_TERMS_ZH].sort((a, b) => b[0].length - a[0].length);

export function translateWikiLocationZh(raw: string): string {
  let out = raw;

  for (const [en, zh] of SORTED_LOCATION_TERMS_ZH) {
    if (out.includes(en)) {
      out = out.split(en).join(zh);
    }
  }

  out = out.replace(/\(any floor\)/gi, '（任意层）');

  // 楼层括号：Floors 1-120 / Floor 20 / Floor 100+ / Floors 20 & 60 / levels 20, 60, and 100
  out = out.replace(/\((?:Floors?|floors?|levels?)\s+([^)]+)\)/g, (_, inner: string) => {
    const cleaned = inner.trim();
    if (/^any floor$/i.test(cleaned)) {
      return '（任意层）';
    }
    if (cleaned.includes('&')) {
      const parts = cleaned
        .split('&')
        .map((part) => part.trim())
        .filter(Boolean);
      return `（${parts.map((part) => `${part} 层`).join('和')}）`;
    }
    if (cleaned.includes(',')) {
      const parts = cleaned
        .replace(/,?\s+and\s+/i, ',')
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);
      return `（${parts.join('、')} 层）`;
    }
    if (/^\d+\+$/.test(cleaned)) {
      return `（${cleaned.slice(0, -1)} 层以上）`;
    }
    if (/^\d+\s*-\s*\d+$/.test(cleaned)) {
      return `（${cleaned.replace(/\s*-\s*/, '-')} 层）`;
    }
    if (/^\d+$/.test(cleaned)) {
      return `（第 ${cleaned} 层）`;
    }
    return `（${cleaned}）`;
  });

  out = out.replace(/\(floor\s+(\d+)\s*-\s*(\d+)\)/gi, '（$1-$2 层）');
  out = out.replace(/\(floor\s+(\d+)\+\)/gi, '（$1 层以上）');
  out = out.replace(/\(Mining Level\s+(\d+)(\+)?\)/gi, (_, lv: string, plus?: string) => `（采矿 ${lv} 级${plus ? '以上' : ''}）`);
  out = out.replace(/Secret Note #(\d+)/g, '秘密笔记 #$1');

  // 其余括号（多为概率百分比）
  out = out.replace(/\(([^()]*)\)/g, '（$1）');
  out = out.replace(/\s+（/g, '（');

  return out;
}

function localizeLocation(raw: string | string[] | undefined, zh: boolean): string {
  if (!raw) {
    return '';
  }
  if (Array.isArray(raw)) {
    if (!zh) {
      return raw.join(', ');
    }
    return raw.map(translateWikiLocationZh).join('、');
  }
  return zh ? translateWikiLocationZh(raw) : raw;
}

function localizeFishLocation(raw: string | undefined, zh: boolean): string {
  if (!raw) {
    return '';
  }
  if (!zh) {
    return raw;
  }
  const parts = raw
    .split(/,\s*(?![^()]*\))/)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.map(translateWikiLocationZh).join('、');
}

const FESTIVALS: Record<string, { zh: { name: string; date: string; description: string }; en: { name: string; date: string; description: string } }> = {
  spring13: {
    zh: { name: '复活节', date: '春季 13 日', description: '在煤矿森林的河边寻找彩蛋，与村民一起庆祝春天的到来。' },
    en: {
      name: 'Egg Festival',
      date: 'Spring 13',
      description: 'Hunt for eggs by the river in Cindersap Forest and celebrate the arrival of spring with the villagers.',
    },
  },
  spring24: {
    zh: { name: '花舞节', date: '春季 24 日', description: '在煤矿森林与村民共舞，单身村民可以邀请舞伴。' },
    en: {
      name: 'Flower Dance',
      date: 'Spring 24',
      description: 'Dance with the villagers in Cindersap Forest. Single villagers can be invited as dance partners.',
    },
  },
  summer11: {
    zh: { name: '夏威夷宴会', date: '夏季 11 日', description: '在海滩举办百乐餐，每位村民带来一道菜放进大锅。' },
    en: {
      name: 'Luau',
      date: 'Summer 11',
      description: 'A potluck on the beach where each villager brings a dish to add to the soup.',
    },
  },
  summer28: {
    zh: { name: '月光水母之舞', date: '夏季 28 日', description: '夜晚在海滩观看月光水母迁徙的浪漫节日。' },
    en: {
      name: 'Dance of the Moonlight Jellies',
      date: 'Summer 28',
      description: 'A romantic festival on the beach at night to watch the moonlight jellies migrate.',
    },
  },
  fall16: {
    zh: { name: '星露谷展览会', date: '秋季 16 日', description: '在鹈鹕镇广场展示农副产品，参加小游戏并赢取星之果实。' },
    en: {
      name: 'Stardew Valley Fair',
      date: 'Fall 16',
      description: 'Show off farm goods in Pelican Town square, play mini-games and win a Stardrop.',
    },
  },
  fall27: {
    zh: { name: '万灵节', date: '秋季 27 日', description: '夜晚在鹈鹕镇广场参加万圣节活动，挑战迷宫赢取黄金南瓜。' },
    en: {
      name: "Spirit's Eve",
      date: 'Fall 27',
      description: 'A Halloween event in Pelican Town square at night; brave the maze to win a Golden Pumpkin.',
    },
  },
  winter8: {
    zh: { name: '冰雪节', date: '冬季 8 日', description: '在煤矿森林参加冰钓比赛，并欣赏村民制作的冰雕。' },
    en: {
      name: 'Festival of Ice',
      date: 'Winter 8',
      description: 'An ice fishing contest in Cindersap Forest, with ice sculptures made by villagers.',
    },
  },
  winter25: {
    zh: { name: '冬日星盛宴', date: '冬季 25 日', description: '在鹈鹕镇广场与村民交换礼物，共享节日大餐。' },
    en: {
      name: 'Feast of the Winter Star',
      date: 'Winter 25',
      description: 'Exchange gifts with villagers in Pelican Town square and share a holiday feast.',
    },
  },
  spring15: {
    zh: { name: '沙漠节', date: '春季 15 日', description: '在卡利科沙漠举办的三天节日，有商店、比赛和演出。' },
    en: {
      name: 'Desert Festival',
      date: 'Spring 15',
      description: 'A three-day festival in Calico Desert with shops, competitions and performances.',
    },
  },
  spring16: {
    zh: { name: '沙漠节', date: '春季 16 日', description: '在卡利科沙漠举办的三天节日，有商店、比赛和演出。' },
    en: {
      name: 'Desert Festival',
      date: 'Spring 16',
      description: 'A three-day festival in Calico Desert with shops, competitions and performances.',
    },
  },
  spring17: {
    zh: { name: '沙漠节', date: '春季 17 日', description: '在卡利科沙漠举办的三天节日，有商店、比赛和演出。' },
    en: {
      name: 'Desert Festival',
      date: 'Spring 17',
      description: 'A three-day festival in Calico Desert with shops, competitions and performances.',
    },
  },
  summer20: {
    zh: { name: '鳟鱼大赛', date: '夏季 20 日', description: '在煤矿森林举办的钓鱼比赛，钓到带标签的虹鳟鱼可兑换奖励。' },
    en: {
      name: 'Trout Derby',
      date: 'Summer 20',
      description: 'A fishing derby in Cindersap Forest; catch tagged rainbow trout to redeem prizes.',
    },
  },
  summer21: {
    zh: { name: '鳟鱼大赛', date: '夏季 21 日', description: '在煤矿森林举办的钓鱼比赛，钓到带标签的虹鳟鱼可兑换奖励。' },
    en: {
      name: 'Trout Derby',
      date: 'Summer 21',
      description: 'A fishing derby in Cindersap Forest; catch tagged rainbow trout to redeem prizes.',
    },
  },
  winter12: {
    zh: { name: '鱿鱼节', date: '冬季 12 日', description: '在海滩举办的鱿鱼垂钓节日，可兑换奖励。' },
    en: {
      name: 'SquidFest',
      date: 'Winter 12',
      description: 'A squid fishing festival on the beach with prizes to redeem.',
    },
  },
  winter13: {
    zh: { name: '鱿鱼节', date: '冬季 13 日', description: '在海滩举办的鱿鱼垂钓节日，可兑换奖励。' },
    en: {
      name: 'SquidFest',
      date: 'Winter 13',
      description: 'A squid fishing festival on the beach with prizes to redeem.',
    },
  },
};

const PROFESSION_DESCRIPTIONS_ZH: Record<string, string> = {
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

// 成就奖励物品（帽子等）的官方中文名
const ACHIEVEMENT_REWARD_ZH: Record<string, string> = {
  "Good Ol' Cap": '老伙计帽',
  'Lucky Bow': '幸运蝴蝶结',
  'Cool Cap': '凉帽',
  'Bowler Hat': '圆顶礼帽',
  Sombrero: '墨西哥帽',
  'Cowboy Hat': '牛仔帽',
  'Butterfly Bow': '蝴蝶结',
  'Mouse Ears': '老鼠耳朵',
  'Cat Ears': '猫耳',
  Tiara: '三重冕',
  'Santa Hat': '圣诞帽',
  Earmuffs: '护耳',
  'Delicate Bow': '精美蝴蝶结',
  'Plum Chapeau': '紫红小帽',
  "Archer's Cap, Chef Hat": '射手帽、厨师帽',
  Tropiclip: '热带风小发卡',
  "Hunter's Cap": '猎人帽',
  Daisy: '雏菊发卡',
  'Trucker Hat': '司机帽',
  "Gnome's Cap": '土地神帽',
  "Sou'wester": '防雨帽',
  'Official Cap': '大檐帽',
  'Eye Patch': '眼罩',
  'Watermelon Band': '西瓜发卡',
  'Blue Bonnet': '蓝色软帽',
  'Polka Bow': '波尔卡蝴蝶结',
  'Chicken Mask': '小鸡面具',
  'Cowpoke Hat': '专业牛仔帽',
  'Cowgal Hat': '牛仔女郎帽',
  'Goblin Mask': '哥布林面具',
  'Prairie King Arcade System': '草原之王街机系统',
  'Skull Key': '骷髅钥匙',
  'Stardew Hero Trophy': '星露谷英雄奖杯',
  'Soda Machine': '汽水机',
  'Paper Hat': '纸帽子',
  'Pageboy Cap': '报童帽',
  'Jester Hat': '小丑帽',
  'Blue Ribbon': '蓝丝带',
  "Governor's Hat": '州长帽',
  'White Bow': '白色蝴蝶结',
  'Space Helmet': '太空头盔',
  'Infinity Crown': '无限之冠',
  'Junimo Hat': '祝尼魔帽子',
};

// 矿物 / 古物在 wiki 数据中的捐赠备注
const DONATION_NOTES_ZH: Record<string, string> = {
  'One of four scrolls; donating all four unlocks Dwarvish Translation Guide':
    '四卷卷轴之一；全部捐赠可解锁矮人语翻译指南',
  'Can be hatched in an Incubator to obtain a Dinosaur': '可在孵化器中孵化出一只恐龙',
  'Donating grants Ancient Seed crafting recipe and 1 Ancient Seeds pack':
    '捐赠可获得上古种子制作配方和 1 包上古种子',
  'Donating grants a Flute Block': '捐赠可获得长笛块',
  'Donating grants a Drum Block': '捐赠可获得鼓块',
  'Part of the Sloth Skeleton display in the museum': '博物馆树懒骨架展品的一部分',
};

const PLACE_LABELS: Record<string, { zh: string; en: string }> = {
  "Pierre's": { zh: '皮埃尔的杂货店', en: "Pierre's General Store" },
  JojaMart: { zh: 'Joja 超市', en: 'JojaMart' },
  Oasis: { zh: '绿洲', en: 'Oasis' },
  'Egg Festival': { zh: '复活节', en: 'Egg Festival' },
  'Traveling Cart': { zh: '旅行货车', en: 'Traveling Cart' },
};

const EQUIPMENT_LABELS: Record<string, { zh: string; en: string }> = {
  'Bee House': { zh: '蜂房', en: 'Bee House' },
  Keg: { zh: '小桶', en: 'Keg' },
  'Preserves Jar': { zh: '罐头瓶', en: 'Preserves Jar' },
  'Cheese Press': { zh: '压酪机', en: 'Cheese Press' },
  Loom: { zh: '织布机', en: 'Loom' },
  'Oil Maker': { zh: '榨油机', en: 'Oil Maker' },
  'Mayonnaise Machine': { zh: '蛋黄酱机', en: 'Mayonnaise Machine' },
  Dehydrator: { zh: '脱水机', en: 'Dehydrator' },
  'Fish Smoker': { zh: '熏鱼机', en: 'Fish Smoker' },
  Tapper: { zh: '树液采集器', en: 'Tapper' },
};

const ANIMAL_LABELS: Record<string, { zh: string; en: string }> = {
  'White Chicken': { zh: '白色母鸡', en: 'White Chicken' },
  'Brown Chicken': { zh: '棕色母鸡', en: 'Brown Chicken' },
  'Blue Chicken': { zh: '蓝色母鸡', en: 'Blue Chicken' },
  'Void Chicken': { zh: '虚空母鸡', en: 'Void Chicken' },
  'Golden Chicken': { zh: '金色母鸡', en: 'Golden Chicken' },
  Duck: { zh: '鸭子', en: 'Duck' },
  Rabbit: { zh: '兔子', en: 'Rabbit' },
  Dinosaur: { zh: '恐龙', en: 'Dinosaur' },
  'White Cow': { zh: '白色奶牛', en: 'White Cow' },
  'Brown Cow': { zh: '棕色奶牛', en: 'Brown Cow' },
  Goat: { zh: '山羊', en: 'Goat' },
  Sheep: { zh: '绵羊', en: 'Sheep' },
  Pig: { zh: '猪', en: 'Pig' },
  Ostrich: { zh: '鸵鸟', en: 'Ostrich' },
};

const MONSTER_LABELS: Record<string, { zh: string; en: string }> = {
  Bug: { zh: '臭虫', en: 'Bug' },
  Grub: { zh: '蛆', en: 'Grub' },
  Fly: { zh: '苍蝇', en: 'Fly' },
  'Green Slime': { zh: '绿色史莱姆', en: 'Green Slime' },
  'Big Slime': { zh: '巨型史莱姆', en: 'Big Slime' },
  'Tiger Slime': { zh: '老虎史莱姆', en: 'Tiger Slime' },
  Bat: { zh: '蝙蝠', en: 'Bat' },
  'Frost Bat': { zh: '冰霜蝙蝠', en: 'Frost Bat' },
  'Lava Bat': { zh: '熔岩蝙蝠', en: 'Lava Bat' },
  Ghost: { zh: '幽灵', en: 'Ghost' },
  'Squid Kid': { zh: '鱿鱼娃', en: 'Squid Kid' },
  'Metal Head': { zh: '金属大头', en: 'Metal Head' },
  'Hot Head': { zh: '熔岩大头', en: 'Hot Head' },
  Mummy: { zh: '木乃伊', en: 'Mummy' },
  'Iridium Bat': { zh: '铱蝠', en: 'Iridium Bat' },
  'Blue Squid': { zh: '蓝鱿鱼', en: 'Blue Squid' },
  'Haunted Skull': { zh: '闹鬼骷髅', en: 'Haunted Skull' },
  'Shadow Brute': { zh: '暗影狂徒', en: 'Shadow Brute' },
  'Shadow Shaman': { zh: '暗影萨满', en: 'Shadow Shaman' },
  Serpent: { zh: '蛇', en: 'Serpent' },
  'Royal Serpent': { zh: '皇家蛇', en: 'Royal Serpent' },
  Spider: { zh: '蜘蛛', en: 'Spider' },
  'Shadow Sniper': { zh: '暗影狙击手', en: 'Shadow Sniper' },
  'Lava Lurk': { zh: '熔岩潜伏怪', en: 'Lava Lurk' },
};

const ARTISAN_USE_LABELS: Array<[string, string, string]> = [
  ['wine', '酿酒', 'Wine'],
  ['juice', '榨汁', 'Juice'],
  ['pickles', '腌菜', 'Pickles'],
  ['jelly', '果酱', 'Jelly'],
  ['honey', '蜂蜜', 'Honey'],
  ['driedFruit', '果干', 'Dried Fruit'],
  ['driedMushrooms', '蘑菇干', 'Dried Mushrooms'],
];

const BUFF_STAT_LABELS: Record<string, { zh: string; en: string }> = {
  Farming: { zh: '耕种', en: 'Farming' },
  Fishing: { zh: '钓鱼', en: 'Fishing' },
  Mining: { zh: '采矿', en: 'Mining' },
  Foraging: { zh: '采集', en: 'Foraging' },
  Combat: { zh: '战斗', en: 'Combat' },
  Luck: { zh: '运气', en: 'Luck' },
  Speed: { zh: '速度', en: 'Speed' },
  Defense: { zh: '防御', en: 'Defense' },
  Attack: { zh: '攻击', en: 'Attack' },
  'Max Energy': { zh: '最大能量', en: 'Max Energy' },
  Magnetism: { zh: '磁性', en: 'Magnetism' },
};

const SPECIAL_INGREDIENTS: Record<string, { zh: string; en: string }> = {
  'Any Fruit': { zh: '任意水果', en: 'Any Fruit' },
  'Any Vegetable': { zh: '任意蔬菜', en: 'Any Vegetable' },
  'Any Edible Mushroom': { zh: '任意食用蘑菇', en: 'Any Edible Mushroom' },
  'Any Fish': { zh: '任意鱼', en: 'Any Fish' },
  'Flower (nearby)': { zh: '附近的花', en: 'Flower (nearby)' },
  'Maple Tree': { zh: '枫树', en: 'Maple Tree' },
  'Oak Tree': { zh: '橡树', en: 'Oak Tree' },
  'Pine Tree': { zh: '松树', en: 'Pine Tree' },
  'Mystic Tree': { zh: '神秘树', en: 'Mystic Tree' },
  'Sturgeon Roe': { zh: '鲟鱼籽', en: 'Sturgeon Roe' },
};

const SELL_FORMULA_ZH: Record<string, string> = {
  '100g for wild honey; 2× nearby flower base price + 100 for flower honey':
    '野花蜂蜜 100 金；花蜜为附近花朵基础售价的 2 倍 + 100 金',
  '3× base fruit price': '水果基础售价的 3 倍',
  '2.25× base vegetable price': '蔬菜基础售价的 2.25 倍',
  '50 + 2× base fruit price': '水果基础售价的 2 倍 + 50 金',
  '50 + 2× base vegetable price': '蔬菜基础售价的 2 倍 + 50 金',
  '2× base roe price': '鱼籽基础售价的 2 倍',
  'Large Milk produces Gold quality (345g)': '大瓶牛奶可产出金星品质（345 金）',
  'Large Goat Milk produces Gold quality (600g)': '大瓶羊奶可产出金星品质（600 金）',
  'Large Egg produces 2× Mayonnaise; Golden Egg produces Gold quality': '大鸡蛋可产出 2 份蛋黄酱；金蛋可产出金星品质',
  '2.5× base fruit price': '水果基础售价的 2.5 倍',
  '2.5× base mushroom price': '蘑菇基础售价的 2.5 倍',
  '2× base fish sell price': '鱼基础售价的 2 倍',
};

const ENERGY_FORMULA_ZH: Record<string, string> = {
  '1.75× base fruit energy & health': '水果基础能量和生命值的 1.75 倍',
  '2× base vegetable energy & health': '蔬菜基础能量和生命值的 2 倍',
  '2× base fruit energy & health': '水果基础能量和生命值的 2 倍',
  '1.75× base vegetable energy & health': '蔬菜基础能量和生命值的 1.75 倍',
  '3× base fruit energy & health': '水果基础能量和生命值的 3 倍',
  '3× base mushroom energy & health': '蘑菇基础能量和生命值的 3 倍',
  '1.5× base fish energy & health': '鱼基础能量和生命值的 1.5 倍',
};

const FORAGE_LOCATIONS_ZH: Record<string, string> = {
  'Backwoods, Mountain, Bus Stop, Railroad': '后山、山区、巴士站、铁路',
  'Backwoods, Mountain, Bus Stop, Railroad, Forest Farm': '后山、山区、巴士站、铁路、森林农场',
  'Backwoods, Mountain, Forest Farm, Bus Stop, Railroad': '后山、山区、森林农场、巴士站、铁路',
  'Bus Stop, Railroad, Backwoods, Mountain': '巴士站、铁路、后山、山区',
  'Bushes during Salmonberry Season (Spring 15-18)': '鲑莓季（春季 15-18 日）期间的灌木',
  'Calico Desert (ground spawn), Ginger Island': '卡利科沙漠（地面生成）、姜岛',
  'Calico Desert (palm trees), Ginger Island': '卡利科沙漠（棕榈树）、姜岛',
  'Chopping Mahogany Trees or Large Stumps; Secret Woods (6 stumps daily); Ginger Island':
    '砍伐桃花心木或大木桩；秘密森林（每天 6 个木桩）；姜岛',
  'Cindersap Forest': '煤矿森林',
  'Cindersap Forest, Backwoods, Mountain, Bus Stop, Railroad, Forest Farm':
    '煤矿森林、后山、山区、巴士站、铁路、森林农场',
  'Cindersap Forest, Backwoods, Mountain, Forest Farm': '煤矿森林、后山、山区、森林农场',
  'Cindersap Forest, Bus Stop, Railroad, Forest Farm': '煤矿森林、巴士站、铁路、森林农场',
  'Cindersap Forest, Pelican Town, Railroad; Berry bushes during Fall 8-11':
    '煤矿森林、鹈鹕镇、铁路；秋季 8-11 日期间的浆果灌木',
  'Everywhere but the Farm Pond of the Standard Farm': '除标准农场的农场池塘外的所有地方',
  'Felling trees and branches with an axe; Recycling Machine (from Driftwood)':
    '用斧头砍树和树枝；回收机（用浮木制作）',
  'Fish Ponds (Sturgeon)': '鱼塘（鲟鱼）',
  'Fish Ponds; Fishing Treasure Chests (with Jewels of the Sea book)': '鱼塘；钓鱼宝箱（拥有《海之宝石》后）',
  'Foraging from trees with moss growing on them; Green Rain events': '从长满苔藓的树上采集；苔雨事件',
  'From chopping trees': '砍树获得',
  'Ginger Island West': '姜岛西部',
  'Lightning Rod during thunderstorms; Solar Panel after 7 sunny days; Iridium Bat drop (5%)':
    '雷雨天时的避雷针；连续 7 个晴天后的太阳能板；铱蝠掉落（5%）',
  "Mines, Sewers, Mutant Bug Lair, Witch's Swamp": '矿井、下水道、变异虫穴、女巫沼泽',
  'Mining rocks throughout the world': '在世界各地挖石头',
  'Pelican Town, Bus Stop, Railroad': '鹈鹕镇、巴士站、铁路',
  'Pelican Town, Cindersap Forest, Bus Stop, Railroad, Forest Farm': '鹈鹕镇、煤矿森林、巴士站、铁路、森林农场',
  'Pelican Town, Railroad, Bus Stop, Mountain, Cindersap Forest, Backwoods':
    '鹈鹕镇、铁路、巴士站、山区、煤矿森林、后山',
  'Railroad, Cindersap Forest, Mountain, Bus Stop, Backwoods, Pelican Town':
    '铁路、煤矿森林、山区、巴士站、后山、鹈鹕镇',
  'Secret Woods': '秘密森林',
  'Secret Woods, Backwoods, Pelican Town, Bus Stop, Cindersap Forest, Mountain':
    '秘密森林、后山、鹈鹕镇、巴士站、煤矿森林、山区',
  'Secret Woods, Farm Cave (mushroom option)': '秘密森林、农场山洞（蘑菇选项）',
  'Secret Woods, Forest Farm, Farm Cave (mushroom option)': '秘密森林、森林农场、农场山洞（蘑菇选项）',
  'Squid Kids in The Mines; Blue Squids in Dangerous Mines; Squid or Midnight Squid Fish Pond':
    '矿井中的鱿鱼娃；危险矿井中的蓝鱿鱼；鱿鱼或午夜鱿鱼鱼塘',
  'The Beach': '海滩',
  'The Mines': '矿井',
  'The Mines, Forest Farm, Farm Cave (mushroom option)': '矿井、森林农场、农场山洞（蘑菇选项）',
  'Tilling dirt, sand, or Artifact Spots; Ginger Island Dig Site; Geodes': '耕地（泥土、沙子或古物挖掘点）；姜岛挖掘场；晶球',
  'Underground artifact spots and tillable soil': '地下的古物挖掘点和可耕种的土壤',
  'Volcano Dungeon': '火山地牢',
};

function placeName(place: string): string {
  const label = PLACE_LABELS[place];
  return label ? t(label.zh, label.en) : place;
}

function buyPricesText(prices: Array<{ place: string; price: number }> | undefined): string {
  if (!prices || prices.length === 0) {
    return '';
  }
  return prices
    .map((entry) => t(`${placeName(entry.place)} ${entry.price} 金`, `${placeName(entry.place)} ${entry.price}g`))
    .join(' / ');
}

function ingredientLabel(ingredient: { id?: string | null; name: string }, names: Record<string, string>): string {
  const special = SPECIAL_INGREDIENTS[ingredient.name];
  if (special) {
    return t(special.zh, special.en);
  }
  const id = ingredient.id ? String(ingredient.id) : '';
  if (id) {
    const translated = translateIngredient({ id, name: ingredient.name }, names);
    if (translated && translated !== ingredient.name) {
      return translated;
    }
  }
  const byName = translateItemName({ name: ingredient.name, type: 'Object' }, names);
  if (byName && byName !== ingredient.name) {
    return byName;
  }
  return ingredient.name;
}

function artisanUsesText(uses: Record<string, boolean> | undefined): string {
  if (!uses) {
    return '';
  }
  const zh = !isEnglish();
  return ARTISAN_USE_LABELS.filter(([key]) => uses[key])
    .map(([, zhLabel, enLabel]) => (zh ? zhLabel : enLabel))
    .join(zh ? '、' : ', ');
}

function formatProcessingTime(entry: ArtisanEntry): string {
  const minutes = entry.processingMinutes ?? 0;
  const days = entry.processingDays ?? 0;
  if (minutes > 0 && minutes < 60) {
    return t(`${minutes} 分钟`, `${minutes} min`);
  }
  if (days > 0 && days < 1) {
    const hours = days * 24;
    const rounded = hours >= 1 ? Math.round(hours) : Math.round(hours * 10) / 10;
    return t(`${rounded} 小时`, `${rounded} hours`);
  }
  if (days > 0) {
    const rounded = Math.round(days * 100) / 100;
    return t(`${rounded} 天`, `${rounded} days`);
  }
  return '';
}

function forageLocationText(raw: string | undefined, zh: boolean): string {
  if (!raw) {
    return '';
  }
  if (!zh) {
    return raw;
  }
  const exact = FORAGE_LOCATIONS_ZH[raw];
  if (exact) {
    return exact;
  }
  let out = raw;
  for (const [en, zhText] of SORTED_LOCATION_TERMS_ZH) {
    if (out.includes(en)) {
      out = out.split(en).join(zhText);
    }
  }
  return out.replace(/, /g, '、').replace(/; /g, '；');
}

let extrasCache: Promise<{
  names: Record<string, string>;
  objects: Map<string, ObjectDataEntry>;
  npcNames: Record<string, string>;
  achievementsData: Record<string, string>;
  mailData: Record<string, string>;
  secretNotesData: Record<string, string>;
}> | null = null;

function loadExtras() {
  if (!extrasCache) {
    extrasCache = Promise.all([
      loadItemNames(),
      loadObjectData(),
      loadXnbJson<Record<string, string>>(langFile('Strings/NPCNames.xnb')).catch(() => ({}) as Record<string, string>),
      loadXnbJson<Record<string, string>>(langFile('Data/Achievements.xnb')).catch(() => ({}) as Record<string, string>),
      loadXnbJson<Record<string, string>>(langFile('Data/Mail.xnb')).catch(() => ({}) as Record<string, string>),
      loadXnbJson<Record<string, string>>(langFile('Data/SecretNotes.xnb')).catch(() => ({}) as Record<string, string>),
    ]).then(([names, objects, npcNames, achievementsData, mailData, secretNotesData]) => ({
      names,
      objects,
      npcNames,
      achievementsData,
      mailData,
      secretNotesData,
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
  const zh = !isEnglish();
  if (seasons.length >= 4) {
    return zh ? '全年' : 'All year';
  }
  return seasons
    .map((season) => {
      const label = SEASON_LABELS[season.toLowerCase()];
      return label ? (zh ? label.zh : label.en) : season;
    })
    .join(zh ? '、' : ', ');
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

// 中文界面把 wiki 数据里的 "12:00 PM – 4:00 PM" 转成 24 小时制，英文界面保留原样
function translateTime(raw?: string): string {
  if (!raw) {
    return '';
  }
  if (isEnglish()) {
    return raw;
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
  const zh = !isEnglish();
  const labelFor = (part: string): string => {
    const label = WEATHER_LABELS[part.trim().toLowerCase()];
    return label ? (zh ? label.zh : label.en) : part.trim();
  };
  const lower = raw.toLowerCase();
  if (WEATHER_LABELS[lower]) {
    return labelFor(raw);
  }
  return raw
    .split(/[,/]/)
    .map(labelFor)
    .join(zh ? '、' : ', ');
}

function translateIngredient(
  ingredient: { id: string; name: string },
  names: Record<string, string>,
): string {
  const id = String(ingredient.id);
  if (id === '-5') {
    return t('任意蛋', 'Any Egg');
  }
  if (id === '-6') {
    return t('任意牛奶', 'Any Milk');
  }
  if (id === '-4') {
    return t('任意鱼', 'Any Fish');
  }
  const translated = translateItemName({ name: ingredient.name, type: 'Object', itemId: id }, names);
  return translated || ingredient.name;
}

function translateCraftSource(source: string | undefined, npcNames: Record<string, string>): string {
  if (!source) {
    return '';
  }
  const zh = !isEnglish();
  if (source === 'Starter') {
    return zh ? '初始解锁' : 'Starter';
  }
  if (source === 'Special') {
    return zh ? '特殊来源' : 'Special';
  }
  if (!zh) {
    return source;
  }
  const levelMatch = /^(.+?) Level (\d+)$/.exec(source);
  if (levelMatch) {
    const skill = SKILL_LABELS[levelMatch[1]]?.zh ?? levelMatch[1];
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
    .replace(/%[A-Za-z][^%]*%*/g, '')
    .replace(/\^/g, '\n')
    .replace(/@/g, farmerName || t('农夫', 'Farmer'))
    .trim();
}

function cleanSecretNote(raw: string): string {
  return raw
    .replace(/%?revealtaste:[^%]*/gi, '')
    .replace(/%[^%]*%/g, '')
    .replace(/\^/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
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
    lines.push({ text: t(`附赠：${name || id} ×${count}`, `Enclosed: ${name || id} ×${count}`) });
  }
  const money = /%item money (\d+)/.exec(raw);
  if (money) {
    lines.push({ text: t(`附赠：${money[1]} 金`, `Enclosed: ${money[1]}g`) });
  }
  if (/%item cookingRecipe/.test(raw)) {
    lines.push({ text: t('附赠：一份烹饪食谱', 'Enclosed: A cooking recipe') });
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
  const { names, objects, npcNames, achievementsData, mailData, secretNotesData } = await loadExtras();
  const zh = !isEnglish();

  const suffix = zh ? '' : ` · ${item.nameEn}`;
  const base: TooltipItem = {
    name: item.name,
    nameEn: item.nameEn,
    description: '',
    stack: 0,
    quality: 0,
    meta: `${item.obtained ? t('已获得', 'Obtained') : t('未获得', 'Not obtained')}${suffix}`,
  };
  const stats: TooltipStatLine[] = [];

  const objectDescription = (nameEn: string, id: string, type = 'Object'): string =>
    translateItemDescription({ name: nameEn, type, itemId: id }, names);

  const priceText = (price: number): string => t(`基础售价：${price} 金`, `Base price: ${price}g`);

  if (key === 'fish') {
    const entry = fishList.find((fish) => String(fish.id) === item.id || fish.name === item.nameEn);
    base.categoryName = t('鱼', 'Fish');
    base.categoryColor = 'rgb(0, 0, 139)';
    base.description = objectDescription(item.nameEn, item.id) || entry?.description || '';
    if (entry) {
      const seasons = translateSeasons(entry.seasons);
      if (seasons) {
        stats.push({ text: t(`季节：${seasons}`, `Season: ${seasons}`) });
      }
      const time = translateTime(entry.time);
      if (time) {
        stats.push({ text: t(`时间：${time}`, `Time: ${time}`) });
      }
      const weather = translateWeather(entry.weather);
      if (weather) {
        stats.push({ text: t(`天气：${weather}`, `Weather: ${weather}`) });
      }
      const location = localizeFishLocation(entry.location, zh);
      if (location) {
        stats.push({ text: t(`地点：${location}`, `Location: ${location}`) });
      }
      if (typeof entry.difficulty === 'number') {
        stats.push({ text: t(`钓鱼难度：${entry.difficulty}`, `Fishing difficulty: ${entry.difficulty}`) });
      }
      if (typeof entry.sellPrice === 'number') {
        stats.push({ text: priceText(entry.sellPrice) });
      }
    }
  } else if (key === 'minerals' || key === 'artifacts') {
    const list = key === 'minerals' ? mineralList : artifactList;
    const entry = list.find((mineral) => String(mineral.id) === item.id || mineral.name === item.nameEn);
    base.categoryName = key === 'minerals' ? t('矿物', 'Mineral') : t('古物', 'Artifact');
    base.categoryColor = key === 'minerals' ? 'rgb(110, 0, 90)' : null;
    base.description = objectDescription(item.nameEn, item.id) || entry?.description || '';
    if (entry) {
      if (typeof entry.sellPrice === 'number') {
        stats.push({ text: priceText(entry.sellPrice) });
      }
      const location = localizeLocation(entry.locations, zh);
      if (location) {
        stats.push({ text: t(`获取地点：${location}`, `Found at: ${location}`) });
      }
      if (entry.donationNotes) {
        const note = zh ? (DONATION_NOTES_ZH[entry.donationNotes] ?? entry.donationNotes) : entry.donationNotes;
        stats.push({ text: t(`捐赠备注：${note}`, `Donation note: ${note}`) });
      }
    }
  } else if (key === 'shipped') {
    const info = objectInfo(objects, item.id);
    base.categoryName = info.categoryName;
    base.categoryColor = info.categoryColor;
    base.description = objectDescription(item.nameEn, item.id) || item.nameEn;
    let hasPrice = false;
    const pushPrice = (price?: number | null): void => {
      if (typeof price === 'number' && price > 0) {
        stats.push({ text: priceText(price) });
        hasPrice = true;
      }
    };
    const pushEnergyHealth = (eh?: EnergyHealth | null): void => {
      if (!eh) {
        return;
      }
      const energy = eh.energy ?? 0;
      const health = eh.health ?? 0;
      if (energy > 0) {
        stats.push({ icon: cursorIcon(0, 428), text: t(`+${energy} 能量`, `+${energy} Energy`) });
      }
      if (health > 0) {
        stats.push({ icon: cursorIcon(0, 438), text: t(`+${health} 生命值`, `+${health} Health`) });
      }
    };
    const pushArtisanUses = (uses?: Record<string, boolean>): void => {
      const text = artisanUsesText(uses);
      if (text) {
        stats.push({ text: t(`可用于：${text}`, `Used for: ${text}`) });
      }
    };

    const crop = cropList.find((entry) => String(entry.id) === item.id);
    const tree = treeList.find((entry) => entry.produce && String(entry.produce.id) === item.id);
    const forage = forageList.find((entry) => String(entry.id) === item.id);
    const artisan = artisanList.find((entry) => String(entry.id) === item.id);
    const loot = lootList.find((entry) => String(entry.id) === item.id);
    const animalProducers = animalList.filter((entry) => {
      if (entry.type !== 'farm-animal') {
        return false;
      }
      const produces = Array.isArray(entry.produce) ? entry.produce : entry.produce ? [entry.produce] : [];
      return (
        produces.some((produce) => String(produce.id) === item.id) ||
        (entry.deluxeProduce ? String(entry.deluxeProduce.id) === item.id : false)
      );
    });

    if (crop) {
      const seasons = translateSeasons(crop.seasons);
      if (seasons) {
        stats.push({ text: t(`种植季节：${seasons}`, `Planting season: ${seasons}`) });
      }
      if (typeof crop.growDays === 'number') {
        const regrow = crop.regrowDays
          ? t(`，之后每 ${crop.regrowDays} 天可再次收获`, `, then regrows every ${crop.regrowDays} days`)
          : '';
        stats.push({
          text: t(
            `生长时间：${crop.growDays} 天成熟${regrow}`,
            `Growth time: ${crop.growDays} days to mature${regrow}`,
          ),
        });
      }
      const seedName = crop.seedName
        ? translateItemName({ name: crop.seedName, type: 'Object', itemId: crop.seedId }, names) || crop.seedName
        : '';
      if (seedName) {
        const buy = buyPricesText(crop.seedBuyPrices);
        const sell =
          typeof crop.seedSellPrice === 'number'
            ? t(`；种子售价 ${crop.seedSellPrice} 金`, `; seed sells for ${crop.seedSellPrice}g`)
            : '';
        if (buy) {
          stats.push({
            text: t(`获取方式：购买${seedName}（${buy}）${sell}`, `How to obtain: Buy ${seedName} (${buy})${sell}`),
          });
        } else {
          stats.push({
            text: t(
              `获取方式：${seedName}不在常规商店出售，可通过种子生产器、旅行货车或特殊渠道获得${sell}`,
              `How to obtain: ${seedName} is not sold in regular shops; obtain it via the Seed Maker, Traveling Cart, or special sources${sell}`,
            ),
          });
        }
      }
      if (crop.harvestQuantity) {
        const { min, max } = crop.harvestQuantity;
        stats.push({
          text:
            min === max
              ? t(`每次收获 ${max} 个`, `Harvest: ${max} per plant`)
              : t(`每次收获 ${min}-${max} 个`, `Harvest: ${min}-${max} per plant`),
        });
      }
      if (crop.trellis) {
        stats.push({ text: t('种植方式：需要搭架', 'Planting: Requires a trellis') });
      }
      if (crop.giant) {
        stats.push({ text: t('可长成巨型作物', 'Can grow into a giant crop') });
      }
      pushPrice(crop.cropSellPrice);
      pushEnergyHealth(crop.energyHealth);
      if (typeof crop.farmingXP === 'number' && crop.farmingXP > 0) {
        stats.push({ text: t(`耕种经验：+${crop.farmingXP}`, `Farming XP: +${crop.farmingXP}`) });
      }
      pushArtisanUses(crop.artisanUses);
    } else if (tree && tree.produce) {
      const seasons = translateSeasons(tree.seasons);
      if (seasons) {
        stats.push({ text: t(`结果季节：${seasons}`, `Fruit season: ${seasons}`) });
      }
      const saplingName = tree.saplingName
        ? translateItemName({ name: tree.saplingName, type: 'Object', itemId: tree.id }, names) || tree.saplingName
        : tree.name;
      const mature =
        typeof tree.daysToMature === 'number' ? t(`，${tree.daysToMature} 天成熟`, `, matures in ${tree.daysToMature} days`) : '';
      const buy = buyPricesText(tree.saplingBuyPrices);
      const sell =
        typeof tree.saplingSellPrice === 'number'
          ? t(`；树苗售价 ${tree.saplingSellPrice} 金`, `; sapling sells for ${tree.saplingSellPrice}g`)
          : '';
      if (buy) {
        stats.push({
          text: t(
            `获取方式：种植${saplingName}（${buy}）${mature}${sell}`,
            `How to obtain: Plant ${saplingName} (${buy})${mature}${sell}`,
          ),
        });
      } else {
        stats.push({
          text: t(
            `获取方式：种植${saplingName}${mature}；树苗可通过特殊渠道获得${sell}`,
            `How to obtain: Plant ${saplingName}${mature}; sapling obtained through special sources${sell}`,
          ),
        });
      }
      pushPrice(tree.produce.sellPrice);
      pushEnergyHealth(tree.produce.energyHealth);
      pushArtisanUses(tree.produce.artisanUses);
    } else if (forage) {
      const seasons = translateSeasons(forage.seasons);
      if (seasons) {
        stats.push({ text: t(`出现季节：${seasons}`, `Season: ${seasons}`) });
      }
      const location = forageLocationText(forage.locations, zh);
      if (location) {
        stats.push({ text: t(`获取方式：${location}`, `How to obtain: ${location}`) });
      }
      pushPrice(forage.sellPrice);
      pushEnergyHealth(forage.energyHealth);
      pushArtisanUses(forage.artisanUses);
    } else if (artisan) {
      const equipmentLabel = artisan.equipment ? EQUIPMENT_LABELS[artisan.equipment] : undefined;
      const equipment = artisan.equipment
        ? equipmentLabel
          ? t(equipmentLabel.zh, equipmentLabel.en)
          : artisan.equipment
        : '';
      if (equipment) {
        stats.push({ text: t(`获取方式：使用${equipment}加工`, `How to obtain: Process in ${equipment}`) });
      }
      if (artisan.ingredients?.length) {
        const parts = artisan.ingredients.map((ingredient) => {
          const label = ingredientLabel(ingredient, names);
          return ingredient.quantity && ingredient.quantity > 1 ? `${label} ×${ingredient.quantity}` : label;
        });
        stats.push({ text: t(`所需原料：${parts.join('、')}`, `Ingredients: ${parts.join(', ')}`) });
      }
      const time = formatProcessingTime(artisan);
      if (time) {
        stats.push({ text: t(`加工时间：${time}`, `Processing time: ${time}`) });
      }
      if (typeof artisan.sellPrice === 'number' && artisan.sellPrice > 0) {
        pushPrice(artisan.sellPrice);
      } else if (artisan.sellPriceFormula) {
        const formula = zh ? (SELL_FORMULA_ZH[artisan.sellPriceFormula] ?? artisan.sellPriceFormula) : artisan.sellPriceFormula;
        stats.push({ text: t(`基础售价：按配方计算（${formula}）`, `Base price: Calculated (${formula})`) });
        hasPrice = true;
      }
      if (artisan.energyHealth) {
        pushEnergyHealth(artisan.energyHealth);
      } else if (artisan.energyHealthFormula) {
        const formula = zh
          ? (ENERGY_FORMULA_ZH[artisan.energyHealthFormula] ?? artisan.energyHealthFormula)
          : artisan.energyHealthFormula;
        stats.push({
          text: t(`能量/生命：按原料计算（${formula}）`, `Energy/Health: Based on ingredients (${formula})`),
        });
      }
      for (const buff of artisan.buffs ?? []) {
        const label = BUFF_STAT_LABELS[buff.stat];
        const statName = label ? t(label.zh, label.en) : buff.stat;
        const value = buff.value > 0 ? `+${buff.value}` : `${buff.value}`;
        stats.push({ text: t(`增益：${value} ${statName}`, `Buff: ${value} ${statName}`) });
      }
      if (artisan.qualityLevels) {
        stats.push({ text: t('可获得品质等级：银星 / 金星 / 铱星', 'Available qualities: Silver / Gold / Iridium') });
      }
      if (artisan.cask) {
        const c = artisan.cask;
        stats.push({
          text: t(
            `木桶陈酿：银星 ${c.silverDays} 天 / 金星 ${c.goldDays} 天 / 铱星 ${c.iridiumDays} 天`,
            `Cask aging: Silver ${c.silverDays} days / Gold ${c.goldDays} days / Iridium ${c.iridiumDays} days`,
          ),
        });
      }
    } else if (animalProducers.length > 0) {
      const namesList = animalProducers.map((animal) => {
        const label = ANIMAL_LABELS[animal.name];
        return label ? t(label.zh, label.en) : animal.name;
      });
      stats.push({
        text: t(`获取方式：由${namesList.join('、')}产出`, `How to obtain: Produced by ${namesList.join(', ')}`),
      });
      const produceEntry = animalProducers
        .flatMap((animal) => {
          const produces = Array.isArray(animal.produce) ? animal.produce : animal.produce ? [animal.produce] : [];
          return [...produces, ...(animal.deluxeProduce ? [animal.deluxeProduce] : [])];
        })
        .find((produce) => String(produce.id) === item.id);
      pushPrice(produceEntry?.sellPrice);
    } else if (loot) {
      const dropped = (loot.droppedBy ?? []).map((monster) => {
        const label = MONSTER_LABELS[monster];
        return label ? t(label.zh, label.en) : monster;
      });
      if (dropped.length > 0) {
        stats.push({
          text: t(`获取方式：${dropped.join('、')}掉落`, `How to obtain: Dropped by ${dropped.join(', ')}`),
        });
      }
      pushPrice(loot.sellPrice);
    } else {
      const mineral = mineralList.find((entry) => String(entry.id) === item.id);
      const artifact = artifactList.find((entry) => String(entry.id) === item.id);
      const fishEntry = fishList.find((entry) => String(entry.id) === item.id);
      if (mineral || artifact) {
        const entry = mineral ?? artifact;
        if (entry) {
          pushPrice(entry.sellPrice);
          const location = localizeLocation(entry.locations, zh);
          if (location) {
            stats.push({ text: t(`获取地点：${location}`, `Found at: ${location}`) });
          }
          if (entry.donationNotes) {
            const note = zh ? (DONATION_NOTES_ZH[entry.donationNotes] ?? entry.donationNotes) : entry.donationNotes;
            stats.push({ text: t(`捐赠备注：${note}`, `Donation note: ${note}`) });
          }
        }
      } else if (fishEntry) {
        const seasons = translateSeasons(fishEntry.seasons);
        if (seasons) {
          stats.push({ text: t(`季节：${seasons}`, `Season: ${seasons}`) });
        }
        const time = translateTime(fishEntry.time);
        if (time) {
          stats.push({ text: t(`时间：${time}`, `Time: ${time}`) });
        }
        const weather = translateWeather(fishEntry.weather);
        if (weather) {
          stats.push({ text: t(`天气：${weather}`, `Weather: ${weather}`) });
        }
        const location = localizeFishLocation(fishEntry.location, zh);
        if (location) {
          stats.push({ text: t(`地点：${location}`, `Location: ${location}`) });
        }
        if (typeof fishEntry.difficulty === 'number') {
          stats.push({ text: t(`钓鱼难度：${fishEntry.difficulty}`, `Fishing difficulty: ${fishEntry.difficulty}`) });
        }
        pushPrice(fishEntry.sellPrice);
      }
    }

    if (!hasPrice && info.price > 0) {
      stats.push({ text: priceText(info.price) });
    }
  } else if (key === 'cookingRecipes') {
    const entry = cookingList.find((dish) => dish.name === item.nameEn);
    base.categoryName = t('料理', 'Cooking');
    base.categoryColor = 'rgb(220, 60, 0)';
    base.description = objectDescription(item.nameEn, entry?.id ?? '') || entry?.description || '';
    if (entry) {
      if (entry.ingredients?.length) {
        const parts = entry.ingredients.map(
          (ingredient) => `${translateIngredient(ingredient, names)} ×${ingredient.quantity}`,
        );
        stats.push({ text: t(`所需食材：${parts.join('、')}`, `Ingredients: ${parts.join(', ')}`) });
      }
      if (entry.energyHealth) {
        const energy = entry.energyHealth.energy ?? 0;
        const health = entry.energyHealth.health ?? 0;
        if (energy > 0) {
          stats.push({ icon: cursorIcon(0, 428), text: t(`+${energy} 能量`, `+${energy} Energy`) });
        }
        if (health > 0) {
          stats.push({ icon: cursorIcon(0, 438), text: t(`+${health} 生命值`, `+${health} Health`) });
        }
      }
      if (typeof entry.sellPrice === 'number' && entry.sellPrice > 0) {
        stats.push({ text: priceText(entry.sellPrice) });
      }
    }
  } else if (key === 'craftingRecipes') {
    const entry = craftingList.find((recipe) => recipe.name === item.nameEn);
    base.categoryName = t('制作配方', 'Crafting Recipe');
    base.description = objectDescription(entry?.output?.name ?? item.nameEn, entry?.output?.id ?? '') || entry?.description || '';
    if (entry) {
      if (entry.ingredients?.length) {
        const parts = entry.ingredients.map(
          (ingredient) => `${translateIngredient(ingredient, names)} ×${ingredient.quantity}`,
        );
        stats.push({ text: t(`所需材料：${parts.join('、')}`, `Materials: ${parts.join(', ')}`) });
      }
      if (entry.output) {
        stats.push({
          text: t(
            `产物：${translateIngredient(entry.output, names)} ×${entry.output.quantity}`,
            `Produces: ${translateIngredient(entry.output, names)} ×${entry.output.quantity}`,
          ),
        });
      }
      const source = translateCraftSource(entry.source, npcNames);
      if (source) {
        stats.push({ text: t(`解锁条件：${source}`, `Unlocked by: ${source}`) });
      }
    }
  } else if (key === 'achievements') {
    const raw = achievementsData[item.id];
    const localizedDescription = raw ? raw.split('^')[1] ?? '' : '';
    const entry = achievementList.find((achievement) => String(achievement.id) === item.id);
    base.categoryName = t('成就', 'Achievement');
    base.description = localizedDescription || entry?.description || '';
    if (entry?.reward) {
      const reward = zh ? (ACHIEVEMENT_REWARD_ZH[entry.reward] ?? entry.reward) : entry.reward;
      stats.push({ text: t(`奖励：${reward}`, `Reward: ${reward}`) });
    }
    base.meta = `${item.obtained ? t('已解锁', 'Unlocked') : t('未解锁', 'Locked')}${suffix}`;
  } else if (key === 'secretNotes') {
    const entry = secretNoteList.find((note) => String(note.id) === item.id);
    const isJournal = Number(item.id) >= 1000;
    const raw = secretNotesData[item.id];
    base.categoryName = isJournal ? t('日记残页', 'Journal Scrap') : t('秘密笔记', 'Secret Note');
    base.description = raw ? cleanSecretNote(raw) : (entry?.description || '');
    base.meta = `${item.obtained ? t('已发现', 'Found') : t('未发现', 'Not found')}${suffix}`;
  } else if (key === 'events') {
    const eventId = item.nameEn;
    if (eventId.startsWith('festival_')) {
      const festival = FESTIVALS[eventId.replace('festival_', '')];
      base.categoryName = t('节日', 'Festival');
      if (festival) {
        const info = zh ? festival.zh : festival.en;
        base.name = info.name;
        base.description = info.description;
        stats.push({ text: t(`日期：${info.date}`, `Date: ${info.date}`) });
      } else {
        base.description = t('节日活动。', 'A festival event.');
      }
      base.meta = `${t('已触发', 'Triggered')}${zh ? '' : ` · ${eventId}`}`;
    } else if (eventId === 'prizeTicketIntro') {
      base.categoryName = t('剧情事件', 'Story Event');
      base.description = t(
        '镇长刘易斯介绍兑奖券用途的引导事件。',
        'An introductory event where Mayor Lewis explains how prize tickets work.',
      );
      base.meta = `${t('已触发', 'Triggered')}${zh ? '' : ` · ${eventId}`}`;
    } else if (eventId === 'MovieTheaterScreening') {
      base.categoryName = t('剧情事件', 'Story Event');
      base.description = t('在电影院观看电影的事件。', 'An event where you watch a movie at the movie theater.');
      base.meta = `${t('已触发', 'Triggered')}${zh ? '' : ` · ${eventId}`}`;
    } else {
      const entry = eventList.find((event) => String(event.id) === eventId);
      base.categoryName = t('村民事件', 'Villager Event');
      if (entry) {
        const npc = zh ? (npcNames[entry.villager] ?? entry.villager) : entry.villager;
        base.description = zh
          ? (eventZh[eventId] ?? t(`${npc}的 ${entry.hearts} 心事件`, `${npc}'s ${entry.hearts}-heart event`))
          : (entry.description ?? '');
        stats.push({ text: t(`相关角色：${npc}`, `Villager: ${npc}`) });
        stats.push({
          text: t(`好感度要求：${entry.hearts} 心`, `Friendship required: ${entry.hearts} hearts`),
        });
      } else {
        base.description = t(`剧情事件（事件 ID：${eventId}）`, `Story event (Event ID: ${eventId})`);
      }
      base.meta = `${t('已触发', 'Triggered')}${zh ? '' : ` · ${eventId}`}`;
    }
  } else if (key === 'mail') {
    const raw = mailData[item.nameEn] ?? '';
    base.categoryName = t('信件', 'Letter');
    base.description = cleanMailBody(raw, farmerName);
    stats.push(...mailGiftLines(raw, names));
    base.meta = `${t('已收到', 'Received')}${suffix}`;
  } else if (key === 'professions') {
    const entry = professionList.find((profession) => String(profession.id) === item.id);
    if (entry) {
      const skillInfo = entry.skill ? SKILL_LABELS[entry.skill] : undefined;
      const skill = skillInfo ? (zh ? skillInfo.zh : skillInfo.en) : entry.skill ?? '';
      base.categoryName = skill
        ? t(`${skill} · ${entry.level ?? 5} 级`, `${skill} · Level ${entry.level ?? 5}`)
        : t('职业', 'Profession');
      base.description = zh
        ? (PROFESSION_DESCRIPTIONS_ZH[item.id] ?? entry.description ?? '')
        : (entry.description ?? '');
    } else {
      base.categoryName = t('职业', 'Profession');
    }
  } else if (key === 'backpack') {
    base.categoryName = t('背包', 'Backpack');
    base.description = item.obtained
      ? t(`当前可容纳 ${item.id} 格物品。`, `Can currently hold ${item.id} items.`)
      : t(`拥有 ${item.id} 格容量的背包。`, `A backpack with ${item.id} slots.`);
  }

  if (stats.length > 0) {
    base.stats = stats;
  }
  return base;
}
