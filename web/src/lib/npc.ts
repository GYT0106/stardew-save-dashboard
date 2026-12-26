import villagersRaw from 'stardew-valley-data/data/villagers.json';
import { listAssets } from '../api/client';
import { normalizeSeason, type Season } from './gameDate';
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
  const [names, scheduleFiles, objectStrings] = await Promise.all([
    loadXnbJson<Record<string, string>>('Strings/NPCNames.zh-CN.xnb').catch(() => ({}) as Record<string, string>),
    listAssets('Characters/schedules').catch(() => [] as string[]),
    loadXnbJson<Record<string, string>>('Strings/Objects.zh-CN.xnb').catch(() => ({}) as Record<string, string>),
  ]);

  const translateItem = (raw: string): string => {
    const key = `${raw.replace(/[^A-Za-z0-9]/g, '')}_Name`;
    return objectStrings[key] ?? raw;
  };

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
      loves: (villager.loves ?? []).map(translateItem),
      likes: (villager.likes ?? []).map(translateItem),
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
