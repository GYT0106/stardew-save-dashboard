import { t } from './i18n';

// 游戏地点键 -> 中文 / 英文显示名
const LOCATION_NAMES: Record<string, { zh: string; en: string }> = {
  Farm: { zh: '农场', en: 'Farm' },
  FarmHouse: { zh: '农舍', en: 'Farmhouse' },
  Shed: { zh: '棚屋', en: 'Shed' },
  Coop: { zh: '鸡舍', en: 'Coop' },
  Barn: { zh: '畜棚', en: 'Barn' },
  AnimalHouse: { zh: '畜棚/鸡舍', en: 'Barn/Coop' },
  SlimeHutch: { zh: '史莱姆屋', en: 'Slime Hutch' },
  Cellar: { zh: '地下室', en: 'Cellar' },
  Greenhouse: { zh: '温室', en: 'Greenhouse' },
  FarmCave: { zh: '农场山洞', en: 'Farm Cave' },
  SeedShop: { zh: '皮埃尔的杂货店', en: "Pierre's General Store" },
  HaleyHouse: { zh: '海莉与艾米丽家', en: "Haley and Emily's House" },
  AlexHouse: { zh: '亚历克斯家', en: "Alex's House" },
  SamHouse: { zh: '山姆家', en: "Sam's House" },
  SebastianHouse: { zh: '塞巴斯蒂安家', en: "Sebastian's House" },
  ElliottHouse: { zh: '艾利奥特小屋', en: "Elliott's Cabin" },
  LeahHouse: { zh: '莉亚小屋', en: "Leah's Cottage" },
  HarveyRoom: { zh: '哈维的诊所', en: "Harvey's Clinic" },
  Town: { zh: '鹈鹕镇', en: 'Pelican Town' },
  Mountain: { zh: '山区', en: 'The Mountain' },
  Trailer: { zh: '拖车', en: 'Trailer' },
  Saloon: { zh: '星之果实餐吧', en: 'The Stardrop Saloon' },
  Beach: { zh: '海滩', en: 'Beach' },
  Forest: { zh: '森林', en: 'Forest' },
  Woods: { zh: '树林', en: 'Woods' },
  BusStop: { zh: '巴士站', en: 'Bus Stop' },
  Railroad: { zh: '铁路', en: 'Railroad' },
  Mine: { zh: '矿井', en: 'The Mines' },
  MineShaft: { zh: '矿井', en: 'The Mines' },
  SkullCave: { zh: '骷髅洞穴', en: 'Skull Cavern' },
  Hospital: { zh: '哈维的诊所', en: "Harvey's Clinic" },
  Library: { zh: '图书馆', en: 'Library' },
  ArchaeologyHouse: { zh: '博物馆', en: 'Museum' },
  CommunityCenter: { zh: '社区中心', en: 'Community Center' },
  JojaMart: { zh: 'Joja 超市', en: 'JojaMart' },
  Blacksmith: { zh: '铁匠铺', en: 'Blacksmith' },
  FishShop: { zh: '鱼店', en: 'Fish Shop' },
  AnimalShop: { zh: '玛妮的牧场', en: "Marnie's Ranch" },
  ScienceHouse: { zh: '罗宾家', en: "Robin's House" },
  Carpenter: { zh: '木匠铺', en: "Carpenter's Shop" },
  BathHouse: { zh: '澡堂', en: 'Bath House' },
  Club: { zh: '赌场', en: 'Casino' },
  Manor: { zh: '庄园', en: 'Manor' },
  Sewer: { zh: '下水道', en: 'Sewers' },
  BugLand: { zh: '虫穴', en: 'Bug Land' },
  Summit: { zh: '山顶', en: 'Summit' },
  WizardHouse: { zh: '法师塔', en: "Wizard's Tower" },
  Tent: { zh: '帐篷', en: 'Tent' },
  AdventureGuild: { zh: '冒险者公会', en: "Adventurer's Guild" },
  Desert: { zh: '沙漠', en: 'Desert' },
  IslandWest: { zh: '姜岛西部', en: 'Ginger Island West' },
  IslandEast: { zh: '姜岛东部', en: 'Ginger Island East' },
  IslandNorth: { zh: '姜岛北部', en: 'Ginger Island North' },
  IslandSouth: { zh: '姜岛南部', en: 'Ginger Island South' },
  IslandHut: { zh: '姜岛小屋', en: 'Ginger Island Hut' },
  IslandShrine: { zh: '姜岛神庙', en: 'Ginger Island Shrine' },
  IslandSouthEast: { zh: '姜岛东南', en: 'Ginger Island Southeast' },
  IslandSouthEastCave: { zh: '姜岛东南洞穴', en: 'Ginger Island Southeast Cave' },
  VolcanoDungeon: { zh: '火山', en: 'Volcano Dungeon' },
  Caldera: { zh: '火山口', en: 'Volcano Caldera' },
  Submarine: { zh: '潜艇', en: 'Submarine' },
  BoatTunnel: { zh: '船隧道', en: 'Boat Tunnel' },
  Sunroom: { zh: '阳光房', en: 'Sunroom' },
  LeoTreeHouse: { zh: '利奥的树屋', en: "Leo's Treehouse" },
  QiNutRoom: { zh: '齐先生小屋', en: "Mr. Qi's Room" },
  Backwoods: { zh: '后山', en: 'Backwoods' },
};

export function locationLabel(name: string): string {
  const entry = LOCATION_NAMES[name];
  return entry ? t(entry.zh, entry.en) : name;
}

const BEHAVIOR_LABELS: Record<string, { zh: string; en: string }> = {
  sleep: { zh: '睡觉', en: 'Sleeping' },
  sit_down: { zh: '坐下', en: 'Sitting' },
  read: { zh: '看书', en: 'Reading' },
  dishes: { zh: '洗碗', en: 'Washing dishes' },
  flute: { zh: '吹笛子', en: 'Playing flute' },
  dance: { zh: '跳舞', en: 'Dancing' },
  play: { zh: '玩耍', en: 'Playing' },
  work: { zh: '工作', en: 'Working' },
  eat: { zh: '吃东西', en: 'Eating' },
  drink: { zh: '喝酒', en: 'Drinking' },
  stand: { zh: '站着', en: 'Standing' },
  walk: { zh: '散步', en: 'Walking' },
  guitar: { zh: '弹吉他', en: 'Playing guitar' },
  write: { zh: '写东西', en: 'Writing' },
  cook: { zh: '做饭', en: 'Cooking' },
  clean: { zh: '打扫', en: 'Cleaning' },
  shop: { zh: '看店', en: 'Shopkeeping' },
  tend: { zh: '照料', en: 'Tending' },
  fish: { zh: '钓鱼', en: 'Fishing' },
  swim: { zh: '游泳', en: 'Swimming' },
};

export function behaviorLabel(behavior: string | null, npcName: string): string | null {
  if (!behavior) {
    return null;
  }

  const lower = behavior.toLowerCase();
  const prefix = `${npcName.toLowerCase()}_`;
  const suffix = lower.startsWith(prefix) ? lower.slice(prefix.length) : lower;

  const entry = BEHAVIOR_LABELS[suffix];
  return entry ? t(entry.zh, entry.en) : behavior;
}

export function facingLabel(facing: number): string {
  switch (facing) {
    case 0:
      return t('上', 'up');
    case 1:
      return t('右', 'right');
    case 2:
      return t('下', 'down');
    case 3:
      return t('左', 'left');
    default:
      return t('下', 'down');
  }
}
