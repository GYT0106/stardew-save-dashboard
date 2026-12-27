import type { EnchantmentDto } from '../api/client';
import type { BuffAttributesData, ObjectDataEntry } from './objectData';

export interface TooltipIconSpec {
  sheet: string;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface TooltipStatLine {
  icon?: TooltipIconSpec;
  text: string;
  tone?: 'normal' | 'danger' | 'accent';
}

export interface TooltipEnchantLine {
  text: string;
  secondary: boolean;
}

export interface TooltipExtras {
  categoryName: string;
  categoryColor: string | null;
  forged: string | null;
  galaxyForged: string | null;
  stats: TooltipStatLine[];
  diamondForge: string | null;
  enchantments: TooltipEnchantLine[];
  buffs: TooltipStatLine[];
  buffDuration: string | null;
}

export interface TooltipSourceItem {
  type: string;
  itemId: string;
  quality: number;
  category?: number;
  edibility?: number;
  minDamage?: number;
  maxDamage?: number;
  weaponSpeed?: number;
  addedPrecision?: number;
  addedDefense?: number;
  addedAreaOfEffect?: number;
  knockback?: number;
  critChance?: number;
  critMultiplier?: number;
  weaponType?: number;
  enchantments?: EnchantmentDto[];
}

const CURSORS = 'LooseSprites/Cursors.xnb';
const CURSORS_2 = 'LooseSprites/Cursors2.xnb';
const CURSORS_1_6 = 'LooseSprites/Cursors_1_6.xnb';

export function cursorIcon(sx: number, sy: number): TooltipIconSpec {
  return { sheet: CURSORS, sx, sy, sw: 10, sh: 10 };
}

export function getCategoryInfo(category: number): { name: string; color: string } | null {
  return CATEGORY_INFO[category] ?? null;
}

// 可装配物品（鱼竿、弹弓等）上附件的原版叫法
export function attachmentLabel(category: number | undefined): string {
  if (category === -21) {
    return '鱼饵';
  }
  if (category === -22) {
    return '浮漂';
  }
  return '配件';
}

const TOOL_TYPES = new Set([
  'Pickaxe',
  'Axe',
  'Hoe',
  'WateringCan',
  'FishingRod',
  'Pan',
  'Wand',
  'Shears',
  'MilkPail',
  'ReturnScepter',
  'Slingshot',
  'TrashCan',
]);

const WEAPON_TYPES = new Set(['MeleeWeapon', 'Weapon']);

// 镰刀在游戏里不显示伤害与附魔
const SCYTHE_IDS = new Set(['47', '53', '66']);

// 附魔类名 -> 显示名称（原版 EnchantmentNames / 1_6_Strings 的中文文本）
const ENCHANTMENT_NAMES: Record<string, string> = {
  ArtfulEnchantment: '巧妙',
  BugKillerEnchantment: '虫子杀手',
  VampiricEnchantment: '吸血',
  CrusaderEnchantment: '十字军',
  HaymakerEnchantment: '干草',
  PowerfulEnchantment: '强力',
  EfficientToolEnchantment: '省力',
  SwiftToolEnchantment: '迅捷',
  ReachingToolEnchantment: '范围',
  BottomlessEnchantment: '无底洞',
  ShavingEnchantment: '木屑',
  ArchaeologistEnchantment: '考古学家',
  GenerousEnchantment: '丰富',
  MasterEnchantment: '精通',
  AutoHookEnchantment: '自动上钩',
  PreservingEnchantment: '耐用',
  FisherEnchantment: '捕鱼',
  StarburstEnchantment: '星爆',
  AttackEnchantment: '+{0} 攻击',
  DefenseEnchantment: '+{0} 防御',
  CritEnchantment: '+{0} 暴击率',
  WeaponSpeedEnchantment: '+{0} 速度',
  CritPowerEnchantment: '+{0} 暴击威力',
  LightweightEnchantment: '-{0} 重量',
  SlimeSlayerEnchantment: '史莱姆专杀',
  SlimeGathererEnchantment: '史莱姆刮泥',
};

// 次要附魔（紫色偏暗，使用 1.6 图标）
const SECONDARY_ENCHANTMENTS = new Set([
  'AttackEnchantment',
  'DefenseEnchantment',
  'CritEnchantment',
  'WeaponSpeedEnchantment',
  'CritPowerEnchantment',
  'LightweightEnchantment',
  'SlimeSlayerEnchantment',
  'SlimeGathererEnchantment',
  'GalaxySoulEnchantment',
]);

// 不单独显示的附魔（宝石锻造与银河之魂改为汇总行）
const HIDDEN_ENCHANTMENTS = new Set([
  'DiamondEnchantment',
  'EmeraldEnchantment',
  'TopazEnchantment',
  'RubyEnchantment',
  'AmethystEnchantment',
  'AquamarineEnchantment',
  'JadeEnchantment',
  'GalaxySoulEnchantment',
]);

// 计入「已锻造」等级的宝石附魔
const FORGE_ENCHANTMENTS = new Set([
  'TopazEnchantment',
  'EmeraldEnchantment',
  'RubyEnchantment',
  'AmethystEnchantment',
  'AquamarineEnchantment',
  'JadeEnchantment',
]);

const WEAPON_TYPE_NAMES: Record<number, string> = {
  1: '匕首',
  2: '锤',
  3: '剑',
  0: '剑',
};

// 原版物品分类名称与分类颜色（Object.GetCategoryDisplayName / GetCategoryColor）
const CATEGORY_INFO: Record<number, { name: string; color: string }> = {
  [-97]: { name: '鞋类', color: '#000000' },
  [-100]: { name: '服装', color: '#000000' },
  [-96]: { name: '戒指', color: '#000000' },
  [-99]: { name: '工具', color: '#000000' },
  [-12]: { name: '矿物', color: 'rgb(110, 0, 90)' },
  [-2]: { name: '矿物', color: 'rgb(110, 0, 90)' },
  [-75]: { name: '蔬菜', color: 'rgb(0, 128, 0)' },
  [-4]: { name: '鱼', color: 'rgb(0, 0, 139)' },
  [-25]: { name: '菜品', color: 'rgb(220, 60, 0)' },
  [-7]: { name: '菜品', color: 'rgb(220, 60, 0)' },
  [-79]: { name: '水果', color: 'rgb(255, 20, 147)' },
  [-74]: { name: '种子', color: 'rgb(165, 42, 42)' },
  [-19]: { name: '化肥', color: 'rgb(112, 128, 144)' },
  [-21]: { name: '鱼饵', color: 'rgb(139, 0, 0)' },
  [-22]: { name: '钓具', color: 'rgb(0, 139, 139)' },
  [-24]: { name: '装饰', color: 'rgb(150, 80, 190)' },
  [-20]: { name: '垃圾', color: 'rgb(105, 105, 105)' },
  [-27]: { name: '工匠物品', color: 'rgb(0, 155, 111)' },
  [-26]: { name: '工匠物品', color: 'rgb(0, 155, 111)' },
  [-8]: { name: '制造品', color: 'rgb(148, 61, 40)' },
  [-18]: { name: '动物制品', color: 'rgb(255, 0, 100)' },
  [-14]: { name: '动物制品', color: 'rgb(255, 0, 100)' },
  [-6]: { name: '动物制品', color: 'rgb(255, 0, 100)' },
  [-5]: { name: '动物制品', color: 'rgb(255, 0, 100)' },
  [-80]: { name: '花', color: 'rgb(219, 54, 211)' },
  [-28]: { name: '怪物战利品', color: 'rgb(50, 10, 70)' },
  [-16]: { name: '资源', color: 'rgb(64, 102, 114)' },
  [-15]: { name: '资源', color: 'rgb(64, 102, 114)' },
  [-81]: { name: '采集品', color: 'rgb(10, 130, 50)' },
  [-102]: { name: '书', color: 'rgb(85, 47, 27)' },
  [-103]: { name: '技能书', color: 'rgb(122, 93, 39)' },
};

function hasEnchantment(enchantments: EnchantmentDto[], type: string): boolean {
  return enchantments.some((entry) => entry.type === type);
}

function enchantmentName(entry: EnchantmentDto): string {
  const template = ENCHANTMENT_NAMES[entry.type];
  if (template) {
    if (template.includes('{0}')) {
      const value = entry.type === 'CritPowerEnchantment' ? entry.level * 25 : entry.level;
      return template.replace('{0}', String(value));
    }
    return template;
  }
  return entry.type.replace(/Enchantment$/, '');
}

// 原版 MeleeWeapon.getItemLevel 的等级计算
function weaponItemLevel(item: TooltipSourceItem): number {
  const min = item.minDamage ?? 0;
  const max = item.maxDamage ?? 0;
  const speed = item.weaponSpeed ?? 0;
  const type = item.weaponType ?? 3;
  const addedDefense = item.addedDefense ?? 0;
  const addedPrecision = item.addedPrecision ?? 0;
  const critChance = item.critChance ?? 0.02;
  const critMultiplier = item.critMultiplier ?? 3;

  let num = 0;
  num += Math.trunc(Math.floor((max + min) / 2) * (1 + 0.03 * (Math.max(0, speed) + (type === 1 ? 15 : 0))));
  num += Math.trunc(addedPrecision / 2 + addedDefense + (critChance - 0.02) * 200 + (critMultiplier - 3) * 6);
  if (item.itemId === '2') {
    num += 20;
  } else if (item.itemId === '3') {
    num += 15;
  }
  num += addedDefense * 2;
  return Math.trunc(num / 7 + 1);
}

function weaponStats(item: TooltipSourceItem, enchantments: EnchantmentDto[]): TooltipStatLine[] {
  const stats: TooltipStatLine[] = [];
  const type = item.weaponType ?? 3;
  const min = item.minDamage ?? 0;
  const max = item.maxDamage ?? 0;
  const speed = item.weaponSpeed ?? 0;
  const addedDefense = item.addedDefense ?? 0;
  const critChance = item.critChance ?? 0.02;
  const critMultiplier = item.critMultiplier ?? 3;
  const knockback = item.knockback ?? 1;

  stats.push({
    icon: cursorIcon(120, 428),
    text: `${min}-${max} 伤害`,
    tone: hasEnchantment(enchantments, 'RubyEnchantment') ? 'accent' : 'normal',
  });

  const defaultSpeed = type === 2 ? -8 : 0;
  if (speed !== defaultSpeed) {
    const delta = type === 2 ? speed - -8 : speed;
    const sign = delta > 0 ? '+' : '';
    const danger = (type === 2 && speed < -8) || (type !== 2 && speed < 0);
    stats.push({
      icon: cursorIcon(130, 428),
      text: `${sign}${Math.trunc(delta / 2)} 速度`,
      tone: danger ? 'danger' : hasEnchantment(enchantments, 'EmeraldEnchantment') ? 'accent' : 'normal',
    });
  }

  if (addedDefense > 0) {
    stats.push({
      icon: cursorIcon(110, 428),
      text: `+${addedDefense} 防御`,
      tone: hasEnchantment(enchantments, 'TopazEnchantment') ? 'accent' : 'normal',
    });
  }

  let chance = critChance;
  if (type === 1) {
    chance = (chance + 0.005) * 1.12;
  }
  if (chance / 0.02 >= 1.1) {
    stats.push({
      icon: cursorIcon(40, 428),
      text: `+${Math.round((chance - 0.001) / 0.02)} 暴击率`,
      tone: hasEnchantment(enchantments, 'AquamarineEnchantment') ? 'accent' : 'normal',
    });
  }

  if ((critMultiplier - 3) / 0.02 >= 1) {
    stats.push({
      icon: cursorIcon(160, 428),
      text: `+${Math.trunc((critMultiplier - 3) / 0.02)} 暴击威力`,
      tone: hasEnchantment(enchantments, 'JadeEnchantment') ? 'accent' : 'normal',
    });
  }

  const defaultKnockback = type === 1 ? 0.5 : type === 2 ? 1.5 : 1;
  if (knockback !== defaultKnockback) {
    const diff = Math.ceil(Math.abs(knockback - defaultKnockback) * 10);
    const sign = diff > defaultKnockback ? '+' : '';
    stats.push({
      icon: cursorIcon(70, 428),
      text: `${sign}${diff} 重量`,
      tone: hasEnchantment(enchantments, 'AmethystEnchantment') ? 'accent' : 'normal',
    });
  }

  return stats;
}

// 原版 Tool/MeleeWeapon.drawTooltip 里的附魔与锻造信息
function weaponEnchantmentInfo(item: TooltipSourceItem, enchantments: EnchantmentDto[]): {
  forged: string | null;
  galaxyForged: string | null;
  diamondForge: string | null;
  lines: TooltipEnchantLine[];
} {
  const maxForges = 3;
  let forgeLevels = 0;
  let galaxyLevel = 0;
  for (const entry of enchantments) {
    if (FORGE_ENCHANTMENTS.has(entry.type)) {
      forgeLevels += entry.level;
    } else if (entry.type === 'GalaxySoulEnchantment') {
      galaxyLevel = Math.max(galaxyLevel, entry.level);
    }
  }

  const hasDiamond = hasEnchantment(enchantments, 'DiamondEnchantment');
  let forged: string | null = null;
  if (forgeLevels > 0) {
    forged = `已锻造${forgeLevels < maxForges && !hasDiamond ? ` (${forgeLevels}/${maxForges})` : ''}`;
  }

  let galaxyForged: string | null = null;
  if (galaxyLevel > 0) {
    galaxyForged = `银河之魂${galaxyLevel < 3 ? ` (${galaxyLevel}/3)` : ''}`;
  }

  let diamondForge: string | null = null;
  const last = enchantments[enchantments.length - 1];
  if (last && last.type === 'DiamondEnchantment') {
    diamondForge = `+${maxForges - forgeLevels} 个随机锻造效果`;
  }

  const lines: TooltipEnchantLine[] = [];
  for (const entry of enchantments) {
    if (HIDDEN_ENCHANTMENTS.has(entry.type)) {
      continue;
    }
    lines.push({
      text: enchantmentName(entry),
      secondary: SECONDARY_ENCHANTMENTS.has(entry.type),
    });
  }

  return { forged, galaxyForged, diamondForge, lines };
}

function formatBuffValue(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return `${rounded > 0 ? '+' : ''}${rounded}`;
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes > 0 && seconds > 0) {
    return `${minutes}分${seconds}秒`;
  }
  if (minutes > 0) {
    return `${minutes}分钟`;
  }
  return `${seconds}秒`;
}

