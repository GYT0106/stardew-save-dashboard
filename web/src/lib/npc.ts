import villagersRaw from 'stardew-valley-data/data/villagers.json';
import { listAssets } from '../api/client';
import { normalizeSeason, type Season } from './gameDate';
import { isEnglish, langFile } from './i18n';
import { loadItemNames, translateItemName } from './itemNames';
import { loadTexture, loadXnbJson } from './xnb';

interface RawVillager {
  id: string;
  name: string;
  birthday?: { day: number; season: string };
  marriageable?: boolean;
  address?: string;
  occupation?: string;
  description?: string;
  loves?: string[];
  likes?: string[];
  neutrals?: string[];
}

export interface VillagerInfo {
  id: string;
  name: string;
  displayName: string;
  birthday: { season: Season; day: number } | null;
  marriageable: boolean;
  address: string;
  occupation: string;
  description: string;
  hasSchedule: boolean;
  loves: string[];
  likes: string[];
  neutrals: string[];
  universalLikes: string[];
}

// 大多数村民普遍喜欢的物品，用于补足提示列表到 15 项
const UNIVERSAL_LIKES = [
  'Diamond',
  'Coffee',
  'Maple Syrup',
  'Mead',
  'Rainbow Shell',
  'Prismatic Shard',
  'Emerald',
  'Aquamarine',
  'Ruby',
  'Amethyst',
  'Topaz',
  'Jade',
  'Earth Crystal',
  'Frozen Tear',
  'Fire Quartz',
  'Quartz',
  'Fried Egg',
  'Salad',
  'Bread',
  'Spaghetti',
];

// 村民住址与职业的中文对照（villagers.json 中为英文）
const ADDRESS_ZH: Record<string, string> = {
  "Pierre's General Store": '皮埃尔的杂货店',
  '1 River Road': '河间路 1 号',
  'The Blacksmith': '铁匠铺',
  '24 Mountain Road': '山路 24 号',
  'The Mines': '矿井',
  "Elliott's Cabin": '艾利奥特的小屋',
  '2 Willow Lane': '柳巷 2 号',
  'The Stardrop Saloon': '星之果实餐吧',
  'Medical Clinic': '诊所',
  "Marnie's Ranch": '玛妮的牧场',
  '1 Willow Lane': '柳巷 1 号',
  'The Sewers': '下水道',
  "Leah's Cottage": '莉亚的小屋',
  'Ginger Island': '姜岛',
  "Mayor's Manor": '镇长庄园',
  'Mountain Tent': '山间帐篷',
  Trailer: '拖车',
  'The Oasis': '绿洲',
  'The Beach': '海滩',
  "Wizard's Tower": '法师塔',
};

const OCCUPATION_ZH: Record<string, string> = {
  Adventurer: '冒险家',
  'Aspiring gridball player': '立志成为格球运动员',
  Homemaker: '家庭主妇',
  Blacksmith: '铁匠',
  Scientist: '科学家',
  Shopkeeper: '店主',
  Writer: '作家',
  Tailor: '裁缝',
  Gardener: '园丁',
  Retired: '退休',
  'Saloon owner and chef': '餐吧老板兼厨师',
  Photographer: '摄影师',
  Doctor: '医生',
  Child: '孩子',
  Soldier: '军人',
  'Shadow merchant': '暗影商人',
  Artist: '艺术家',
  Islander: '岛民',
  Mayor: '镇长',
  Hermit: '隐士',
  Rancher: '牧场主',
  'Nurse and inventor': '护士兼发明家',
  'Bus driver': '巴士司机',
  Tutor: '家庭教师',
  'General store owner': '杂货店老板',
  Carpenter: '木匠',
  Musician: '音乐家',
  'Desert shopkeeper': '沙漠商人',
  'Freelance programmer': '自由程序员',
  'JojaMart employee': 'Joja 超市员工',
  'Fisher and shopkeeper': '渔夫兼店主',
  Wizard: '法师',
};

function localizeAddress(raw: string): string {
  return isEnglish() ? raw : (ADDRESS_ZH[raw] ?? raw);
}

function localizeOccupation(raw: string): string {
  return isEnglish() ? raw : (OCCUPATION_ZH[raw] ?? raw);
}

const rawVillagers = villagersRaw as RawVillager[];

let villagerCache: Promise<VillagerInfo[]> | null = null;

export function loadVillagers(): Promise<VillagerInfo[]> {
  if (!villagerCache) {
    villagerCache = build();
    villagerCache.catch(() => {
      villagerCache = null;
    });
  }
  return villagerCache;
}

async function build(): Promise<VillagerInfo[]> {
  const [names, scheduleFiles, itemNames] = await Promise.all([
    loadXnbJson<Record<string, string>>(langFile('Strings/NPCNames.xnb')).catch(() => ({}) as Record<string, string>),
    listAssets('Characters/schedules').catch(() => [] as string[]),
    loadItemNames(),
  ]);

  const translate = (raw: string): string => translateItemName(raw, itemNames);
  const universalLikes = UNIVERSAL_LIKES.map(translate);

  const scheduled = new Set(
    scheduleFiles
      .filter((file) => file.toLowerCase() !== 'template.xnb')
      .map((file) => file.replace(/\.xnb$/i, '').toLowerCase()),
  );

  return rawVillagers
    .filter((villager) => Boolean(villager.birthday))
    .map((villager) => ({
      id: villager.id,
      name: villager.name,
      displayName: names[villager.name] ?? villager.name,
      birthday: villager.birthday
        ? { season: normalizeSeason(villager.birthday.season), day: villager.birthday.day }
        : null,
      marriageable: Boolean(villager.marriageable),
      address: localizeAddress(villager.address ?? ''),
      occupation: localizeOccupation(villager.occupation ?? ''),
      description: villager.description ?? '',
      hasSchedule: scheduled.has(villager.name.toLowerCase()),
      loves: (villager.loves ?? []).map(translate),
      likes: (villager.likes ?? []).map(translate),
      neutrals: (villager.neutrals ?? []).filter((name) => !name.startsWith('All ')).map(translate),
      universalLikes,
    }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, isEnglish() ? 'en-US' : 'zh-Hans-CN'));
}

const portraitCache = new Map<string, Promise<HTMLCanvasElement | null>>();

export function loadPortrait(name: string): Promise<HTMLCanvasElement | null> {
  const cached = portraitCache.get(name);
  if (cached) {
    return cached;
  }

  const promise = (async () => {
    try {
      const texture = await loadTexture(`Portraits/${name}.xnb`);
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return null;
      }
      ctx.drawImage(texture, 0, 0, 64, 64, 0, 0, 64, 64);
      return canvas;
    } catch {
      return null;
    }
  })();

  portraitCache.set(name, promise);
  return promise;
}
