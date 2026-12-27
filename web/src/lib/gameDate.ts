import { t } from './i18n';

export const SEASONS = ['spring', 'summer', 'fall', 'winter'] as const;
export type Season = (typeof SEASONS)[number];

export function seasonLabel(season: Season): string {
  switch (season) {
    case 'spring':
      return t('春季', 'Spring');
    case 'summer':
      return t('夏季', 'Summer');
    case 'fall':
      return t('秋季', 'Fall');
    case 'winter':
      return t('冬季', 'Winter');
    default:
      return season;
  }
}

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export function weekdayLabel(weekday: Weekday): string {
  switch (weekday) {
    case 'Mon':
      return t('周一', 'Mon');
    case 'Tue':
      return t('周二', 'Tue');
    case 'Wed':
      return t('周三', 'Wed');
    case 'Thu':
      return t('周四', 'Thu');
    case 'Fri':
      return t('周五', 'Fri');
    case 'Sat':
      return t('周六', 'Sat');
    case 'Sun':
      return t('周日', 'Sun');
    default:
      return weekday;
  }
}

export const DAYS_PER_SEASON = 28;

export interface GameDate {
  year: number;
  season: Season;
  day: number;
}

export function normalizeSeason(value: string): Season {
  const lower = value.trim().toLowerCase();
  return (SEASONS.find((season) => season === lower) ?? 'spring') as Season;
}

export function toAbsoluteDay(date: GameDate): number {
  const seasonIndex = SEASONS.indexOf(date.season);
  return (date.year - 1) * SEASONS.length * DAYS_PER_SEASON + seasonIndex * DAYS_PER_SEASON + (date.day - 1);
}

export function fromAbsoluteDay(total: number): GameDate {
  const yearSize = SEASONS.length * DAYS_PER_SEASON;
  const year = Math.floor(total / yearSize) + 1;
  const rest = total - (year - 1) * yearSize;
  const seasonIndex = Math.floor(rest / DAYS_PER_SEASON);
  const day = (rest % DAYS_PER_SEASON) + 1;
  return { year, season: SEASONS[seasonIndex] ?? 'spring', day };
}

export function daysBetween(from: GameDate, to: GameDate): number {
  return toAbsoluteDay(to) - toAbsoluteDay(from);
}

export function addDays(date: GameDate, days: number): GameDate {
  return fromAbsoluteDay(toAbsoluteDay(date) + days);
}

export function weekdayOf(date: GameDate): Weekday {
  const index = (toAbsoluteDay(date) % 7 + 7) % 7;
  return WEEKDAYS[index];
}

export function formatDate(date: GameDate): string {
  const season = seasonLabel(date.season);
  return t(`第 ${date.year} 年 ${season} ${date.day} 日`, `${season} ${date.day}, Year ${date.year}`);
}

export function formatShortDate(date: GameDate): string {
  const season = seasonLabel(date.season);
  return t(`${season}${date.day}日`, `${season} ${date.day}`);
}
