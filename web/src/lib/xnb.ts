import * as CORE from 'xnb/dist/core/xnb-core.module.js';
import * as RD from 'xnb/dist/readers/xnb-readers.module.js';
import * as SDV from 'xnb/dist/plugins/stardewvalley/index.module.js';
import * as MAIN from 'xnb/dist/xnb.module.js';
import { fetchAsset } from '../api/client';

type AnyRecord = Record<string, unknown>;

interface DecodedContent {
  type: string;
  content: Blob;
}

let initialized = false;

function init(): void {
  if (initialized) {
    return;
  }

  const core = CORE as AnyRecord;
  const main = MAIN as AnyRecord;
  const readers = main.Readers as AnyRecord;
  const merged: AnyRecord = { ...readers };

  for (const [key, value] of Object.entries(RD as AnyRecord)) {
    if (!(key in merged)) {
      merged[key] = value;
    }
  }

  (core.setReaders as (value: unknown) => void)(merged);
  (core.addReaders as (value: unknown) => void)((SDV as AnyRecord).readers);
  (core.addSchemes as (value: unknown) => void)((SDV as AnyRecord).schemes);
  (core.addEnum as (value: unknown) => void)((SDV as AnyRecord).enums);

  initialized = true;
}

async function quiet<T>(run: () => Promise<T> | T): Promise<T> {
  const log = console.log;
  const info = console.info;
  console.log = () => {};
  console.info = () => {};
  try {
    return await run();
  } finally {
    console.log = log;
    console.info = info;
  }
}

async function decode(path: string): Promise<DecodedContent> {
  init();
  const buffer = await fetchAsset(path);
  const core = CORE as AnyRecord;

  try {
    return await quiet(() => (core.bufferToContents as (value: ArrayBuffer) => DecodedContent)(buffer));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const stack =
      error instanceof Error && error.stack
        ? error.stack
            .split('\n')
            .slice(1, 4)
            .map((line) => line.trim())
            .join(' ← ')
        : '';
    throw new Error(`${message}${stack ? `（${stack}）` : ''}`);
  }
}

const textureCache = new Map<string, Promise<HTMLCanvasElement>>();
const jsonCache = new Map<string, Promise<unknown>>();

export async function loadTexture(path: string): Promise<HTMLCanvasElement> {
  const cached = textureCache.get(path);
  if (cached) {
    return cached;
  }

  const promise = (async () => {
    const decoded = await decode(path);
    if (decoded.type !== 'Texture2D') {
      throw new Error(`${path} 不是贴图资源`);
    }

    const bitmap = await createImageBitmap(decoded.content);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('无法创建画布上下文');
    }
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    return canvas;
  })();

  textureCache.set(path, promise);
  promise.catch(() => textureCache.delete(path));
  return promise;
}

export async function loadXnbJson<T>(path: string): Promise<T> {
  const cached = jsonCache.get(path);
  if (cached) {
    return cached as Promise<T>;
  }

  const promise = (async () => {
    const decoded = await decode(path);
    const text = await decoded.content.text();
    return JSON.parse(text) as T;
  })();

  jsonCache.set(path, promise);
  promise.catch(() => jsonCache.delete(path));
  return promise as Promise<T>;
}

const tbinCache = new Map<string, Promise<ArrayBuffer>>();

// 读取地图 XNB（tBIN10 二进制地图）的原始字节
export async function loadTbin(path: string): Promise<ArrayBuffer> {
  const cached = tbinCache.get(path);
  if (cached) {
    return cached;
  }

  const promise = (async () => {
    const decoded = await decode(path);
    const blob = decoded.content as unknown as {
      data?: Uint8Array;
      arrayBuffer?: () => Promise<ArrayBuffer>;
    };
    if (blob.data) {
      const { buffer, byteOffset, byteLength } = blob.data;
      return buffer.slice(byteOffset, byteOffset + byteLength) as ArrayBuffer;
    }
    if (typeof blob.arrayBuffer === 'function') {
      return blob.arrayBuffer();
    }
    throw new Error(`${path} 不是地图资源`);
  })();

  tbinCache.set(path, promise);
  promise.catch(() => tbinCache.delete(path));
  return promise;
}

export function hasTexture(path: string): boolean {
  return textureCache.has(path);
}

export function clearXnbCache(): void {
  textureCache.clear();
  jsonCache.clear();
}
