export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function text(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  const record = asRecord(value);
  if (record && '#text' in record) {
    return String(record['#text'] ?? '');
  }
  return '';
}

export function num(value: unknown, fallback = 0): number {
  const parsed = Number(text(value));
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function bool(value: unknown, fallback = false): boolean {
  const raw = text(value).trim().toLowerCase();
  if (raw === 'true') {
    return true;
  }
  if (raw === 'false') {
    return false;
  }
  return fallback;
}

export function asArray<T>(value: T | T[] | null | undefined): T[] {
  if (value === null || value === undefined) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

export function color(value: unknown): Rgba | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }
  return {
    r: num(record.R, 0),
    g: num(record.G, 0),
    b: num(record.B, 0),
    a: num(record.A, 255),
  };
}

export function intList(value: unknown): number[] {
  const record = asRecord(value);
  if (!record) {
    return [];
  }
  return asArray(record.int as unknown).map((item) => num(item, 0));
}

export function stringList(value: unknown): string[] {
  const record = asRecord(value);
  if (!record) {
    return [];
  }
  return asArray(record.string as unknown).map((item) => text(item));
}

export function anyList(value: unknown): string[] {
  const record = asRecord(value);
  if (!record) {
    return [];
  }

  const ints = asArray(record.int as unknown).map((item) => text(item));
  const strings = asArray(record.string as unknown).map((item) => text(item));
  return [...ints, ...strings].filter((item) => item.length > 0);
}

export function intArrayDict(value: unknown): Record<string, number> {
  const result: Record<string, number> = {};

  for (const item of keyValueItems(value)) {
    const valueNode = asRecord(item.value);
    if (!valueNode) {
      result[item.key] = num(item.value, 0);
      continue;
    }

    const arrayNode = asRecord(valueNode.ArrayOfInt);
    if (arrayNode) {
      const ints = asArray(arrayNode.int as unknown).map((entry) => num(entry, 0));
      result[item.key] = ints[0] ?? 0;
      continue;
    }

    result[item.key] = num(valueNode.int, 0);
  }

  return result;
}

export interface KeyValueItem {
  key: string;
  value: unknown;
}

export function keyValueItems(value: unknown): KeyValueItem[] {
  const record = asRecord(value);
  if (!record) {
    return [];
  }

  return asArray(record.item as unknown)
    .map((item) => asRecord(item))
    .filter((item): item is Record<string, unknown> => item !== null)
    .map((item) => {
      const keyNode = asRecord(item.key);
      const key = keyNode ? text(keyNode.string) : text(item.key);
      return { key, value: item.value };
    });
}

export function stringDict(value: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  for (const item of keyValueItems(value)) {
    const valueNode = asRecord(item.value);
    result[item.key] = valueNode ? text(valueNode.string) : text(item.value);
  }
  return result;
}

export function intDict(value: unknown): Record<string, number> {
  const result: Record<string, number> = {};
  for (const item of keyValueItems(value)) {
    const valueNode = asRecord(item.value);
    result[item.key] = valueNode ? num(valueNode.int, 0) : num(item.value, 0);
  }
  return result;
}

export function nestedIntDict(value: unknown): Record<string, Record<string, number>> {
  const result: Record<string, Record<string, number>> = {};
  const record = asRecord(value);
  if (!record) {
    return result;
  }

  for (const [key, node] of Object.entries(record)) {
    if (key.startsWith('@_') || key === '#text') {
      continue;
    }
    const inner = intDict(node);
    if (Object.keys(inner).length > 0) {
      result[key] = inner;
    }
  }

  return result;
}
