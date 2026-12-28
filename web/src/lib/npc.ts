import villagersRaw from 'stardew-valley-data/data/villagers.json';
import { fetchModNpcGifts, listAssets, modPortraitUrl } from '../api/client';
import { normalizeSeason, type Season } from './gameDate';
import { isEnglish, langFile } from './i18n';
import { loadItemNames, translateItemName } from './itemNames';
import { loadModItemsLower } from './modItems';
import { loadObjectData } from './objectData';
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

export interface NpcGiftData {
  loves: string[];
  likes: string[];
  neutrals: string[];
  universalLikes: string[];
}

function parseGiftTokens(raw: string): { loves: string[]; likes: string[]; neutrals: string[] } {
  const parts = raw.split('/');
  const tokensAt = (index: number): string[] =>
    (parts[index] ?? '')
      .split(/\s+/)
      .map((token) => token.trim())
      .filter((token) => token.length > 0 && !token.includes('{{') && !token.startsWith('-'));

  return {
    loves: tokensAt(1),
    likes: tokensAt(3),
    neutrals: tokensAt(9),
  };
}

let npcGiftCache: Promise<Map<string, NpcGiftData>> | null = null;

// 读取全部村民的礼物偏好：原版 Data/NPCGiftTastes + 模组 Content Patcher 补丁，并把物品 ID 解析为当前语言名称
export function loadNpcGiftData(): Promise<Map<string, NpcGiftData>> {
  if (!npcGiftCache) {
    npcGiftCache = (async () => {
      const [names, objects, modItems, vanilla, modGifts] = await Promise.all([
        loadItemNames(),
        loadObjectData(),
        loadModItemsLower(),
        loadXnbJson<Record<string, string>>(langFile('Data/NPCGiftTastes.xnb')).catch(
          () => ({}) as Record<string, string>,
        ),
        fetchModNpcGifts().catch(() => ({ available: false, gifts: {} })),
      ]);

      const translate = (raw: string): string => translateItemName(raw, names);
      const universalLikes = UNIVERSAL_LIKES.map(translate);

      const resolveToken = (token: string): string | null => {
        const clean = token.replace(/^\([A-Za-z]+\)/, '');
        const lower = clean.toLowerCase();

        const modItem = modItems.get(lower) ?? modItems.get(token.toLowerCase());
        if (modItem?.name) {
          return modItem.name;
        }

        const entry = objects.get(lower);
        if (entry?.Name) {
          const translated = translateItemName({ name: entry.Name, type: 'Object', itemId: clean }, names);
          if (translated) {
            return translated;
          }
        }

        const direct = translateItemName({ name: clean, type: 'Object', itemId: clean }, names);
        if (direct && direct !== clean) {
          return direct;
        }

        return null;
      };

      const resolveList = (tokens: string[]): string[] => {
        const result: string[] = [];
        const seen = new Set<string>();
        for (const token of tokens) {
          const name = resolveToken(token);
          if (name && !seen.has(name)) {
            seen.add(name);
            result.push(name);
          }
        }
        return result;
      };

      const rawMap = new Map<string, { loves: string[]; likes: string[]; neutrals: string[] }>();
      for (const [npc, raw] of Object.entries(vanilla)) {
        if (typeof raw === 'string') {
          rawMap.set(npc.toLowerCase(), parseGiftTokens(raw));
        }
      }
      for (const [npc, dto] of Object.entries(modGifts.gifts ?? {})) {
        rawMap.set(npc.toLowerCase(), {
          loves: dto.loves ?? [],
          likes: dto.likes ?? [],
          neutrals: dto.neutrals ?? [],
        });
      }

      const map = new Map<string, NpcGiftData>();
      for (const [npc, tastes] of rawMap) {
        map.set(npc, {
          loves: resolveList(tastes.loves),
          likes: resolveList(tastes.likes),
          neutrals: resolveList(tastes.neutrals),
          universalLikes,
        });
      }
      return map;
    })();
    npcGiftCache.catch(() => {
      npcGiftCache = null;
    });
  }
  return npcGiftCache;
}

const portraitCache = new Map<string, Promise<HTMLCanvasElement | null>>();

async function loadModPortrait(name: string): Promise<HTMLCanvasElement | null> {
  try {
    const res = await fetch(modPortraitUrl(name));
    if (!res.ok) {
      return null;
    }
    const blob = await res.blob();
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return null;
    }
    ctx.imageSmoothingEnabled = false;
    const sw = Math.min(64, bitmap.width);
    const sh = Math.min(64, bitmap.height);
    ctx.drawImage(bitmap, 0, 0, sw, sh, 0, 0, 64, 64);
    bitmap.close();
    return canvas;
  } catch {
    return null;
  }
}

// 部分村民的内部名与头像资源名不一致（如 Leo 使用 ParrotBoy）
const PORTRAIT_ALIASES: Record<string, string> = {
  Leo: 'ParrotBoy',
  MarlonFay: 'Marlon',
  GuntherSilvian: 'Gunther',
  ToriLK: 'Tori',
};

async function loadVanillaPortrait(name: string): Promise<HTMLCanvasElement | null> {
  try {
    const texture = await loadTexture(`Portraits/${name}.xnb`);
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(texture, 0, 0, 64, 64, 0, 0, 64, 64);
    return canvas;
  } catch {
    return null;
  }
}

export function loadPortrait(name: string): Promise<HTMLCanvasElement | null> {
  const cached = portraitCache.get(name);
  if (cached) {
    return cached;
  }

  const promise = (async () => {
    const direct = await loadVanillaPortrait(name);
    if (direct) {
      return direct;
    }
    const modDirect = await loadModPortrait(name);
    if (modDirect) {
      return modDirect;
    }
    const alias = PORTRAIT_ALIASES[name];
    if (alias) {
      const aliasVanilla = await loadVanillaPortrait(alias);
      if (aliasVanilla) {
        return aliasVanilla;
      }
      const aliasMod = await loadModPortrait(alias);
      if (aliasMod) {
        return aliasMod;
      }
    }
    return null;
  })();

  portraitCache.set(name, promise);
  return promise;
}
