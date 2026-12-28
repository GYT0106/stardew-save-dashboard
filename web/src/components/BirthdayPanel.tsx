import { useMemo } from 'react';
import { daysBetween, formatShortDate, type GameDate } from '../lib/gameDate';
import { buildGiftSections } from '../lib/giftTastes';
import { t } from '../lib/i18n';
import type { VillagerInfo } from '../lib/npc';
import { heartsFromPoints, type FarmerData } from '../lib/save';
import { GiftTipContent } from './GiftTip';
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

function heartsText(hearts: number): string {
  if (hearts <= 0) {
    return t('尚未相识', 'Not met yet');
  }
  return `${'♥'.repeat(Math.min(hearts, 10))}${'♡'.repeat(Math.max(0, 10 - hearts))}`;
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
                    <GiftTipContent displayName={item.villager.displayName} sections={sections} />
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
