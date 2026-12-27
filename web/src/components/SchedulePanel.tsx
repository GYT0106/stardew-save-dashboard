import { useEffect, useMemo, useState } from 'react';
import { SEASONS, seasonLabel, weekdayLabel, weekdayOf, type Season } from '../lib/gameDate';
import { t } from '../lib/i18n';
import { behaviorLabel, facingLabel, locationLabel } from '../lib/locations';
import type { VillagerInfo } from '../lib/npc';
import { heartsFromPoints, type FarmerData } from '../lib/save';
import {
  formatTime,
  loadScheduleRaw,
  loadScheduleStrings,
  resolveSchedule,
  resolveScheduleMessage,
  type ScheduleContext,
} from '../lib/schedule';
import { Panel } from './Panel';
import { Portrait } from './Portrait';

interface SchedulePanelProps {
  farmer: FarmerData;
  villagers: VillagerInfo[];
  isRaining: boolean;
}

export function SchedulePanel({ farmer, villagers, isRaining }: SchedulePanelProps) {
  const candidates = useMemo(() => villagers.filter((villager) => villager.hasSchedule), [villagers]);

  const [npcName, setNpcName] = useState<string>('');
  const [season, setSeason] = useState<Season>(farmer.date.season);
  const [day, setDay] = useState<number>(farmer.date.day);
  const [raining, setRaining] = useState<boolean>(isRaining);
  const [raw, setRaw] = useState<Record<string, string> | null>(null);
  const [strings, setStrings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSeason(farmer.date.season);
    setDay(farmer.date.day);
  }, [farmer.date.season, farmer.date.day]);

  useEffect(() => {
    setRaining(isRaining);
  }, [isRaining]);

  useEffect(() => {
    if (!npcName && candidates.length > 0) {
      const spouse = candidates.find((villager) => villager.name.toLowerCase() === (farmer.spouse ?? '').toLowerCase());
      setNpcName((spouse ?? candidates[0]).name);
    }
  }, [candidates, npcName, farmer.spouse]);

  useEffect(() => {
    if (!npcName) {
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    void loadScheduleRaw(npcName)
      .then((data) => {
        if (!cancelled) {
          setRaw(data);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setRaw(null);
          setError(err instanceof Error ? err.message : String(err));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    void loadScheduleStrings(npcName).then((data) => {
      if (!cancelled) {
        setStrings(data);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [npcName]);

  const npc = candidates.find((villager) => villager.name === npcName) ?? null;

  const resolved = useMemo(() => {
    if (!raw || !npc) {
      return null;
    }

    const context: ScheduleContext = {
      npcName: npc.name,
      season,
      day,
      weekday: weekdayOf({ year: farmer.date.year, season, day }),
      hearts: heartsFromPoints(farmer.friendships[npc.name]?.points ?? 0),
      isMarried: (farmer.spouse ?? '').toLowerCase() === npc.name.toLowerCase(),
      isRaining: raining,
      isGreenRain: false,
      year: farmer.date.year,
      mailReceived: new Set(farmer.mailReceived),
      heartsFor: (name: string) => heartsFromPoints(farmer.friendships[name]?.points ?? 0),
    };

    return resolveSchedule(raw, context);
  }, [raw, npc, season, day, raining, farmer]);

  const weekday = weekdayLabel(weekdayOf({ year: farmer.date.year, season, day }));

  return (
    <Panel
      title={t('角色日程检索', 'Villager Schedule')}
      extra={t('选择村民与日期，查看当天行程', 'Pick a villager and date to view their schedule')}
    >
      <div className="schedule-controls">
        <label>
          {t('村民', 'Villager')}
          <select className="select" value={npcName} onChange={(event) => setNpcName(event.target.value)}>
            {candidates.map((villager) => (
              <option key={villager.id} value={villager.name}>
                {villager.displayName}
              </option>
            ))}
          </select>
        </label>

        <label>
          {t('季节', 'Season')}
          <select
            className="select"
            value={season}
            onChange={(event) => setSeason(event.target.value as Season)}
          >
            {SEASONS.map((value) => (
              <option key={value} value={value}>
                {seasonLabel(value)}
              </option>
            ))}
          </select>
        </label>

        <label>
          {t('日期', 'Day')}
          <input
            className="input"
            type="number"
            min={1}
            max={28}
            value={day}
            onChange={(event) => setDay(Math.min(28, Math.max(1, Number(event.target.value) || 1)))}
            style={{ width: 72 }}
          />
        </label>

        <label>
          {t('天气', 'Weather')}
          <select
            className="select"
            value={raining ? 'rain' : 'sun'}
            onChange={(event) => setRaining(event.target.value === 'rain')}
          >
            <option value="sun">{t('晴天', 'Sunny')}</option>
            <option value="rain">{t('雨天', 'Rainy')}</option>
          </select>
        </label>

        <button
          type="button"
          className="btn small"
          onClick={() => {
            setSeason(farmer.date.season);
            setDay(farmer.date.day);
            setRaining(isRaining);
          }}
        >
          {t('回到存档当天', 'Back to Save Day')}
        </button>

        <span className="hint">
          {t(`${seasonLabel(season)} ${day} 日 · ${weekday}`, `${seasonLabel(season)} ${day} · ${weekday}`)}
          {npc && farmer.spouse?.toLowerCase() === npc.name.toLowerCase() ? t(' · 已婚日程', ' · Married schedule') : ''}
        </span>
      </div>

      {npc ? (
        <div className="list-item" style={{ background: 'rgba(255,250,232,0.45)' }}>
          <Portrait name={npc.name} size={56} />
          <div className="list-item-main">
            <span className="list-item-title">
              {npc.displayName}
              {npc.occupation ? ` · ${npc.occupation}` : ''}
            </span>
            <span className="list-item-sub">
              {npc.address ? `${npc.address} · ` : ''}
              {t(`好感 ${heartsFromPoints(farmer.friendships[npc.name]?.points ?? 0)} 颗心`, `Friendship: ${heartsFromPoints(farmer.friendships[npc.name]?.points ?? 0)} hearts`)}
              {resolved?.key ? t(` · 命中日程「${resolved.key}」`, ` · Matched schedule "${resolved.key}"`) : ''}
            </span>
          </div>
        </div>
      ) : null}

      {loading ? <p className="hint">{t('正在读取日程数据…', 'Loading schedule data…')}</p> : null}
      {error ? <p className="error-box">{t(`读取日程失败：${error}`, `Failed to load schedule: ${error}`)}</p> : null}

      {resolved && !loading ? (
        resolved.entries.length === 0 ? (
          <p className="empty">
            {t('该村民当天没有固定日程', 'No fixed schedule for this villager on this day')}
            {resolved.tried.length > 0
              ? t(`（已尝试：${resolved.tried.join('、')}）`, ` (Tried: ${resolved.tried.join(', ')})`)
              : ''}
          </p>
        ) : (
          <div className="timeline">
            {resolved.note ? <p className="hint">{resolved.note}</p> : null}
            {resolved.entries.map((entry, index) => {
              const message = entry.message ? resolveScheduleMessage(entry.message, strings) : null;
              return (
                <div key={`${entry.time}-${index}`} className="timeline-item">
                  <span className="timeline-time">{formatTime(entry.time)}</span>
                  <div>
                    <div className="timeline-place">
                      {locationLabel(entry.location)}
                      {entry.arrival ? t('（提前到达）', ' (arrives early)') : ''}
                    </div>
                    <div className="timeline-meta">
                      {t(
                        `坐标 (${entry.x}, ${entry.y}) · 朝向${facingLabel(entry.facing)}`,
                        `Coords (${entry.x}, ${entry.y}) · Facing ${facingLabel(entry.facing)}`,
                      )}
                      {entry.behavior ? ` · ${behaviorLabel(entry.behavior, npc?.name ?? '')}` : ''}
                    </div>
                    {message ? (
                      <div className="timeline-meta">{t(`「${message}」`, `"${message}"`)}</div>
                    ) : null}
                  </div>
                  <span className="badge">{locationLabel(entry.location)}</span>
                </div>
              );
            })}
          </div>
        )
      ) : null}
    </Panel>
  );
}
