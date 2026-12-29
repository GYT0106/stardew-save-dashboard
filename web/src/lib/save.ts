import { XMLParser } from 'fast-xml-parser';
import {
  anyList,
  asArray,
  asRecord,
  bool,
  color,
  intArrayDict,
  intDict,
  intList,
  keyValueItems,
  nestedIntDict,
  num,
  stringList,
  text,
  type Rgba,
} from './xml';
import { normalizeSeason, type GameDate } from './gameDate';
import { t } from './i18n';

type Node = Record<string, unknown> | string | number | boolean | null | undefined;

export interface ClothingItem {
  kind: 'hat' | 'shirt' | 'pants' | 'boots';
  name: string;
  itemId: string;
  parentSheetIndex: number;
  indexInTileSheet: number | null;
  indexInTileSheetFemale: number | null;
  dyeable: boolean;
  color: Rgba | null;
  isPrismatic: boolean;
  hairDrawType: number | null;
  ignoreHairstyleOffset: boolean;
  skipHairDraw: boolean;
  indexInColorSheet: number | null;
}

export interface FarmerAppearance {
  isMale: boolean;
  hair: number;
  skin: number;
  shoes: number;
  accessory: number;
  facialHair: number;
  hairColor: Rgba;
  pantsColor: Rgba;
  eyeColor: Rgba;
  hat: ClothingItem | null;
  shirt: ClothingItem | null;
  pants: ClothingItem | null;
  boots: ClothingItem | null;
}

export interface FriendshipInfo {
  points: number;
  status: string;
  giftsThisWeek: number;
  giftsToday: number;
  talkedToToday: boolean;
}

export interface QuestInfo {
  id: string;
  title: string;
  description: string;
  objective: string;
  type: string;
  daysLeft: number;
  moneyReward: number;
  target: string;
  accepted: boolean;
  completed: boolean;
  daily: boolean;
}

export interface FarmerData {
  name: string;
  farmName: string;
  favoriteThing: string;
  money: number;
  totalMoneyEarned: number;
  playtimeMs: number;
  date: GameDate;
  gameVersion: string;
  saveTime: number;
  spouse: string | null;
  daysMarried: number;
  houseUpgradeLevel: number;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  qiGems: number;
  clubCoins: number;
  deepestMineLevel: number;
  timesReachedMineBottom: number;
  trashCanLevel: number;
  catPerson: boolean;
  petType: string;
  petBreed: string;
  horseName: string;
  maxItems: number;
  skills: {
    farming: number;
    mining: number;
    combat: number;
    foraging: number;
    fishing: number;
    luck: number;
  };
  experience: number[];
  professions: number[];
  achievements: number[];
  appearance: FarmerAppearance;
  friendships: Record<string, FriendshipInfo>;
  stats: Record<string, Record<string, number>>;
  fishCaught: Record<string, number>;
  basicShipped: Record<string, number>;
  mineralsFound: Record<string, number>;
  archaeologyFound: Record<string, number>;
  recipesCooked: Record<string, number>;
  cookingRecipes: string[];
  craftingRecipes: string[];
  mailReceived: string[];
  eventsSeen: string[];
  secretNotesSeen: number[];
  songsHeard: string[];
  quests: QuestInfo[];
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
});

function isNil(node: Node): boolean {
  const record = asRecord(node);
  if (!record) {
    return node === null || node === undefined;
  }
  return record['@_xsi:nil'] === 'true' || record['@_nil'] === 'true';
}

function optionalNumber(node: Node): number | null {
  if (node === undefined || isNil(node)) {
    return null;
  }
  const parsed = Number(text(node));
  return Number.isFinite(parsed) ? parsed : null;
}

