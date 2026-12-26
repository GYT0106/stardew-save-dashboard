export const SEASONS = ['spring', 'summer', 'fall', 'winter'] as const;
export type Season = (typeof SEASONS)[number];

export const SEASON_LABEL: Record<Season, string> = {
  spring: '春季',
  summer: '夏季',
  fall: '秋季',
  winter: '冬季',
};

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export const WEEKDAY_LABEL: Record<Weekday, string> = {
  Mon: '周一',
  Tue: '周二',
  Wed: '周三',
  Thu: '周四',
  Fri: '周五',
  Sat: '周六',
  Sun: '周日',
};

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
  return `第 ${date.year} 年 ${SEASON_LABEL[date.season]} ${date.day} 日`;
}

export function formatShortDate(date: GameDate): string {
  return `${SEASON_LABEL[date.season]}${date.day}日`;
}
