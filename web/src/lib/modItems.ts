import { fetchModItems, type ModItemDto } from '../api/client';

export type { ModItemDto };

let cache: Promise<Record<string, ModItemDto>> | null = null;
let lowerCache: Promise<Map<string, ModItemDto>> | null = null;

export function loadModItems(): Promise<Record<string, ModItemDto>> {
  if (!cache) {
    cache = fetchModItems()
      .then((res) => res.items ?? {})
      .catch(() => ({}));
  }
  return cache;
}

export function loadModItemsLower(): Promise<Map<string, ModItemDto>> {
  if (!lowerCache) {
    lowerCache = loadModItems().then((items) => {
      const map = new Map<string, ModItemDto>();
      for (const [key, value] of Object.entries(items)) {
        map.set(key.toLowerCase(), value);
      }
      return map;
    });
  }
  return lowerCache;
}

export function findModItem(
  lowerMap: Map<string, ModItemDto> | null,
  itemId: string | undefined,
  name: string | undefined,
): ModItemDto | null {
  if (!lowerMap) {
    return null;
  }
  if (itemId) {
    const hit = lowerMap.get(itemId.toLowerCase());
    if (hit) {
      return hit;
    }
  }
  if (name) {
    const hit = lowerMap.get(name.toLowerCase());
    if (hit) {
      return hit;
    }
  }
  return null;
}