function parseClothing(node: Node, kind: ClothingItem['kind']): ClothingItem | null {
  if (node === undefined || isNil(node)) {
    return null;
  }

  const record = asRecord(node);
  if (!record) {
    return null;
  }

  return {
    kind,
    name: text(record.name as Node),
    itemId: text(record.itemId as Node),
    parentSheetIndex: num(record.parentSheetIndex as Node, 0),
    indexInTileSheet: optionalNumber(record.indexInTileSheet as Node),
    indexInTileSheetFemale: optionalNumber(record.indexInTileSheetFemale as Node),
    dyeable: bool(record.dyeable as Node, false),
    color: color(record.clothesColor as Node),
    isPrismatic: bool(record.isPrismatic as Node, false),
    hairDrawType: optionalNumber(record.hairDrawType as Node),
    ignoreHairstyleOffset: bool(record.ignoreHairstyleOffset as Node, false),
    skipHairDraw: bool(record.skipHairDraw as Node, false),
    indexInColorSheet: optionalNumber(record.indexInColorSheet as Node),
  };
}

function parseFriendships(node: Node): Record<string, FriendshipInfo> {
  const result: Record<string, FriendshipInfo> = {};

  for (const item of keyValueItems(node)) {
    const value = asRecord(item.value as Node);
    const friendship = value ? asRecord(value.Friendship as Node) : null;
    if (!friendship) {
      continue;
    }

    result[item.key] = {
      points: num(friendship.Points as Node, 0),
      status: text(friendship.Status as Node),
      giftsThisWeek: num(friendship.GiftsThisWeek as Node, 0),
      giftsToday: num(friendship.GiftsToday as Node, 0),
      talkedToToday: bool(friendship.TalkedToToday as Node, false),
    };
  }

  return result;
}

function parseQuests(node: Node): QuestInfo[] {
  const record = asRecord(node);
  if (!record) {
    return [];
  }

  return asArray(record.Quest as Node).map((quest) => {
    const item = asRecord(quest as Node) ?? {};
    return {
      id: text(item.id as Node),
      title: text((item._questTitle ?? item.questTitle) as Node),
      description: text((item._questDescription ?? item.questDescription) as Node),
      objective: text(item._currentObjective as Node),
      type: text(item['@_xsi:type'] as Node),
      daysLeft: num(item.daysLeft as Node, 0),
      moneyReward: num(item.moneyReward as Node, 0),
      target: text(item.target as Node),
      accepted: bool(item.accepted as Node, false),
      completed: bool(item.completed as Node, false),
      daily: bool(item.dailyQuest as Node, false),
    };
  });
}

function parseNameList(node: Node): string[] {
  const record = asRecord(node);
  if (!record) {
    return [];
  }

  if (record.item !== undefined) {
    return keyValueItems(node).map((item) => item.key);
  }

  return anyList(node);
}

