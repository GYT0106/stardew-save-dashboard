import { useEffect, useMemo, useState } from 'react';
import { getOfficialProgress, type CollectionKey } from '../lib/collections';
import { buildGiftSections, type GiftProfile } from '../lib/giftTastes';
import { t } from '../lib/i18n';
import { loadNpcGiftData, type NpcGiftData, type VillagerInfo } from '../lib/npc';
import { isUsableQuestField, loadQuestData, type QuestText } from '../lib/quests';
import { formatGold, formatPlaytime, heartsFromPoints, type FarmerData, type QuestInfo } from '../lib/save';
import { loadXnbJson } from '../lib/xnb';
import { GiftTooltipPortal, type GiftHoverState } from './GiftTip';
import { Panel } from './Panel';
import { Portrait } from './Portrait';

const SKILL_LABELS: { key: keyof FarmerData['skills']; zh: string; en: string }[] = [
  { key: 'farming', zh: '耕种', en: 'Farming' },
  { key: 'mining', zh: '采矿', en: 'Mining' },
  { key: 'combat', zh: '战斗', en: 'Combat' },
  { key: 'foraging', zh: '采集', en: 'Foraging' },
  { key: 'fishing', zh: '钓鱼', en: 'Fishing' },
  { key: 'luck', zh: '幸运', en: 'Luck' },
];

const HOUSE_LEVELS_ZH = ['初始小屋', '厨房', '育儿房', '地下室'];
const HOUSE_LEVELS_EN = ['Starter Cabin', 'Kitchen', 'Nursery', 'Cellar'];

function friendshipStatusLabel(status: string): string {
  switch (status) {
    case 'Friendly':
      return t('友好', 'Friendly');
    case 'Dating':
      return t('恋爱', 'Dating');
    case 'Engaged':
      return t('订婚', 'Engaged');
    case 'Married':
      return t('已婚', 'Married');
    case 'Divorced':
      return t('离婚', 'Divorced');
    default:
      return status;
  }
}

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
  const houseLevel =
    (t(HOUSE_LEVELS_ZH[farmer.houseUpgradeLevel] ?? '', HOUSE_LEVELS_EN[farmer.houseUpgradeLevel] ?? '') ||
      t(`等级 ${farmer.houseUpgradeLevel}`, `Level ${farmer.houseUpgradeLevel}`));

  const stats: { label: string; value: string; edit?: 'money' | 'favorite'; onEdit?: () => void }[] = [
    { label: t('当前金币', 'Current Gold'), value: formatGold(farmer.money), edit: 'money', onEdit: onEditMoney },
    { label: t('累计收入', 'Total Earned'), value: formatGold(farmer.totalMoneyEarned) },
    { label: t('游戏时长', 'Playtime'), value: formatPlaytime(farmer.playtimeMs) },
    { label: t('农场名', 'Farm Name'), value: farmer.farmName || '—' },
    { label: t('最爱', 'Favorite Thing'), value: farmer.favoriteThing || '—', edit: 'favorite', onEdit: onEditFavorite },
    { label: t('配偶', 'Spouse'), value: farmer.spouse ?? t('未婚', 'Single') },
    { label: t('房屋等级', 'House Level'), value: houseLevel },
    { label: t('矿洞最深', 'Deepest Mine'), value: t(`${farmer.deepestMineLevel} 层`, `Floor ${farmer.deepestMineLevel}`) },
    { label: t('齐钻', 'Qi Gems'), value: `${farmer.qiGems}` },
    { label: t('垃圾桶等级', 'Trash Can Level'), value: `${farmer.trashCanLevel}` },
    { label: t('宠物', 'Pet'), value: farmer.catPerson ? t('猫', 'Cat') : t('狗', 'Dog') },
    { label: t('马', 'Horse'), value: farmer.horseName || '—' },
  ];

  return (
    <Panel
      title={t('农场概览', 'Farm Overview')}
      extra={t(`游戏版本 ${farmer.gameVersion || '未知'}`, `Game Version ${farmer.gameVersion || 'Unknown'}`)}
    >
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
                title={t(`编辑${stat.label}`, `Edit ${stat.label}`)}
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
            <span>{t(skill.zh, skill.en)}</span>
            <b>{farmer.skills[skill.key]}</b>
          </div>
        ))}
      </div>
    </Panel>
  );
}

