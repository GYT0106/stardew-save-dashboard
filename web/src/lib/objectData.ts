import { loadXnbJson } from './xnb';

export interface BuffAttributesData {
  CombatLevel?: number;
  FarmingLevel?: number;
  FishingLevel?: number;
  MiningLevel?: number;
  LuckLevel?: number;
  ForagingLevel?: number;
  MaxStamina?: number;
  MagneticRadius?: number;
  Speed?: number;
  Defense?: number;
  Attack?: number;
  AttackMultiplier?: number;
  Immunity?: number;
  KnockbackMultiplier?: number;
  WeaponSpeedMultiplier?: number;
  CriticalChanceMultiplier?: number;
  CriticalPowerMultiplier?: number;
  WeaponPrecisionMultiplier?: number;
}

export interface ObjectBuffData {
  Id?: string | null;
  BuffId?: string | null;
  IconTexture?: string | null;
  IconSpriteIndex?: number;
  Duration?: number;
  IsDebuff?: boolean;
  GlowColor?: string | null;
  CustomAttributes?: BuffAttributesData | null;
  CustomFields?: Record<string, string> | null;
}

export interface ObjectDataEntry {
  Name?: string | null;
  DisplayName?: string | null;
  Description?: string | null;
  Type?: string | null;
  Category?: number;
  Price?: number;
  Texture?: string | null;
  SpriteIndex?: number;
  Edibility?: number;
  IsDrink?: boolean;
  Buffs?: ObjectBuffData[] | null;
}

let cache: Promise<Map<string, ObjectDataEntry>> | null = null;

// 读取原版 Data/Objects 数据（物品贴图、食物恢复量、增益效果等），键为小写物品 ID
export function loadObjectData(): Promise<Map<string, ObjectDataEntry>> {
  if (!cache) {
    cache = loadXnbJson<Record<string, ObjectDataEntry>>('Data/Objects.xnb')
      .then((raw) => {
        const map = new Map<string, ObjectDataEntry>();
        for (const [key, value] of Object.entries(raw)) {
          if (value && typeof value === 'object') {
            map.set(key.toLowerCase(), value);
          }
        }
        return map;
      })
      .catch(() => new Map<string, ObjectDataEntry>());
  }
  return cache;
}
