import { loadXnbJson } from './xnb';
import type { Season, Weekday } from './gameDate';
import { langFile, t } from './i18n';

export interface ScheduleEntry {
  time: number;
  location: string;
  x: number;
  y: number;
  facing: number;
  behavior: string | null;
  message: string | null;
  arrival: boolean;
}

export interface ScheduleContext {
  npcName: string;
  season: Season;
  day: number;
  weekday: Weekday;
  hearts: number;
  isMarried: boolean;
  isRaining: boolean;
  isGreenRain: boolean;
  year: number;
  mailReceived: Set<string>;
  heartsFor: (npcName: string) => number;
}

export interface ResolvedSchedule {
  key: string | null;
  tried: string[];
  entries: ScheduleEntry[];
  start: { location: string; x: number; y: number } | null;
  note: string | null;
}

function splitCommands(raw: string): string[] {
  return raw
    .split('/')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function tokens(command: string): string[] {
  return command.split(' ').filter((token) => token.length > 0);
}

function findKey(raw: Record<string, string>, key: string): string | null {
  const lower = key.toLowerCase();
  return Object.keys(raw).find((candidate) => candidate.toLowerCase() === lower) ?? null;
}

export async function loadScheduleRaw(npcName: string): Promise<Record<string, string>> {
  return loadXnbJson<Record<string, string>>(`Characters/schedules/${npcName}.xnb`);
}

// 日程里的对话以 Strings\schedules\<村民>:<键> 的形式引用本地化文本
const scheduleStringCache = new Map<string, Promise<Record<string, string>>>();

export function loadScheduleStrings(npcName: string): Promise<Record<string, string>> {
  const cached = scheduleStringCache.get(npcName);
  if (cached) {
    return cached;
  }
  const promise = loadXnbJson<Record<string, string>>(langFile(`Strings/schedules/${npcName}.xnb`)).catch(
    () => ({}) as Record<string, string>,
  );
  scheduleStringCache.set(npcName, promise);
  return promise;
}

export function resolveScheduleMessage(message: string, strings: Record<string, string>): string {
  const match = /^Strings[\\/]schedules[\\/][^:]+:(.+)$/i.exec(message.trim());
  if (match) {
    return strings[match[1]] ?? message;
  }
  return message;
}

export function resolveScheduleKey(
  raw: Record<string, string>,
  context: ScheduleContext,
): { key: string | null; tried: string[] } {
  const tried: string[] = [];

  const attempt = (key: string): string | null => {
    tried.push(key);
    return findKey(raw, key);
  };

  if (context.isGreenRain && context.year === 1) {
    const key = attempt('GreenRain');
    if (key) {
      return { key, tried };
    }
  }

  if (context.isMarried) {
    let key = attempt(`marriage_${context.season}_${context.day}`);
    if (key) {
      return { key, tried };
    }

    const jobDays =
      context.npcName === 'Penny'
        ? ['Tue', 'Wed', 'Fri']
        : context.npcName === 'Maru' || context.npcName === 'Harvey'
          ? ['Tue', 'Thu']
          : [];

    if (jobDays.includes(context.weekday)) {
      key = attempt('marriageJob');
      if (key) {
        return { key, tried };
      }
    }

    if (!context.isRaining) {
      key = attempt(`marriage_${context.weekday}`);
      if (key) {
        return { key, tried };
      }
    }

    return { key: null, tried };
  }

  let key = attempt(`${context.season}_${context.day}`);
  if (key) {
    return { key, tried };
  }

  for (let n = context.hearts; n > 0; n--) {
    key = attempt(`${context.day}_${n}`);
    if (key) {
      return { key, tried };
    }
  }

  key = attempt(String(context.day));
  if (key) {
    return { key, tried };
  }

  if (context.npcName === 'Pam' && context.mailReceived.has('ccVault')) {
    key = attempt('bus');
    if (key) {
      return { key, tried };
    }
  }

  if (context.isRaining) {
    key = attempt('rain');
    if (key) {
      return { key, tried };
    }
    key = attempt('rain2');
    if (key) {
      return { key, tried };
    }
  }

  for (let n = context.hearts; n > 0; n--) {
    key = attempt(`${context.season}_${context.weekday}_${n}`);
    if (key) {
      return { key, tried };
    }
    n--;
  }

  key = attempt(`${context.season}_${context.weekday}`);
  if (key) {
    return { key, tried };
  }

  for (let n = context.hearts; n > 0; n--) {
    key = attempt(`${context.weekday}_${n}`);
    if (key) {
      return { key, tried };
    }
    n--;
  }

  key = attempt(context.weekday);
  if (key) {
    return { key, tried };
  }

  key = attempt(context.season);
  if (key) {
    return { key, tried };
  }

  key = attempt(`spring_${context.weekday}`);
  if (key) {
    return { key, tried };
  }

  key = attempt('spring');
  if (key) {
    return { key, tried };
  }

  return { key: null, tried };
}

function resolveBed(
  raw: Record<string, string>,
  context: ScheduleContext,
): { location: string; x: number; y: number; facing: number } {
  if (context.isMarried) {
    return { location: 'BusStop', x: 9, y: 23, facing: 3 };
  }

  const sourceKey = findKey(raw, 'default') ?? findKey(raw, 'spring');
  if (sourceKey) {
    const commands = splitCommands(raw[sourceKey]);
    const last = commands[commands.length - 1];
    if (last) {
      const parts = tokens(last);
      if (parts.length >= 4 && Number.isFinite(Number(parts[2])) && Number.isFinite(Number(parts[3]))) {
        return { location: parts[1], x: Number(parts[2]), y: Number(parts[3]), facing: 2 };
      }
    }
  }

  return { location: 'FarmHouse', x: 0, y: 0, facing: 2 };
}

function parseInto(
  raw: Record<string, string>,
  key: string,
  context: ScheduleContext,
  visited: Set<string>,
): { entries: ScheduleEntry[]; start: { location: string; x: number; y: number } | null } {
  const empty = { entries: [] as ScheduleEntry[], start: null };

  const lowerKey = key.toLowerCase();
  if (visited.has(lowerKey)) {
    return empty;
  }
  const nextVisited = new Set(visited);
  nextVisited.add(lowerKey);

  const data = raw[key];
  if (typeof data !== 'string') {
    return empty;
  }

  const commands = splitCommands(data);
  if (commands.length === 0) {
    return empty;
  }

  let index = 0;
  const first = commands[0];

  if (first.includes('GOTO')) {
    const target = tokens(first)[1] ?? '';
    const resolved = target.toLowerCase() === 'season' ? (findKey(raw, context.season) ? context.season : 'spring') : target;
    const found = findKey(raw, resolved);
    if (found) {
      return parseInto(raw, found, context, nextVisited);
    }
    const spring = findKey(raw, 'spring');
    return spring ? parseInto(raw, spring, context, nextVisited) : empty;
  }

  if (first.includes('NOT')) {
    const parts = tokens(first);
    if ((parts[1] ?? '').toLowerCase() === 'friendship') {
      let blocked = false;
      for (let i = 2; i + 1 < parts.length; i += 2) {
        const need = Number(parts[i + 1]);
        if (Number.isFinite(need) && context.heartsFor(parts[i]) >= need) {
          blocked = true;
          break;
        }
      }

      if (blocked) {
        const spring = findKey(raw, 'spring');
        return spring ? parseInto(raw, spring, context, nextVisited) : empty;
      }

      index += 1;
    }
  } else if (first.includes('MAIL')) {
    const mailId = tokens(first)[1] ?? '';
    index = context.mailReceived.has(mailId) ? index + 2 : index + 1;
  }

  const current = commands[index];
  if (current && current.includes('GOTO')) {
    const target = tokens(current)[1] ?? '';
    if (target.toLowerCase() === 'no_schedule') {
      return empty;
    }
    const resolved = target.toLowerCase() === 'season' ? context.season : target;
    const found = findKey(raw, resolved);
    return found ? parseInto(raw, found, context, nextVisited) : empty;
  }

  const entries: ScheduleEntry[] = [];
  let start: { location: string; x: number; y: number } | null = null;
  let previousLocation = '';

  for (let i = index; i < commands.length; i++) {
    const command = commands[i];
    const parts = tokens(command);
    if (parts.length === 0) {
      continue;
    }

    let timeToken = parts[0];
    let arrival = false;
    if (timeToken.startsWith('a')) {
      arrival = true;
      timeToken = timeToken.slice(1);
    }

    const time = Number(timeToken);
    if (!Number.isFinite(time)) {
      continue;
    }

    let pointer = 1;
    let location = parts[pointer] ?? '';
    let x = 0;
    let y = 0;
    let facing = 2;
    let behavior: string | null = null;
    let message: string | null = null;

    if (location === 'bed') {
      const bed = resolveBed(raw, context);
      location = bed.location;
      x = bed.x;
      y = bed.y;
      facing = bed.facing;
      behavior = `${context.npcName.toLowerCase()}_sleep`;
      pointer += 1;
    } else {
      if (Number.isFinite(Number(location))) {
        location = previousLocation;
        pointer -= 1;
      }
      pointer += 1;
      x = Number(parts[pointer]) || 0;
      pointer += 1;
      y = Number(parts[pointer]) || 0;
      pointer += 1;
      if (parts.length > pointer && Number.isFinite(Number(parts[pointer]))) {
        facing = Number(parts[pointer]);
        pointer += 1;
      }
    }

    if (pointer < parts.length) {
      if (parts[pointer].startsWith('"')) {
        message = command.slice(command.indexOf('"')).replace(/"/g, '');
      } else {
        behavior = parts[pointer];
        pointer += 1;
        if (pointer < parts.length && parts[pointer].startsWith('"')) {
          message = command.slice(command.indexOf('"')).replace(/"/g, '');
        }
      }
    }

    if (time === 0) {
      start = { location, x, y };
      previousLocation = location;
      continue;
    }

    entries.push({ time, location, x, y, facing, behavior, message, arrival });
    previousLocation = location;
  }

  entries.sort((a, b) => a.time - b.time);
  return { entries, start };
}

export function parseSchedule(
  raw: Record<string, string>,
  key: string,
  context: ScheduleContext,
): { entries: ScheduleEntry[]; start: { location: string; x: number; y: number } | null } {
  return parseInto(raw, key, context, new Set());
}

export function resolveSchedule(raw: Record<string, string>, context: ScheduleContext): ResolvedSchedule {
  const primary = resolveScheduleKey(raw, context);

  if (primary.key) {
    const parsed = parseSchedule(raw, primary.key, context);
    if (parsed.entries.length > 0) {
      return { key: primary.key, tried: primary.tried, entries: parsed.entries, start: parsed.start, note: null };
    }
  }

  if (context.isMarried) {
    const single = { ...context, isMarried: false };
    const fallback = resolveScheduleKey(raw, single);
    if (fallback.key) {
      const parsed = parseSchedule(raw, fallback.key, single);
      if (parsed.entries.length > 0) {
        return {
          key: fallback.key,
          tried: [...primary.tried, ...fallback.tried],
          entries: parsed.entries,
          start: parsed.start,
          note: t('该村民当天没有已婚日程，以下为未婚日程', 'This villager has no married schedule today; showing the unmarried schedule below'),
        };
      }
    }
  }

  return { key: primary.key, tried: primary.tried, entries: [], start: null, note: null };
}

export function formatTime(time: number): string {
  const hours = Math.floor(time / 100);
  const minutes = time % 100;
  return `${hours}:${String(minutes).padStart(2, '0')}`;
}
