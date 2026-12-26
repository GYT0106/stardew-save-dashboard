import { useMemo } from 'react';
import type { VillagerInfo } from '../lib/npc';
import { formatGold, formatPlaytime, heartsFromPoints, type FarmerData } from '../lib/save';
import { Panel } from './Panel';
import { Portrait } from './Portrait';

const SKILL_LABELS: { key: keyof FarmerData['skills']; label: string }[] = [
  { key: 'farming', label: '耕种' },
  { key: 'mining', label: '采矿' },
  { key: 'combat', label: '战斗' },
  { key: 'foraging', label: '采集' },
  { key: 'fishing', label: '钓鱼' },
  { key: 'luck', label: '幸运' },
];

const HOUSE_LEVELS = ['初始小屋', '厨房', '育儿房', '地下室'];

export function OverviewPanel({ farmer }: { farmer: FarmerData }) {
  const stats = [
    { label: '当前金币', value: formatGold(farmer.money) },
    { label: '累计收入', value: formatGold(farmer.totalMoneyEarned) },
    { label: '游戏时长', value: formatPlaytime(farmer.playtimeMs) },
    { label: '农场名', value: farmer.farmName || '—' },
    { label: '最爱的食物', value: farmer.favoriteThing || '—' },
    { label: '配偶', value: farmer.spouse ?? '未婚' },
    { label: '房屋等级', value: HOUSE_LEVELS[farmer.houseUpgradeLevel] ?? `等级 ${farmer.houseUpgradeLevel}` },
    { label: '矿洞最深', value: `${farmer.deepestMineLevel} 层` },
    { label: '齐钻', value: `${farmer.qiGems}` },
    { label: '垃圾桶等级', value: `${farmer.trashCanLevel}` },
    { label: '宠物', value: farmer.catPerson ? '猫' : '狗' },
    { label: '马', value: farmer.horseName || '—' },
  ];

  return (
    <Panel title="农场概览" extra={`游戏版本 ${farmer.gameVersion || '未知'}`}>
      <div className="stat-grid">
        {stats.map((stat) => (
          <div key={stat.label} className="stat">
            <div className="stat-label">{stat.label}</div>
            <div className="stat-value">{stat.value}</div>
          </div>
        ))}
      </div>

      <div className="skill-row">
        {SKILL_LABELS.map((skill) => (
          <div key={skill.key} className="skill">
            <span>{skill.label}</span>
            <b>{farmer.skills[skill.key]}</b>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function QuestsPanel({ farmer }: { farmer: FarmerData }) {
  const quests = useMemo(
    () => farmer.quests.filter((quest) => !quest.completed),
    [farmer.quests],
  );

  return (
    <Panel title="任务日志" extra={`${quests.length} 个未完成`}>
      {quests.length === 0 ? (
        <p className="empty">当前没有进行中的任务</p>
      ) : (
        <ul className="list scroll">
          {quests.map((quest, index) => (
            <li key={`${quest.title}-${index}`} className="list-item">
              <div className="list-item-main">
                <span className="list-item-title">{quest.title || '未命名任务'}</span>
                <span className="list-item-sub">{quest.objective || quest.description}</span>
              </div>
              <span className="badge">
                {quest.daily ? '每日' : quest.daysLeft > 0 ? `剩 ${quest.daysLeft} 天` : '长期'}
              </span>
              {quest.moneyReward > 0 ? <span className="badge">{quest.moneyReward} g</span> : null}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function FriendsPanel({ farmer, villagers }: { farmer: FarmerData; villagers: VillagerInfo[] }) {
  const rows = useMemo(() => {
    const nameMap = new Map(villagers.map((villager) => [villager.name, villager]));

    return Object.entries(farmer.friendships)
      .map(([name, info]) => ({
        name,
        displayName: nameMap.get(name)?.displayName ?? name,
        points: info.points,
        hearts: heartsFromPoints(info.points),
        status: info.status,
        talkedToToday: info.talkedToToday,
        giftsThisWeek: info.giftsThisWeek,
      }))
      .sort((a, b) => b.points - a.points);
  }, [farmer.friendships, villagers]);

  return (
    <Panel title="村民好感" extra={`${rows.length} 位村民`}>
      <ul className="list scroll">
        {rows.map((row) => (
          <li key={row.name} className="list-item">
            <Portrait name={row.name} size={40} />
            <div className="list-item-main">
              <span className="list-item-title">{row.displayName}</span>
              <span className="list-item-sub">
                <span className="hearts">
                  {'♥'.repeat(row.hearts)}
                  {'♡'.repeat(Math.max(0, 10 - row.hearts))}
                </span>
                {' · '}
                {row.points} 点
                {row.talkedToToday ? ' · 今天已交谈' : ''}
                {row.giftsThisWeek > 0 ? ` · 本周送礼 ${row.giftsThisWeek}` : ''}
              </span>
            </div>
            <span className="badge">{row.status}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function CollectionPanel({ farmer }: { farmer: FarmerData }) {
  const sum = (record: Record<string, number>): number =>
    Object.values(record).reduce((total, value) => total + value, 0);

  const rows = [
    { label: '钓到的鱼', value: `${Object.keys(farmer.fishCaught).length} 种 / ${sum(farmer.fishCaught)} 条` },
    { label: '出货作物', value: `${Object.keys(farmer.basicShipped).length} 种 / ${sum(farmer.basicShipped)} 个` },
    { label: '发现矿物', value: `${Object.keys(farmer.mineralsFound).length} 种` },
    { label: '出土文物', value: `${Object.keys(farmer.archaeologyFound).length} 种` },
    { label: '烹饪食谱', value: `${farmer.cookingRecipes.length} 个` },
    { label: '制作配方', value: `${farmer.craftingRecipes.length} 个` },
    { label: '成就', value: `${farmer.achievements.length} / 49` },
    { label: '秘密笔记', value: `${farmer.secretNotesSeen.length} / 25` },
    { label: '经历事件', value: `${farmer.eventsSeen.length} 个` },
    { label: '收到信件', value: `${farmer.mailReceived.length} 封` },
    { label: '职业', value: `${farmer.professions.length} 个` },
    { label: '背包容量', value: `${farmer.maxItems} 格` },
  ];

  return (
    <Panel title="收集与进度" extra="统计自当前存档">
      <div className="stat-grid">
        {rows.map((row) => (
          <div key={row.label} className="stat">
            <div className="stat-label">{row.label}</div>
            <div className="stat-value">{row.value}</div>
          </div>
        ))}
      </div>
    </Panel>
  );
}