export function parseFarmer(xml: string): FarmerData {
  const doc = parser.parse(xml) as Record<string, unknown>;
  const rootKey = Object.keys(doc).find((key) => !key.startsWith('?') && !key.startsWith('@_'));
  const root = (rootKey ? asRecord(doc[rootKey]) : null) ?? {};

  const isMaleNode = root.isMale as Node;
  const isMale =
    isMaleNode !== undefined && !isNil(isMaleNode)
      ? bool(isMaleNode, true)
      : text(root.gender as Node) !== 'Female';

  const statsNode = asRecord(root.stats as Node);
  const statsFlat = statsNode && statsNode.item !== undefined ? intDict(root.stats as Node) : {};

  return {
    name: text(root.name as Node),
    farmName: text(root.farmName as Node),
    favoriteThing: text(root.favoriteThing as Node),
    money: num(root.money as Node, 0),
    totalMoneyEarned: num(root.totalMoneyEarned as Node, 0),
    playtimeMs: num(root.millisecondsPlayed as Node, 0),
    date: {
      year: num(root.yearForSaveGame as Node, 1),
      season: normalizeSeason(text(root.seasonForSaveGame as Node)),
      day: num(root.dayOfMonthForSaveGame as Node, 1),
    },
    gameVersion: text(root.gameVersion as Node),
    saveTime: num(root.saveTime as Node, 0),
    spouse: text(root.spouse as Node) || null,
    daysMarried: num(root.daysMarried as Node, 0),
    houseUpgradeLevel: num(root.houseUpgradeLevel as Node, 0),
    health: num(root.health as Node, 0),
    maxHealth: num(root.maxHealth as Node, 0),
    stamina: num(root.stamina as Node, 0),
    maxStamina: num(root.maxStamina as Node, 0),
    qiGems: num(root.qiGems as Node, 0),
    clubCoins: num(root.clubCoins as Node, 0),
    deepestMineLevel: num(root.deepestMineLevel as Node, 0),
    timesReachedMineBottom: num(root.timesReachedMineBottom as Node, 0),
    trashCanLevel: num(root.trashCanLevel as Node, 0),
    catPerson: bool(root.catPerson as Node, false),
    petType: text(root.whichPetType as Node),
    petBreed: text(root.whichPetBreed as Node),
    horseName: text(root.horseName as Node),
    maxItems: num(root.maxItems as Node, 12),
    skills: {
      farming: num(root.farmingLevel as Node, 0),
      mining: num(root.miningLevel as Node, 0),
      combat: num(root.combatLevel as Node, 0),
      foraging: num(root.foragingLevel as Node, 0),
      fishing: num(root.fishingLevel as Node, 0),
      luck: num(root.luckLevel as Node, 0),
    },
    experience: intList(root.experiencePoints as Node),
    professions: intList(root.professions as Node),
    achievements: intList(root.achievements as Node),
    appearance: {
      isMale,
      hair: num(root.hair as Node, 0),
      skin: num(root.skin as Node, 0),
      shoes: num(root.shoes as Node, 0),
      accessory: num(root.accessory as Node, -1),
      facialHair: num(root.facialHair as Node, -1),
      hairColor: color(root.hairstyleColor as Node) ?? { r: 255, g: 255, b: 255, a: 255 },
      pantsColor: color(root.pantsColor as Node) ?? { r: 255, g: 255, b: 255, a: 255 },
      eyeColor: color(root.newEyeColor as Node) ?? { r: 92, g: 64, b: 50, a: 255 },
      hat: parseClothing(root.hat as Node, 'hat'),
      shirt: parseClothing(root.shirtItem as Node, 'shirt'),
      pants: parseClothing(root.pantsItem as Node, 'pants'),
      boots: parseClothing(root.boots as Node, 'boots'),
    },
    friendships: parseFriendships(root.friendshipData as Node),
    stats: { ...nestedIntDict(root.stats as Node), ...(Object.keys(statsFlat).length > 0 ? { __flat: statsFlat } : {}) },
    fishCaught: intArrayDict(root.fishCaught as Node),
    basicShipped: intDict(root.basicShipped as Node),
    mineralsFound: intDict(root.mineralsFound as Node),
    archaeologyFound: intArrayDict(root.archaeologyFound as Node),
    recipesCooked: intDict(root.recipesCooked as Node),
    cookingRecipes: parseNameList(root.cookingRecipes as Node),
    craftingRecipes: parseNameList(root.craftingRecipes as Node),
    mailReceived: anyList(root.mailReceived as Node),
    eventsSeen: anyList(root.eventsSeen as Node),
    secretNotesSeen: intList(root.secretNotesSeen as Node),
    songsHeard: stringList(root.songsHeard as Node),
    quests: parseQuests(root.questLog as Node),
  };
}

export function heartsFromPoints(points: number): number {
  return Math.max(0, Math.min(10, Math.floor(points / 250)));
}

export function formatPlaytime(ms: number): string {
  const totalMinutes = Math.floor(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) {
    return t(`${minutes} 分钟`, `${minutes}m`);
  }
  return t(`${hours} 小时 ${minutes} 分`, `${hours}h ${minutes}m`);
}

export function formatGold(value: number): string {
  return `${Math.round(value).toLocaleString('en-US')} g`;
}