// 食物恢复量与增益效果（原版 Object.staminaRecoveredOnConsumption 与 BuffEffects.ToLegacyAttributeFormat）
function foodInfo(
  item: TooltipSourceItem,
  quality: number,
  entry: ObjectDataEntry | null,
): { stats: TooltipStatLine[]; buffs: TooltipStatLine[]; buffDuration: string | null } {
  const stats: TooltipStatLine[] = [];
  const buffs: TooltipStatLine[] = [];
  let buffDuration: string | null = null;

  const edibility = item.edibility ?? entry?.Edibility ?? -300;
  if (edibility !== -300) {
    let stamina: number;
    if (item.itemId === '773') {
      stamina = 0;
    } else if (item.itemId === '434') {
      stamina = 999;
    } else {
      stamina = Math.ceil(edibility * 2.5) + quality * edibility;
    }

    let health: number;
    if (edibility < 0) {
      health = 0;
    } else if (item.itemId === '874') {
      health = Math.trunc(stamina * 0.68);
    } else if (item.itemId === '434' || item.itemId === '349') {
      health = 0;
    } else if (item.itemId === '773') {
      health = 999;
    } else {
      health = Math.trunc(stamina * 0.45);
    }

    if (stamina > 0) {
      stats.push({
        icon: cursorIcon(0, 428),
        text: stamina >= 999 ? '100%' : `+${stamina} 能量`,
      });
    }
    if (health > 0) {
      stats.push({
        icon: cursorIcon(0, 438),
        text: health >= 999 ? '100%' : `+${health} 生命值`,
      });
    }
  }

  // 原版提示中的增益行（顺序与图标位置对应 ItemHover_Buff0..11）
  const buffEntries = entry?.Buffs ?? [];
  let maxDuration = 0;
  for (const buff of buffEntries) {
    const attrs: BuffAttributesData | null | undefined = buff?.CustomAttributes;
    if (!attrs) {
      continue;
    }
    const rows: Array<[keyof BuffAttributesData, string, number]> = [
      ['FarmingLevel', '耕种', 10],
      ['FishingLevel', '钓鱼', 20],
      ['MiningLevel', '采矿', 30],
      ['LuckLevel', '运气', 50],
      ['ForagingLevel', '采集', 60],
      ['MaxStamina', '最大能量', 80],
      ['MagneticRadius', '磁性', 90],
      ['Speed', '速度', 100],
      ['Defense', '防御', 110],
      ['Attack', '攻击', 120],
    ];
    for (const [key, label, iconX] of rows) {
      const value = attrs[key];
      if (typeof value === 'number' && value !== 0) {
        buffs.push({ icon: cursorIcon(iconX, 428), text: `${formatBuffValue(value)} ${label}` });
      }
    }
    if (typeof buff.Duration === 'number' && buff.Duration > maxDuration && buff.Duration !== -2) {
      maxDuration = buff.Duration;
    }
  }
  if (maxDuration > 0) {
    buffDuration = formatDuration(maxDuration);
  }

  return { stats, buffs, buffDuration };
}

