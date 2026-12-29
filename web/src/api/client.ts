import { t } from '../lib/i18n';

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
  customSavesRoot: boolean;
  currentVersion: string;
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

export interface EnchantmentDto {
  type: string;
  level: number;
}

export interface ChestItemDto {
  name: string;
  itemId: string;
  stack: number;
  quality: number;
  type: string;
  parentSheetIndex: number;
  menuIndex: number;
  bigCraftable: boolean;
  preserve: string;
  preservedParentSheetIndex: number;
  category?: number;
  edibility?: number;
  minDamage?: number;
  maxDamage?: number;
  weaponSpeed?: number;
  addedPrecision?: number;
  addedDefense?: number;
  addedAreaOfEffect?: number;
  knockback?: number;
  critChance?: number;
  critMultiplier?: number;
  weaponType?: number;
  sourceX?: number;
  sourceY?: number;
  sourceWidth?: number;
  sourceHeight?: number;
  enchantments?: EnchantmentDto[];
  attachments?: InventoryItemDto[];
}

export interface ChestDto {
  kind: string;
  name: string;
  itemId: string;
  type?: string;
  parentSheetIndex?: number;
  bigCraftable?: boolean;
  specialChestType?: string;
  colorR?: number;
  colorG?: number;
  colorB?: number;
  colorA?: number;
  location: string;
  locationType: string;
  tileX: number;
  tileY: number;
  items: ChestItemDto[];
}

export interface SaveChestsResponse {
  available: boolean;
  chests: ChestDto[];
}

export interface EditColorPayload {
  r: number;
  g: number;
  b: number;
}

export interface EditPayload {
  money?: number;
  favoriteThing?: string;
  gender?: 'Male' | 'Female';
  hair?: number;
  skin?: number;
  shoes?: number;
  accessory?: number;
  facialHair?: number;
  hairColor?: EditColorPayload;
  pantsColor?: EditColorPayload;
  eyeColor?: EditColorPayload;
}

export interface EditResponse {
  ok: boolean;
  backup?: string;
  error?: string;
}

export interface InventoryItemDto {
  type: string;
  name: string;
  itemId: string;
  parentSheetIndex: number;
  menuIndex: number;
  stack: number;
  quality: number;
  bigCraftable: boolean;
  preserve: string;
  preservedParentSheetIndex: number;
  category?: number;
  edibility?: number;
  minDamage?: number;
  maxDamage?: number;
  weaponSpeed?: number;
  addedPrecision?: number;
  addedDefense?: number;
  addedAreaOfEffect?: number;
  knockback?: number;
  critChance?: number;
  critMultiplier?: number;
  weaponType?: number;
  sourceX?: number;
  sourceY?: number;
  sourceWidth?: number;
  sourceHeight?: number;
  enchantments?: EnchantmentDto[];
  attachments?: InventoryItemDto[];
}

export interface ModItemDto {
  name: string;
  description: string;
  texture: string | null;
  spriteIndex: number;
  bigCraftable: boolean;
  cellWidth?: number;
  cellHeight?: number;
}

export interface ModItemsResponse {
  available: boolean;
  items: Record<string, ModItemDto>;
}

export interface NpcGiftTastesDto {
  loves: string[];
  likes: string[];
  neutrals: string[];
}

export interface ModNpcGiftsResponse {
  available: boolean;
  gifts: Record<string, NpcGiftTastesDto>;
}

export function modPortraitUrl(name: string): string {
  return `/api/modportrait?name=${encodeURIComponent(name)}`;
}

export async function fetchModNpcGifts(): Promise<ModNpcGiftsResponse> {
  const res = await fetch('/api/npcgifts');
  if (!res.ok) {
    return { available: false, gifts: {} };
  }
  return (await res.json()) as ModNpcGiftsResponse;
}

export interface UpdateCheckResponse {
  currentVersion: string;
  latestVersion?: string | null;
  hasUpdate: boolean;
  releaseName?: string | null;
  releaseUrl?: string | null;
  downloadUrl?: string | null;
  releaseNotes?: string | null;
  publishedAt?: string | null;
  error?: string | null;
}

export async function checkForUpdate(): Promise<UpdateCheckResponse> {
  const res = await fetch('/api/update/check');
  if (!res.ok) {
    throw new Error(`update check failed: ${res.status}`);
  }
  return (await res.json()) as UpdateCheckResponse;
}

export async function openExternalUrl(url: string): Promise<boolean> {
  const res = await fetch(`/api/openurl?url=${encodeURIComponent(url)}`);
  return res.ok;
}

export interface InstallUpdateResponse {
  ok: boolean;
  cancelled?: boolean;
  error?: string | null;
}

