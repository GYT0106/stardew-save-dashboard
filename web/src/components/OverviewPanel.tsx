import { useEffect, useMemo, useState } from 'react';
import { getOfficialProgress, type CollectionKey } from '../lib/collections';
import type { VillagerInfo } from '../lib/npc';
import { formatGold, formatPlaytime, heartsFromPoints, type FarmerData } from '../lib/save';
import { loadXnbJson } from '../lib/xnb';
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

export function OverviewPanel({
  farmer,
  editMode = false,
  onEditMoney,
  onEditFavorite,
}: {
  farmer: FarmerData;
  editMode?: boolean;
  onEditMoney?: () => void;
  onEditFavorite?: () => void;
}) {
  const stats: { label: string; value: string; edit?: 'money' | 'favorite'; onEdit?: () => void }[] = [
    { label: '当前金币', value: formatGold(farmer.money), edit: 'money', onEdit: onEditMoney },
    { label: '累计收入', value: formatGold(farmer.totalMoneyEarned) },
    { label: '游戏时长', value: formatPlaytime(farmer.playtimeMs) },
    { label: '农场名', value: farmer.farmName || '—' },
    { label: '最爱', value: farmer.favoriteThing || '—', edit: 'favorite', onEdit: onEditFavorite },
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
        {stats.map((stat) => {
          const editable = editMode && stat.edit && stat.onEdit;
          if (editable) {
            return (
              <button
                key={stat.label}
                type="button"
                className="stat stat-editable"
                onClick={stat.onEdit}
                title={`编辑${stat.label}`}
              >
                <div className="stat-label">
                  {stat.label}
                  <span className="edit-mark">✎</span>
                </div>
                <div className="stat-value">{stat.value}</div>
              </button>
            );
          }
          return (
            <div key={stat.label} className="stat">
              <div className="stat-label">{stat.label}</div>
              <div className="stat-value">{stat.value}</div>
            </div>
          );
        })}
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

export function CollectionPanel({
  farmer,
  onOpen,
}: {
  farmer: FarmerData;
  onOpen: (category: CollectionKey) => void;
}) {
  const progress = getOfficialProgress(farmer);
  const [officialMailCount, setOfficialMailCount] = useState<number | null>(null);

  // 官方收集页的信件只统计属于 Data/Mail 的信件
  useEffect(() => {
    let cancelled = false;
    setOfficialMailCount(null);
    void loadXnbJson<Record<string, string>>('Data/Mail.xnb')
      .then((mail) => {
        if (!cancelled) {
          setOfficialMailCount(
            farmer.mailReceived.filter((id) => Object.prototype.hasOwnProperty.call(mail, id)).length,
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setOfficialMailCount(farmer.mailReceived.length);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [farmer]);

  const rows: { label: string; value: string; key: CollectionKey }[] = [
    { label: '钓到的鱼', value: `${progress.fish.obtained} / ${progress.fish.total} 种`, key: 'fish' },
    { label: '出货作物', value: `${progress.shipped.obtained} / ${progress.shipped.total} 种`, key: 'shipped' },
    { label: '发现矿物', value: `${progress.minerals.obtained} / ${progress.minerals.total} 种`, key: 'minerals' },
    { label: '出土文物', value: `${progress.artifacts.obtained} / ${progress.artifacts.total} 种`, key: 'artifacts' },
    {
      label: '烹饪食谱',
      value: `${progress.cookingRecipes.obtained} / ${progress.cookingRecipes.total} 个`,
      key: 'cookingRecipes',
    },
    {
      label: '制作配方',
      value: `${progress.craftingRecipes.obtained} / ${progress.craftingRecipes.total} 个`,
      key: 'craftingRecipes',
    },
    {
      label: '成就',
      value: `${progress.achievements.obtained} / ${progress.achievements.total}`,
      key: 'achievements',
    },
    {
      label: '秘密笔记',
      value: `${progress.secretNotes.obtained} / ${progress.secretNotes.total} 张`,
      key: 'secretNotes',
    },
    { label: '经历事件', value: `${farmer.eventsSeen.length} 个`, key: 'events' },
    { label: '收到信件', value: `${officialMailCount ?? farmer.mailReceived.length} 封`, key: 'mail' },
    {
      label: '职业',
      value: `${progress.professions.obtained} / ${progress.professions.total} 个`,
      key: 'professions',
    },
    { label: '背包容量', value: `${farmer.maxItems} 格`, key: 'backpack' },
  ];

  return (
    <Panel title="收集与进度" extra="点击任意一项查看详情">
      <div className="stat-grid">
        {rows.map((row) => (
          <button
            key={row.key}
            type="button"
            className="stat stat-button"
            onClick={() => onOpen(row.key)}
            title={`查看${row.label}详情`}
          >
            <div className="stat-label">
              {row.label}
              <span className="stat-open">›</span>
            </div>
            <div className="stat-value">{row.value}</div>
          </button>
        ))}
      </div>
    </Panel>
  );
}
