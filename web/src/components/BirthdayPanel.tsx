import { useMemo } from 'react';
import { daysBetween, formatShortDate, type GameDate } from '../lib/gameDate';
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

function heartsText(hearts: number): string {
  if (hearts <= 0) {
    return '尚未相识';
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
    <Panel title="生日提醒" extra={`共 ${upcoming.length} 位即将过生日`}>
      {upcoming.length === 0 ? (
        <p className="empty">暂无村民生日数据</p>
      ) : (
        <ul className="list">
          {upcoming.map((item) => (
            <li key={item.villager.id} className="list-item">
              <span className="portrait-wrap" tabIndex={0}>
                <Portrait name={item.villager.name} size={48} />
                <span className="gift-tip" role="tooltip">
                  <span className="gift-tip-title">{item.villager.displayName} 喜欢的礼物</span>
                  {item.villager.loves.length > 0 ? (
                    <span className="gift-group">
                      <span className="gift-label love">最爱</span>
                      <span className="gift-items">{item.villager.loves.join('、')}</span>
                    </span>
                  ) : null}
                  {item.villager.likes.length > 0 ? (
                    <span className="gift-group">
                      <span className="gift-label like">喜欢</span>
                      <span className="gift-items">{item.villager.likes.join('、')}</span>
                    </span>
                  ) : null}
                  {item.villager.loves.length === 0 && item.villager.likes.length === 0 ? (
                    <span className="gift-items">暂无礼物偏好数据</span>
                  ) : null}
                </span>
              </span>
              <div className="list-item-main">
                <span className="list-item-title">
                  {item.villager.displayName}
                  {item.villager.marriageable ? ' · 可结婚' : ''}
                </span>
                <span className="list-item-sub">
                  {formatShortDate(item.date)} · <span className="hearts">{heartsText(item.hearts)}</span>
                </span>
              </div>
              <span className={`badge${item.days === 0 ? ' today' : item.days <= 3 ? ' soon' : ''}`}>
                {item.days === 0 ? '今天生日' : `还有 ${item.days} 天`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
