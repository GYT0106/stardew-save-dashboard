import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchSaveSummary,
  fetchSaveText,
  fetchState,
  subscribeEvents,
  type SaveDto,
  type SaveSummary,
  type StateDto,
} from '../api/client';
import { parseFarmer, type FarmerData } from '../lib/save';

export interface SaveEntry {
  dto: SaveDto;
  farmer: FarmerData | null;
  summary: SaveSummary | null;
  error: string | null;
}

interface CacheItem {
  farmer: FarmerData | null;
  summary: SaveSummary | null;
  error: string | null;
}

const entryCache = new Map<string, CacheItem>();
const STORAGE_KEY = 'sdv-dashboard-selected-save';

async function loadEntry(dto: SaveDto): Promise<SaveEntry> {
  const key = `${dto.id}:${dto.lastWriteUnixMs}`;
  const cached = entryCache.get(key);
  if (cached) {
    return { dto, ...cached };
  }

  try {
    const [info, summary] = await Promise.all([fetchSaveText(dto.id, 'info'), fetchSaveSummary(dto.id)]);
    const item: CacheItem = { farmer: parseFarmer(info), summary, error: null };
    entryCache.set(key, item);
    return { dto, ...item };
  } catch (error) {
    const item: CacheItem = {
      farmer: null,
      summary: null,
      error: error instanceof Error ? error.message : String(error),
    };
    return { dto, ...item };
  }
}

export function useSaves() {
  const [state, setState] = useState<StateDto | null>(null);
  const [entries, setEntries] = useState<SaveEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(() => localStorage.getItem(STORAGE_KEY));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [lastSync, setLastSync] = useState<number>(Date.now());

  const load = useCallback(async () => {
    try {
      const next = await fetchState();
      setState(next);
      const loaded = await Promise.all(next.saves.map((dto) => loadEntry(dto)));
      setEntries(loaded);
      setLastSync(Date.now());
      setError(null);
      setSelectedId((current) => {
        if (current && loaded.some((entry) => entry.dto.id === current)) {
          return current;
        }
        return loaded[0]?.dto.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const unsubscribe = subscribeEvents((event) => {
      setLive(true);
      if (event.type === 'saves-changed') {
        void load();
      }
    });
    return unsubscribe;
  }, [load]);

  useEffect(() => {
    if (selectedId) {
      localStorage.setItem(STORAGE_KEY, selectedId);
    }
  }, [selectedId]);

  const selected = useMemo(
    () => entries.find((entry) => entry.dto.id === selectedId) ?? null,
    [entries, selectedId],
  );

  return {
    state,
    entries,
    selected,
    selectedId,
    setSelectedId,
    loading,
    error,
    live,
    lastSync,
    refresh: load,
  };
}
