const LOCATION_NAMES: Record<string, string> = {
  Farm: '农场',
  FarmHouse: '农舍',
  Shed: '棚屋',
  Coop: '鸡舍',
  Barn: '畜棚',
  AnimalHouse: '畜棚/鸡舍',
  SlimeHutch: '史莱姆屋',
  Cellar: '地下室',
  Greenhouse: '温室',
  FarmCave: '农场山洞',
  SeedShop: '皮埃尔的杂货店',
  HaleyHouse: '海莉与艾米丽家',
  AlexHouse: '亚历克斯家',
  SamHouse: '山姆家',
  SebastianHouse: '塞巴斯蒂安家',
  ElliottHouse: '艾利奥特小屋',
  LeahHouse: '莉亚小屋',
  HarveyRoom: '哈维的诊所',
  Town: '鹈鹕镇',
  Mountain: '山区',
  Trailer: '拖车',
  Saloon: '星之果实餐吧',
  Beach: '海滩',
  Forest: '森林',
  Woods: '树林',
  BusStop: '巴士站',
  Railroad: '铁路',
  Mine: '矿井',
  MineShaft: '矿井',
  SkullCave: '骷髅洞穴',
  Hospital: '哈维的诊所',
  Library: '图书馆',
  ArchaeologyHouse: '博物馆',
  CommunityCenter: '社区中心',
  JojaMart: 'Joja 超市',
  Blacksmith: '铁匠铺',
  FishShop: '鱼店',
  AnimalShop: '玛妮的牧场',
  ScienceHouse: '罗宾家',
  Carpenter: '木匠铺',
  BathHouse: '澡堂',
  Club: '赌场',
  Manor: '庄园',
  Sewer: '下水道',
  BugLand: '虫穴',
  Summit: '山顶',
  WizardHouse: '法师塔',
  Tent: '帐篷',
  AdventureGuild: '冒险者公会',
  Desert: '沙漠',
  IslandWest: '姜岛西部',
  IslandEast: '姜岛东部',
  IslandNorth: '姜岛北部',
  IslandSouth: '姜岛南部',
  IslandHut: '姜岛小屋',
  IslandShrine: '姜岛神庙',
  IslandSouthEast: '姜岛东南',
  IslandSouthEastCave: '姜岛东南洞穴',
  VolcanoDungeon: '火山',
  Caldera: '火山口',
  Submarine: '潜艇',
  BoatTunnel: '船隧道',
  Sunroom: '阳光房',
  LeoTreeHouse: '利奥的树屋',
  QiNutRoom: '齐先生小屋',
  Backwoods: '后山',
};

export function locationLabel(name: string): string {
  return LOCATION_NAMES[name] ?? name;
}

const BEHAVIOR_LABELS: Record<string, string> = {
  sleep: '睡觉',
  sit_down: '坐下',
  read: '看书',
  dishes: '洗碗',
  flute: '吹笛子',
  dance: '跳舞',
  play: '玩耍',
  work: '工作',
  eat: '吃东西',
  drink: '喝酒',
  stand: '站着',
  walk: '散步',
  guitar: '弹吉他',
  write: '写东西',
  cook: '做饭',
  clean: '打扫',
  shop: '看店',
  tend: '照料',
  fish: '钓鱼',
  swim: '游泳',
};

export function behaviorLabel(behavior: string | null, npcName: string): string | null {
  if (!behavior) {
    return null;
  }

  const lower = behavior.toLowerCase();
  const prefix = `${npcName.toLowerCase()}_`;
  const suffix = lower.startsWith(prefix) ? lower.slice(prefix.length) : lower;

  return BEHAVIOR_LABELS[suffix] ?? behavior;
}

export function facingLabel(facing: number): string {
  switch (facing) {
    case 0:
      return '上';
    case 1:
      return '右';
    case 2:
      return '下';
    case 3:
      return '左';
    default:
      return '下';
  }
}