// 任务标题/描述/目标优先使用当前语言的官方任务文本（Data/Quests.xnb），缺失时回退存档内文本
function resolveQuestDisplay(quest: QuestInfo, texts: Map<string, QuestText> | null): { title: string; detail: string } {
  const localized = quest.id ? texts?.get(quest.id) : undefined;
  const title = (localized && isUsableQuestField(localized.title) ? localized.title : quest.title) || t('未命名任务', 'Untitled Quest');
  const description = localized && isUsableQuestField(localized.description) ? localized.description : quest.description;

  let objective = localized && isUsableQuestField(localized.objective) ? localized.objective : '';
  if (!objective) {
    const progress = /(\d+)\s*\/\s*(\d+)/.exec(quest.objective ?? '');
    if (progress && localized) {
      objective = t(
        `已和 ${progress[1]}/${progress[2]} 的人打过招呼`,
        `${progress[1]}/${progress[2]} people greeted`,
      );
    } else if (quest.objective && !/[\u4e00-\u9fff]/.test(quest.objective)) {
      objective = quest.objective;
    }
  }

  return { title, detail: objective || description };
}

export function QuestsPanel({ farmer }: { farmer: FarmerData }) {
  const quests = useMemo(
    () => farmer.quests.filter((quest) => !quest.completed),
    [farmer.quests],
  );
  const [questTexts, setQuestTexts] = useState<Map<string, QuestText> | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadQuestData().then((map) => {
      if (!cancelled) {
        setQuestTexts(map);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Panel title={t('任务日志', 'Quest Log')} extra={t(`${quests.length} 个未完成`, `${quests.length} active`)}>
      {quests.length === 0 ? (
        <p className="empty">{t('当前没有进行中的任务', 'No active quests')}</p>
      ) : (
        <ul className="list scroll">
          {quests.map((quest, index) => {
            const display = resolveQuestDisplay(quest, questTexts);
            return (
              <li key={`${quest.id}-${index}`} className="list-item">
                <div className="list-item-main">
                  <span className="list-item-title">{display.title}</span>
                  <span className="list-item-sub">{display.detail}</span>
                </div>
                <span className="badge">
                  {quest.daily
                    ? t('每日', 'Daily')
                    : quest.daysLeft > 0
                      ? t(`剩 ${quest.daysLeft} 天`, `${quest.daysLeft} days left`)
                      : t('长期', 'Long-term')}
                </span>
                {quest.moneyReward > 0 ? <span className="badge">{quest.moneyReward} g</span> : null}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

export function FriendsPanel({ farmer, villagers }: { farmer: FarmerData; villagers: VillagerInfo[] }) {
  const [modGifts, setModGifts] = useState<Map<string, NpcGiftData> | null>(null);
  const [giftHover, setGiftHover] = useState<GiftHoverState | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadNpcGiftData()
      .then((map) => {
        if (!cancelled) {
          setModGifts(map);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setModGifts(new Map());
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const rows = useMemo(() => {
    const nameMap = new Map(villagers.map((villager) => [villager.name, villager]));

    return Object.entries(farmer.friendships)
      .map(([name, info]) => {
        const villager = nameMap.get(name);
        const modGift = modGifts?.get(name.toLowerCase());
        const profile: GiftProfile | null = villager
          ? {
              loves: villager.loves,
              likes: villager.likes,
              neutrals: villager.neutrals,
              universalLikes: villager.universalLikes,
            }
          : (modGift ?? null);
        return {
          name,
          displayName: villager?.displayName ?? name,
          points: info.points,
          hearts: heartsFromPoints(info.points),
          status: info.status,
          talkedToToday: info.talkedToToday,
          giftsThisWeek: info.giftsThisWeek,
          profile,
        };
      })
      .sort((a, b) => b.points - a.points);
  }, [farmer.friendships, villagers, modGifts]);

  const handleGiftHover = (
    row: (typeof rows)[number],
    x: number,
    y: number,
  ): void => {
    setGiftHover({
      displayName: row.displayName,
      sections: row.profile ? buildGiftSections(row.profile) : [],
      x,
      y,
    });
  };

  return (
    <Panel title={t('村民好感', 'Villager Friendships')} extra={t(`${rows.length} 位村民`, `${rows.length} villagers`)}>
      <ul className="list scroll">
        {rows.map((row) => (
          <li key={row.name} className="list-item">
            <span
              className="portrait-wrap"
              tabIndex={0}
              onMouseEnter={(event) => handleGiftHover(row, event.clientX, event.clientY)}
              onMouseMove={(event) => handleGiftHover(row, event.clientX, event.clientY)}
              onMouseLeave={() => setGiftHover(null)}
            >
              <Portrait name={row.name} size={40} />
            </span>
            <div className="list-item-main">
              <span className="list-item-title">{row.displayName}</span>
              <span className="list-item-sub">
                <span className="hearts">
                  {'♥'.repeat(row.hearts)}
                  {'♡'.repeat(Math.max(0, 10 - row.hearts))}
                </span>
                {' · '}
                {t(`${row.points} 点`, `${row.points} pts`)}
                {row.talkedToToday ? t(' · 今天已交谈', ' · Talked today') : ''}
                {row.giftsThisWeek > 0 ? t(` · 本周送礼 ${row.giftsThisWeek}`, ` · Gifts this week: ${row.giftsThisWeek}`) : ''}
              </span>
            </div>
            <span className="badge">{friendshipStatusLabel(row.status)}</span>
          </li>
        ))}
      </ul>
      <GiftTooltipPortal hover={giftHover} />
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

  const count = (obtained: number, total: number, zhUnit: string, enUnit: string): string =>
    t(`${obtained} / ${total} ${zhUnit}`, `${obtained} / ${total} ${enUnit}`);

  const rows: { label: string; value: string; key: CollectionKey }[] = [
    { label: t('钓到的鱼', 'Fish Caught'), value: count(progress.fish.obtained, progress.fish.total, '种', 'species'), key: 'fish' },
    { label: t('出货作物', 'Items Shipped'), value: count(progress.shipped.obtained, progress.shipped.total, '种', 'items'), key: 'shipped' },
    { label: t('发现矿物', 'Minerals Found'), value: count(progress.minerals.obtained, progress.minerals.total, '种', 'minerals'), key: 'minerals' },
    { label: t('出土文物', 'Artifacts Found'), value: count(progress.artifacts.obtained, progress.artifacts.total, '种', 'artifacts'), key: 'artifacts' },
    {
      label: t('烹饪食谱', 'Cooking Recipes'),
      value: count(progress.cookingRecipes.obtained, progress.cookingRecipes.total, '个', 'recipes'),
      key: 'cookingRecipes',
    },
    {
      label: t('制作配方', 'Crafting Recipes'),
      value: count(progress.craftingRecipes.obtained, progress.craftingRecipes.total, '个', 'recipes'),
      key: 'craftingRecipes',
    },
    {
      label: t('成就', 'Achievements'),
      value: `${progress.achievements.obtained} / ${progress.achievements.total}`,
      key: 'achievements',
    },
    {
      label: t('秘密笔记', 'Secret Notes'),
      value: count(progress.secretNotes.obtained, progress.secretNotes.total, '张', 'notes'),
      key: 'secretNotes',
    },
    {
      label: t('经历事件', 'Events Seen'),
      value: t(`${farmer.eventsSeen.length} 个`, `${farmer.eventsSeen.length}`),
      key: 'events',
    },
    {
      label: t('收到信件', 'Mail Received'),
      value: t(`${officialMailCount ?? farmer.mailReceived.length} 封`, `${officialMailCount ?? farmer.mailReceived.length}`),
      key: 'mail',
    },
    {
      label: t('职业', 'Professions'),
      value: count(progress.professions.obtained, progress.professions.total, '个', 'chosen'),
      key: 'professions',
    },
    {
      label: t('背包容量', 'Backpack'),
      value: t(`${farmer.maxItems} 格`, `${farmer.maxItems} slots`),
      key: 'backpack',
    },
  ];

  return (
    <Panel title={t('收集与进度', 'Collection & Progress')} extra={t('点击任意一项查看详情', 'Click any item for details')}>
      <div className="stat-grid">
        {rows.map((row) => (
          <button
            key={row.key}
            type="button"
            className="stat stat-button"
            onClick={() => onOpen(row.key)}
            title={t(`查看${row.label}详情`, `View ${row.label} details`)}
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