export async function installUpdate(url: string): Promise<InstallUpdateResponse> {
  try {
    const res = await fetch(`/api/update/install?url=${encodeURIComponent(url)}`, { method: 'POST' });
    if (!res.ok) {
      try {
        const data = (await res.json()) as { error?: string };
        return { ok: false, error: data.error ?? `HTTP ${res.status}` };
      } catch {
        return { ok: false, error: `HTTP ${res.status}` };
      }
    }
    return (await res.json()) as InstallUpdateResponse;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export interface UpdateProgress {
  active: boolean;
  phase: string;
  received: number;
  total: number;
  percent: number;
  error?: string | null;
}

export async function fetchUpdateProgress(): Promise<UpdateProgress | null> {
  try {
    const res = await fetch('/api/update/progress');
    if (!res.ok) {
      return null;
    }
    return (await res.json()) as UpdateProgress;
  } catch {
    return null;
  }
}

export async function cancelUpdate(): Promise<boolean> {
  try {
    const res = await fetch('/api/update/cancel', { method: 'POST' });
    return res.ok;
  } catch {
    return false;
  }
}

export function modAssetUrl(path: string): string {
  return `/api/modasset?path=${encodeURIComponent(path)}`;
}

export interface InventoryResponse {
  available: boolean;
  maxItems: number;
  slots: Array<InventoryItemDto | null>;
}

export interface FarmBuildingDto {
  type: string;
  tileX: number;
  tileY: number;
  tilesWide: number;
  tilesHigh: number;
}

export interface FarmInfoResponse {
  available: boolean;
  buildings: FarmBuildingDto[];
  interiorMaps: Record<string, string>;
}

async function readJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    throw new Error(t(`请求失败：${res.status}`, `Request failed: ${res.status}`));
  }
  return (await res.json()) as T;
}

export async function fetchState(): Promise<StateDto> {
  return readJson<StateDto>(await fetch('/api/state'));
}

export async function fetchSaveText(id: string, kind: 'info' | 'main'): Promise<string> {
  const res = await fetch(`/api/save/${encodeURIComponent(id)}/${kind}`);
  if (!res.ok) {
    throw new Error(t(`读取存档失败：${res.status}`, `Failed to read save: ${res.status}`));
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
    throw new Error(t(`素材不存在：${path}`, `Asset not found: ${path}`));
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

export async function fetchChests(id: string): Promise<SaveChestsResponse> {
  const res = await fetch(`/api/save/${encodeURIComponent(id)}/chests`);
  if (!res.ok) {
    throw new Error(t(`读取箱子失败：${res.status}`, `Failed to read chests: ${res.status}`));
  }
  return (await res.json()) as SaveChestsResponse;
}

export async function fetchInventory(id: string): Promise<InventoryResponse> {
  const res = await fetch(`/api/save/${encodeURIComponent(id)}/inventory`);
  if (!res.ok) {
    throw new Error(t(`读取物品栏失败：${res.status}`, `Failed to read inventory: ${res.status}`));
  }
  return (await res.json()) as InventoryResponse;
}

export interface WeatherResponse {
  available: boolean;
  today: string;
  tomorrow: string;
}

export async function fetchWeather(id: string): Promise<WeatherResponse> {
  const res = await fetch(`/api/save/${encodeURIComponent(id)}/weather`);
  if (!res.ok) {
    throw new Error(t(`读取天气失败：${res.status}`, `Failed to read weather: ${res.status}`));
  }
  return (await res.json()) as WeatherResponse;
}

export async function fetchModItems(): Promise<ModItemsResponse> {
  const res = await fetch('/api/mods/items');
  if (!res.ok) {
    return { available: false, items: {} };
  }
  return (await res.json()) as ModItemsResponse;
}

export async function fetchFarmInfo(id: string): Promise<FarmInfoResponse> {
  const res = await fetch(`/api/save/${encodeURIComponent(id)}/farm`);
  if (!res.ok) {
    throw new Error(t(`读取农场建筑失败：${res.status}`, `Failed to read farm buildings: ${res.status}`));
  }
  return (await res.json()) as FarmInfoResponse;
}

export async function editSave(id: string, payload: EditPayload): Promise<EditResponse> {
  const res = await fetch(`/api/save/${encodeURIComponent(id)}/edit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  let data: EditResponse;
  try {
    data = (await res.json()) as EditResponse;
  } catch {
    data = { ok: false, error: t(`请求失败：${res.status}`, `Request failed: ${res.status}`) };
  }

  if (!res.ok) {
    return { ok: false, error: data.error ?? t(`保存失败：${res.status}`, `Save failed: ${res.status}`) };
  }

  return data;
}

export interface SaveFolderResponse {
  ok: boolean;
  cancelled?: boolean;
  root?: string | null;
  count?: number;
  custom?: boolean;
  error?: string | null;
}

async function postSaveFolder(action: 'choose' | 'reset'): Promise<SaveFolderResponse> {
  try {
    const res = await fetch(`/api/savefolder/${action}`, { method: 'POST' });
    if (!res.ok) {
      try {
        const data = (await res.json()) as { error?: string };
        return { ok: false, error: data.error ?? `HTTP ${res.status}` };
      } catch {
        return { ok: false, error: `HTTP ${res.status}` };
      }
    }
    return (await res.json()) as SaveFolderResponse;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function chooseSaveFolder(): Promise<SaveFolderResponse> {
  return postSaveFolder('choose');
}

export function resetSaveFolder(): Promise<SaveFolderResponse> {
  return postSaveFolder('reset');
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
