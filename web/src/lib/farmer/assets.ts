import { langFile } from '../i18n';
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

export interface DisplayNameInfo {
  displayNameKey: string | null;
}

export interface FarmerAssets {
  base: {
    male: HTMLCanvasElement | null;
    female: HTMLCanvasElement | null;
    maleBald: HTMLCanvasElement | null;
    femaleBald: HTMLCanvasElement | null;
  };
  pants: HTMLCanvasElement | null;
  shirts: HTMLCanvasElement | null;
  hair: Record<string, HTMLCanvasElement | null>;
  hats: HTMLCanvasElement | null;
  accessories: HTMLCanvasElement | null;
  skinColors: HTMLCanvasElement | null;
  shoeColors: HTMLCanvasElement | null;
  hairData: Record<number, HairMeta>;
  shirtData: Record<string, ShirtInfo>;
  pantsData: Record<string, DisplayNameInfo>;
  shirtNames: Record<string, string>;
  pantsNames: Record<string, string>;
  hatNames: Record<string, string>;
  bootNames: Record<string, string>;
  missing: string[];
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
    if (!Number.isFinite(index) || typeof value !== 'string') {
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

function extractDisplayNameKey(value: unknown, file: string): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const match = value.match(new RegExp(`Strings\\\\${file}:([^\\]]+)`));
  return match ? match[1] : null;
}

function parseShirtData(raw: Record<string, RawShirtData>): Record<string, ShirtInfo> {
  const result: Record<string, ShirtInfo> = {};

  for (const [key, value] of Object.entries(raw)) {
    if (!value || typeof value !== 'object') {
      continue;
    }

    result[key] = {
      hasSleeves: value.HasSleeves !== false,
      displayNameKey: extractDisplayNameKey(value.DisplayName, 'Shirts'),
    };
  }

  return result;
}

function parseDisplayNameData(raw: Record<string, RawShirtData>, file: string): Record<string, DisplayNameInfo> {
  const result: Record<string, DisplayNameInfo> = {};

  for (const [key, value] of Object.entries(raw)) {
    if (!value || typeof value !== 'object') {
      continue;
    }

    result[key] = { displayNameKey: extractDisplayNameKey(value.DisplayName, file) };
  }

  return result;
}

function parseBootsNames(raw: Record<string, unknown>): Record<string, string> {
  const result: Record<string, string> = {};

  for (const [key, value] of Object.entries(raw)) {
    if (typeof value !== 'string') {
      continue;
    }
    const parts = value.split('/');
    const display = parts.length >= 7 ? parts[6] : parts[parts.length - 1];
    result[key] = (display && display.trim()) || parts[0] || key;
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
  const missing: string[] = [];

  async function texture(path: string): Promise<HTMLCanvasElement | null> {
    try {
      return await loadTexture(path);
    } catch (error) {
      missing.push(`${path}: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  async function json<T>(path: string, fallback: T): Promise<T> {
    try {
      return await loadXnbJson<T>(path);
    } catch (error) {
      missing.push(`${path}: ${error instanceof Error ? error.message : String(error)}`);
      return fallback;
    }
  }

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
    pantsDataRaw,
    shirtNames,
    pantsNames,
    hatNamesRaw,
    bootNamesRaw,
  ] = await Promise.all([
    texture('Characters/Farmer/farmer_base.xnb'),
    texture('Characters/Farmer/farmer_girl_base.xnb'),
    texture('Characters/Farmer/farmer_base_bald.xnb'),
    texture('Characters/Farmer/farmer_girl_base_bald.xnb'),
    texture('Characters/Farmer/pants.xnb'),
    texture('Characters/Farmer/shirts.xnb'),
    texture('Characters/Farmer/hairstyles.xnb'),
    texture('Characters/Farmer/hairstyles2.xnb'),
    texture('Characters/Farmer/hats.xnb'),
    texture('Characters/Farmer/accessories.xnb'),
    texture('Characters/Farmer/skinColors.xnb'),
    texture('Characters/Farmer/shoeColors.xnb'),
    json<Record<string, string>>('Data/HairData.xnb', {}),
    json<Record<string, RawShirtData>>('Data/Shirts.xnb', {}),
    json<Record<string, RawShirtData>>('Data/Pants.xnb', {}),
    json<Record<string, string>>(langFile('Strings/Shirts.xnb'), {}),
    json<Record<string, string>>(langFile('Strings/Pants.xnb'), {}),
    json<Record<string, unknown>>(langFile('Data/hats.xnb'), {}),
    json<Record<string, unknown>>(langFile('Data/Boots.xnb'), {}),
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
    pantsData: parseDisplayNameData(pantsDataRaw, 'Pants'),
    shirtNames,
    pantsNames,
    hatNames: parseHatNames(hatNamesRaw),
    bootNames: parseBootsNames(bootNamesRaw),
    missing,
  };
}
