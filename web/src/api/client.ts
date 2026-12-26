export interface SaveDto {
  id: string;
  folderName: string;
  dir: string;
  infoFile: string;
  mainFile: string | null;
  lastWriteUnixMs: number;
  sizeBytes: number;
  hasBackup: boolean;
  backupCount: number;
}

export interface GameDto {
  root: string | null;
  contentDir: string | null;
  hasAssets: boolean;
}

export interface StateDto {
  game: GameDto;
  savesRoot: string | null;
  backupsRoot: string | null;
  saves: SaveDto[];
  revision: number;
  serverTimeUnixMs: number;
  webRoot: string;
}

export interface SaveSummary {
  available: boolean;
  fields: Record<string, string>;
}

export interface ServerEvent {
  type: string;
  revision: number;
}

async function readJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    throw new Error(`请求失败：${res.status}`);
  }
  return (await res.json()) as T;
}

export async function fetchState(): Promise<StateDto> {
  return readJson<StateDto>(await fetch('/api/state'));
}

export async function fetchSaveText(id: string, kind: 'info' | 'main'): Promise<string> {
  const res = await fetch(`/api/save/${encodeURIComponent(id)}/${kind}`);
  if (!res.ok) {
    throw new Error(`读取存档失败：${res.status}`);
  }
  return res.text();
}

export async function fetchSaveSummary(id: string): Promise<SaveSummary> {
  const res = await fetch(`/api/save/${encodeURIComponent(id)}/summary`);
  if (!res.ok) {
    return { available: false, fields: {} };
  }
  return (await res.json()) as SaveSummary;
}

export async function fetchAsset(path: string): Promise<ArrayBuffer> {
  const res = await fetch(`/api/asset?path=${encodeURIComponent(path)}`);
  if (!res.ok) {
    throw new Error(`素材不存在：${path}`);
  }
  return res.arrayBuffer();
}

export async function listAssets(dir: string): Promise<string[]> {
  const res = await fetch(`/api/assets?dir=${encodeURIComponent(dir)}`);
  if (!res.ok) {
    return [];
  }
  const data = (await res.json()) as { files?: string[] };
  return data.files ?? [];
}

export async function openSaveFolder(id: string): Promise<void> {
  await fetch(`/api/open?id=${encodeURIComponent(id)}`, { method: 'POST' });
}

export function subscribeEvents(onEvent: (event: ServerEvent) => void): () => void {
  const source = new EventSource('/api/events');
  source.onmessage = (message) => {
    try {
      onEvent(JSON.parse(message.data) as ServerEvent);
    } catch {
      // ignore malformed payloads
    }
  };
  return () => source.close();
}