// 按原版提示组织物品的附加信息：分类、武器属性/附魔、食物恢复与增益
export function buildTooltipExtras(
  item: TooltipSourceItem,
  objects: Map<string, ObjectDataEntry> | null,
): TooltipExtras {
  const extras: TooltipExtras = {
    categoryName: '',
    categoryColor: null,
    forged: null,
    galaxyForged: null,
    stats: [],
    diamondForge: null,
    enchantments: [],
    buffs: [],
    buffDuration: null,
  };

  const enchantments = item.enchantments ?? [];

  if (WEAPON_TYPES.has(item.type)) {
    if (SCYTHE_IDS.has(item.itemId)) {
      extras.categoryName = '工具';
      return extras;
    }
    const type = item.weaponType ?? 3;
    extras.categoryName = `${weaponItemLevel(item)} 级${WEAPON_TYPE_NAMES[type] ?? '剑'}`;
    extras.stats = weaponStats(item, enchantments);
    const info = weaponEnchantmentInfo(item, enchantments);
    extras.forged = info.forged;
    extras.galaxyForged = info.galaxyForged;
    extras.diamondForge = info.diamondForge;
    extras.enchantments = info.lines;
    return extras;
  }

  if (TOOL_TYPES.has(item.type)) {
    extras.categoryName = '工具';
    const lines: TooltipEnchantLine[] = [];
    for (const entry of enchantments) {
      if (HIDDEN_ENCHANTMENTS.has(entry.type)) {
        continue;
      }
      lines.push({ text: enchantmentName(entry), secondary: SECONDARY_ENCHANTMENTS.has(entry.type) });
    }
    extras.enchantments = lines;
    return extras;
  }

  if (item.type === 'Ring') {
    extras.categoryName = '戒指';
    return extras;
  }
  if (item.type === 'Boots') {
    extras.categoryName = '鞋类';
    return extras;
  }
  if (item.type === 'Hat') {
    return extras;
  }
  if (item.type === 'Clothing' || item.type === 'Shirt' || item.type === 'Pants') {
    extras.categoryName = '服装';
    return extras;
  }

  // 普通物品（鱼、矿物、料理等）按原版分类显示副标题
  const category = item.category ?? 0;
  const info = CATEGORY_INFO[category];
  if (info) {
    extras.categoryName = info.name;
    extras.categoryColor = info.color;
  }

  const entry = objects?.get((item.itemId || '').toLowerCase()) ?? null;
  const food = foodInfo(item, item.quality, entry);
  extras.stats = food.stats;
  extras.buffs = food.buffs;
  extras.buffDuration = food.buffDuration;

  return extras;
}

// 兼容：供 ItemTooltip 使用的附魔图标资源
export const ENCHANTMENT_ICON = { sheet: CURSORS_2, sx: 127, sy: 35, sw: 10, sh: 10 };
export const SECONDARY_ENCHANTMENT_ICON = { sheet: CURSORS_1_6, sx: 502, sy: 430, sw: 10, sh: 10 };
export const CLOCK_ICON = { sheet: CURSORS, sx: 410, sy: 501, sw: 9, sh: 9 };
