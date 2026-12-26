import { loadXnbJson } from './xnb';

// 游戏本地化文本缺失或名称不一致的物品，用官方中文名补齐
const OVERRIDES: Record<string, string> = {
  'Basilisk Paw': '蛇怪之爪',
  'Book of Mysteries': '谜之书',
  'Combat Quarterly': '战斗季刊',
  'Dwarvish Safety Manual': '矮人安全手册',
  'Fairy Box': '仙灵宝盒',
  'Frog Egg': '青蛙蛋',
  'Jack Be Nimble Jack Be Thick': '身轻如燕，身强体壮',
  'Jewels of the Sea': '海之宝石',
  'Large Goat Milk': '大瓶羊奶',
  'Mining Monthly': '采矿月刊',
  'Monster Compendium': '怪物图鉴',
  'Parrot Egg': '鹦鹉蛋',
  'Piña Colada': '椰林飘香',
  'Price Catalogue': '价格目录',
  'Stardew Valley Almanac': '星露谷年鉴',
  'Strange Doll (green)': '诡异玩偶（绿）',
  'Strange Doll (yellow)': '诡异玩偶（黄）',
  "The Alleyway Buffet": '小巷自助餐',
  "The Art O' Crabbing": '捕蟹秘籍',
  "Woodcutter's Weekly": '樵夫周刊',
  "Woody's Secret": '伍迪的秘密',
  'Sturgeon Roe': '鲟鱼籽',
};

let cache: Promise<Record<string, string>> | null = null;

export function loadItemNames(): Promise<Record<string, string>> {
  if (!cache) {
    cache = (async () => {
      const sources = await Promise.all([
        loadXnbJson<Record<string, string>>('Strings/Objects.zh-CN.xnb').catch(() => ({}) as Record<string, string>),
        loadXnbJson<Record<string, string>>('Strings/BigCraftables.zh-CN.xnb').catch(
          () => ({}) as Record<string, string>,
        ),
        loadXnbJson<Record<string, string>>('Strings/Weapons.zh-CN.xnb').catch(() => ({}) as Record<string, string>),
        loadXnbJson<Record<string, string>>('Strings/Tools.zh-CN.xnb').catch(() => ({}) as Record<string, string>),
      ]);

      const merged: Record<string, string> = {};
      for (const source of sources) {
        Object.assign(merged, source);
      }
      return merged;
    })();
    cache.catch(() => {
      cache = null;
    });
  }
  return cache;
}

export function normalizeItemKey(raw: string): string {
  const ascii = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return `${ascii.replace(/[^A-Za-z0-9]/g, '')}_Name`;
}

export function translateItemName(raw: string, dict: Record<string, string>): string {
  const override = OVERRIDES[raw];
  if (override) {
    return override;
  }
  const translated = dict[normalizeItemKey(raw)];
  return translated && translated.trim().length > 0 ? translated : raw;
}

export function translateItemDescription(raw: string, dict: Record<string, string>): string {
  const key = normalizeItemKey(raw).replace(/_Name$/, '_Description');
  const translated = dict[key];
  return translated && translated.trim().length > 0 ? translated : '';
}
