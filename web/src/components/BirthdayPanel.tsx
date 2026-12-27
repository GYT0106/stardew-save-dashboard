import { useMemo } from 'react';
import { daysBetween, formatShortDate, type GameDate } from '../lib/gameDate';
import { t } from '../lib/i18n';
import type { VillagerInfo } from '../lib/npc';
import { heartsFromPoints, type FarmerData } from '../lib/save';
import { Panel } from './Panel';
import { Portrait } from './Portrait';

interface BirthdayPanelProps {
  farmer: FarmerData;
  villagers: VillagerInfo[];
  limit?: number;
}

interface UpcomingBirthday {
  villager: VillagerInfo;
  date: GameDate;
  days: number;
  hearts: number;
}

interface GiftSection {
  label: string;
  kind: 'love' | 'like' | 'neutral' | 'universal';
  items: string[];
}

const MIN_GIFT_COUNT = 15;

function heartsText(hearts: number): string {
  if (hearts <= 0) {
    return t('尚未相识', 'Not met yet');
  }
  return `${'♥'.repeat(Math.min(hearts, 10))}${'♡'.repeat(Math.max(0, 10 - hearts))}`;
}

function buildGiftSections(villager: VillagerInfo): GiftSection[] {
  const sections: GiftSection[] = [];

  if (villager.loves.length > 0) {
    sections.push({ label: t('最爱', 'Favorites'), kind: 'love', items: villager.loves });
  }
  if (villager.likes.length > 0) {
    sections.push({ label: t('喜欢', 'Likes'), kind: 'like', items: villager.likes });
  }

  const count = (): number => sections.reduce((total, section) => total + section.items.length, 0);

  if (count() < MIN_GIFT_COUNT && villager.neutrals.length > 0) {
    sections.push({
      label: t('一般', 'Neutral'),
      kind: 'neutral',
      items: villager.neutrals.slice(0, MIN_GIFT_COUNT - count()),
    });
  }

  if (count() < MIN_GIFT_COUNT) {
    const used = new Set(sections.flatMap((section) => section.items));
    const fill = villager.universalLikes.filter((name) => !used.has(name)).slice(0, MIN_GIFT_COUNT - count());
    if (fill.length > 0) {
      sections.push({ label: t('普遍喜欢', 'Universally Liked'), kind: 'universal', items: fill });
    }
  }

  return sections;
}

export function BirthdayPanel({ farmer, villagers, limit = 8 }: BirthdayPanelProps) {
  const upcoming = useMemo<UpcomingBirthday[]>(() => {
    const today = farmer.date;

    return villagers
      .filter((villager) => villager.birthday !== null)
      .map((villager) => {
        const birthday = villager.birthday!;
        let date: GameDate = { year: today.year, season: birthday.season, day: birthday.day };
        if (daysBetween(today, date) < 0) {
          date = { year: today.year + 1, season: birthday.season, day: birthday.day };
        }

        return {
          villager,
          date,
          days: daysBetween(today, date),
          hearts: heartsFromPoints(farmer.friendships[villager.name]?.points ?? 0),
        };
      })
      .sort((a, b) => a.days - b.days)
      .slice(0, limit);
  }, [farmer, villagers, limit]);

  return (
    <Panel
      title={t('生日提醒', 'Birthday Reminders')}
      extra={t(`共 ${upcoming.length} 位即将过生日`, `${upcoming.length} upcoming birthdays`)}
    >
      {upcoming.length === 0 ? (
        <p className="empty">{t('暂无村民生日数据', 'No villager birthday data')}</p>
      ) : (
        <ul className="list">
          {upcoming.map((item) => {
            const sections = buildGiftSections(item.villager);
            return (
              <li key={item.villager.id} className="list-item">
                <span className="portrait-wrap" tabIndex={0}>
                  <Portrait name={item.villager.name} size={48} />
                  <span className="gift-tip" role="tooltip">
                    <span className="gift-tip-title">
                      {t(`${item.villager.displayName} 喜欢的礼物`, `Gifts ${item.villager.displayName} likes`)}
                    </span>
                    {sections.length > 0 ? (
                      sections.map((section) => (
                        <span key={section.kind} className="gift-group">
                          <span className={`gift-label ${section.kind}`}>{section.label}</span>
                          <span className="gift-items">{section.items.join(t('、', ', '))}</span>
                        </span>
                      ))
                    ) : (
                      <span className="gift-items">{t('暂无礼物偏好数据', 'No gift preference data')}</span>
                    )}
                  </span>
                </span>
                <div className="list-item-main">
                  <span className="list-item-title">
                    {item.villager.displayName}
                    {item.villager.marriageable ? t(' · 可结婚', ' · Marriageable') : ''}
                  </span>
                  <span className="list-item-sub birthday-meta">
                    <span>{formatShortDate(item.date)}</span>
                    <span className="hearts">{heartsText(item.hearts)}</span>
                  </span>
                </div>
                <span className={`badge${item.days === 0 ? ' today' : item.days <= 3 ? ' soon' : ''}`}>
                  {item.days === 0 ? t('今天生日', 'Birthday Today') : t(`还有 ${item.days} 天`, `in ${item.days} days`)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
