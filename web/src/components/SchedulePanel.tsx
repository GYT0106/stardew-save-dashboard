import { useEffect, useMemo, useState } from 'react';
import { SEASONS, SEASON_LABEL, WEEKDAY_LABEL, weekdayOf, type Season } from '../lib/gameDate';
import { behaviorLabel, facingLabel, locationLabel } from '../lib/locations';
import type { VillagerInfo } from '../lib/npc';
import { heartsFromPoints, type FarmerData } from '../lib/save';
import { formatTime, loadScheduleRaw, resolveSchedule, type ScheduleContext } from '../lib/schedule';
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

  const weekday = WEEKDAY_LABEL[weekdayOf({ year: farmer.date.year, season, day })];

  return (
    <Panel title="角色日程检索" extra="选择村民与日期，查看当天行程">
      <div className="schedule-controls">
        <label>
          村民
          <select className="select" value={npcName} onChange={(event) => setNpcName(event.target.value)}>
            {candidates.map((villager) => (
              <option key={villager.id} value={villager.name}>
                {villager.displayName}
              </option>
            ))}
          </select>
        </label>

        <label>
          季节
          <select
            className="select"
            value={season}
            onChange={(event) => setSeason(event.target.value as Season)}
          >
            {SEASONS.map((value) => (
              <option key={value} value={value}>
                {SEASON_LABEL[value]}
              </option>
            ))}
          </select>
        </label>

        <label>
          日期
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
          天气
          <select
            className="select"
            value={raining ? 'rain' : 'sun'}
            onChange={(event) => setRaining(event.target.value === 'rain')}
          >
            <option value="sun">晴天</option>
            <option value="rain">雨天</option>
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
          回到存档当天
        </button>

        <span className="hint">
          {SEASON_LABEL[season]} {day} 日 · {weekday}
          {npc && farmer.spouse?.toLowerCase() === npc.name.toLowerCase() ? ' · 已婚日程' : ''}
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
              好感 {heartsFromPoints(farmer.friendships[npc.name]?.points ?? 0)} 颗心
              {resolved?.key ? ` · 命中日程「${resolved.key}」` : ''}
            </span>
          </div>
        </div>
      ) : null}

      {loading ? <p className="hint">正在读取日程数据…</p> : null}
      {error ? <p className="error-box">读取日程失败：{error}</p> : null}

      {resolved && !loading ? (
        resolved.entries.length === 0 ? (
          <p className="empty">
            该村民当天没有固定日程
            {resolved.tried.length > 0 ? `（已尝试：${resolved.tried.join('、')}）` : ''}
          </p>
        ) : (
          <div className="timeline">
            {resolved.note ? <p className="hint">{resolved.note}</p> : null}
            {resolved.entries.map((entry, index) => (
              <div key={`${entry.time}-${index}`} className="timeline-item">
                <span className="timeline-time">{formatTime(entry.time)}</span>
                <div>
                  <div className="timeline-place">
                    {locationLabel(entry.location)}
                    {entry.arrival ? '（提前到达）' : ''}
                  </div>
                  <div className="timeline-meta">
                    坐标 ({entry.x}, {entry.y}) · 朝向{facingLabel(entry.facing)}
                    {entry.behavior ? ` · ${behaviorLabel(entry.behavior, npc?.name ?? '')}` : ''}
                  </div>
                  {entry.message ? <div className="timeline-meta">「{entry.message}」</div> : null}
                </div>
                <span className="badge">{entry.location}</span>
              </div>
            ))}
          </div>
        )
      ) : null}
    </Panel>
  );
}
