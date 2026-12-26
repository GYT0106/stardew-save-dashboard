import { loadTexture, loadXnbJson } from '../xnb';

export interface HairMeta {
  texture: string;
  tileX: number;
  tileY: number;
  usesUniqueLeftSprite: boolean;
  coveredIndex: number;
  isBaldStyle: boolean;
}

export interface ShirtInfo {
  hasSleeves: boolean;
  displayNameKey: string | null;
}

export interface FarmerAssets {
  base: {
    male: HTMLCanvasElement;
    female: HTMLCanvasElement;
    maleBald: HTMLCanvasElement;
    femaleBald: HTMLCanvasElement;
  };
  pants: HTMLCanvasElement;
  shirts: HTMLCanvasElement;
  hair: Record<string, HTMLCanvasElement>;
  hats: HTMLCanvasElement;
  accessories: HTMLCanvasElement;
  skinColors: HTMLCanvasElement;
  shoeColors: HTMLCanvasElement;
  hairData: Record<number, HairMeta>;
  shirtData: Record<string, ShirtInfo>;
  shirtNames: Record<string, string>;
  pantsNames: Record<string, string>;
  hatNames: Record<string, string>;
  bootNames: Record<string, string>;
}

interface RawShirtData {
  HasSleeves?: boolean;
  DisplayName?: string | null;
  Name?: string | null;
}

function parseHairData(raw: Record<string, string>): Record<number, HairMeta> {
  const result: Record<number, HairMeta> = {};

  for (const [key, value] of Object.entries(raw)) {
    const index = Number(key);
    if (!Number.isFinite(index)) {
      continue;
    }

    const parts = value.split('/');
    result[index] = {
      texture: parts[0] ?? 'hairstyles',
      tileX: Number(parts[1] ?? 0) || 0,
      tileY: Number(parts[2] ?? 0) || 0,
      usesUniqueLeftSprite: (parts[3] ?? '').toLowerCase() === 'true',
      coveredIndex: parts[4] !== undefined ? Number(parts[4]) : -1,
      isBaldStyle: (parts[5] ?? '').toLowerCase() === 'true',
    };
  }

  return result;
}

function parseShirtData(raw: Record<string, RawShirtData>): Record<string, ShirtInfo> {
  const result: Record<string, ShirtInfo> = {};

  for (const [key, value] of Object.entries(raw)) {
    if (!value || typeof value !== 'object') {
      continue;
    }

    const displayName = typeof value.DisplayName === 'string' ? value.DisplayName : null;
    const match = displayName?.match(/Strings\\Shirts:([^\]]+)/);

    result[key] = {
      hasSleeves: value.HasSleeves !== false,
      displayNameKey: match ? match[1] : null,
    };
  }

  return result;
}

function parseLegacyNameTable(raw: Record<string, unknown>): Record<string, string> {
  const result: Record<string, string> = {};

  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === 'string') {
      result[key] = value.split('/')[0] ?? value;
    } else if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      const name = record.DisplayName ?? record.Name;
      if (typeof name === 'string') {
        result[key] = name;
      }
    }
  }

  return result;
}

function parseHatNames(raw: Record<string, unknown>): Record<string, string> {
  const result: Record<string, string> = {};

  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === 'string') {
      const parts = value.split('/');
      result[key] = parts[5] || parts[0] || key;
    }
  }

  return result;
}

async function optional<T>(run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await run();
  } catch {
    return fallback;
  }
}

let cached: Promise<FarmerAssets> | null = null;

export function loadFarmerAssets(): Promise<FarmerAssets> {
  if (!cached) {
    cached = loadAll();
    cached.catch(() => {
      cached = null;
    });
  }
  return cached;
}

async function loadAll(): Promise<FarmerAssets> {
  const [
    male,
    female,
    maleBald,
    femaleBald,
    pants,
    shirts,
    hairstyles,
    hairstyles2,
    hats,
    accessories,
    skinColors,
    shoeColors,
    hairDataRaw,
    shirtDataRaw,
    shirtNames,
    pantsNames,
    hatNamesRaw,
    bootNamesRaw,
  ] = await Promise.all([
    loadTexture('Characters/Farmer/farmer_base.xnb'),
    loadTexture('Characters/Farmer/farmer_girl_base.xnb'),
    loadTexture('Characters/Farmer/farmer_base_bald.xnb'),
    loadTexture('Characters/Farmer/farmer_girl_base_bald.xnb'),
    loadTexture('Characters/Farmer/pants.xnb'),
    loadTexture('Characters/Farmer/shirts.xnb'),
    loadTexture('Characters/Farmer/hairstyles.xnb'),
    loadTexture('Characters/Farmer/hairstyles2.xnb'),
    loadTexture('Characters/Farmer/hats.xnb'),
    loadTexture('Characters/Farmer/accessories.xnb'),
    loadTexture('Characters/Farmer/skinColors.xnb'),
    loadTexture('Characters/Farmer/shoeColors.xnb'),
    optional(() => loadXnbJson<Record<string, string>>('Data/HairData.xnb'), {}),
    optional(() => loadXnbJson<Record<string, RawShirtData>>('Data/Shirts.xnb'), {}),
    optional(() => loadXnbJson<Record<string, string>>('Strings/Shirts.zh-CN.xnb'), {}),
    optional(() => loadXnbJson<Record<string, string>>('Strings/Pants.zh-CN.xnb'), {}),
    optional(() => loadXnbJson<Record<string, unknown>>('Data/hats.zh-CN.xnb'), {}),
    optional(() => loadXnbJson<Record<string, unknown>>('Data/Boots.zh-CN.xnb'), {}),
  ]);

  return {
    base: { male, female, maleBald, femaleBald },
    pants,
    shirts,
    hair: { hairstyles, hairstyles2 },
    hats,
    accessories,
    skinColors,
    shoeColors,
    hairData: parseHairData(hairDataRaw),
    shirtData: parseShirtData(shirtDataRaw),
    shirtNames,
    pantsNames,
    hatNames: parseHatNames(hatNamesRaw),
    bootNames: parseLegacyNameTable(bootNamesRaw),
  };
}
