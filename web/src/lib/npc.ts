import villagersRaw from 'stardew-valley-data/data/villagers.json';
import { listAssets } from '../api/client';
import { normalizeSeason, type Season } from './gameDate';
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
    loadXnbJson<Record<string, string>>('Strings/NPCNames.zh-CN.xnb').catch(() => ({}) as Record<string, string>),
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
      address: villager.address ?? '',
      occupation: villager.occupation ?? '',
      description: villager.description ?? '',
      hasSchedule: scheduled.has(villager.name.toLowerCase()),
      loves: (villager.loves ?? []).map(translate),
      likes: (villager.likes ?? []).map(translate),
      neutrals: (villager.neutrals ?? []).filter((name) => !name.startsWith('All ')).map(translate),
      universalLikes,
    }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'zh-Hans-CN'));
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
