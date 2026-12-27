// 解析 xTile 的 tBIN10 二进制地图（与 xTile.Format.TbinFormat 一致的读取顺序）
import { t } from './i18n';

export interface TbinSize {
  w: number;
  h: number;
}

export interface TbinTileSheet {
  id: string;
  imageSource: string;
  sheetSize: TbinSize;
  tileSize: TbinSize;
  margin: TbinSize;
  spacing: TbinSize;
}

export interface TbinStaticTile {
  tileIndex: number;
}

export interface TbinTile {
  kind: 'static' | 'animated';
  sheet: string | null;
  tileIndex?: number;
  frames?: { sheet: string | null; tileIndex: number }[];
}

export interface TbinLayer {
  id: string;
  visible: boolean;
  layerSize: TbinSize;
  tileSize: TbinSize;
  tiles: (TbinTile | null)[];
}

export interface TbinMap {
  tileSheets: TbinTileSheet[];
  layers: TbinLayer[];
}

export function parseTbin(buffer: ArrayBuffer): TbinMap {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  let p = 0;

  const signature = String.fromCharCode(...bytes.subarray(0, 6));
  if (signature !== 'tBIN10') {
    throw new Error(t(`不是有效的 tBIN10 地图（${signature}）`, `Not a valid tBIN10 map (${signature})`));
  }
  p = 6;

  const decoder = new TextDecoder('utf-8');
  const readInt32 = (): number => {
    const value = view.getInt32(p, true);
    p += 4;
    return value;
  };
  const readUInt8 = (): number => bytes[p++];
  const readFloat = (): number => {
    const value = view.getFloat32(p, true);
    p += 4;
    return value;
  };
  const readString = (): string => {
    const length = readInt32();
    const text = decoder.decode(bytes.subarray(p, p + length));
    p += length;
    return text;
  };
  const readSize = (): TbinSize => ({ w: readInt32(), h: readInt32() });
  const skipProperties = (): void => {
    const count = readInt32();
    for (let i = 0; i < count; i++) {
      readString();
      const type = readUInt8();
      if (type === 0) {
        readUInt8();
      } else if (type === 1) {
        readInt32();
      } else if (type === 2) {
        readFloat();
      } else if (type === 3) {
        readString();
      } else {
        throw new Error(t(`未知的属性类型 ${type}`, `Unknown property type ${type}`));
      }
    }
  };
  const readStatic = (): TbinStaticTile => {
    const tileIndex = readInt32();
    readUInt8(); // 混合模式
    skipProperties();
    return { tileIndex };
  };

  readString(); // 地图 id
  readString(); // 地图描述
  skipProperties();

  const tileSheets: TbinTileSheet[] = [];
  const sheetCount = readInt32();
  for (let i = 0; i < sheetCount; i++) {
    const id = readString();
    readString(); // 描述
    const imageSource = readString();
    const sheetSize = readSize();
    const tileSize = readSize();
    const margin = readSize();
    const spacing = readSize();
    skipProperties();
    tileSheets.push({ id, imageSource, sheetSize, tileSize, margin, spacing });
  }

  const layers: TbinLayer[] = [];
  const layerCount = readInt32();
  for (let l = 0; l < layerCount; l++) {
    const id = readString();
    const visible = readUInt8() > 0;
    readString(); // 描述
    const layerSize = readSize();
    const tileSize = readSize();
    skipProperties();

    const tiles: (TbinTile | null)[] = new Array(layerSize.w * layerSize.h).fill(null);
    let currentSheet: string | null = null;
    let y = 0;
    while (y < layerSize.h) {
      let x = 0;
      while (x < layerSize.w) {
        const tag = String.fromCharCode(readUInt8());
        if (tag === 'S') {
          const tile = readStatic();
          tiles[y * layerSize.w + x] = { kind: 'static', sheet: currentSheet, tileIndex: tile.tileIndex };
          x++;
        } else if (tag === 'T') {
          currentSheet = readString();
        } else if (tag === 'N') {
          x += readInt32();
        } else if (tag === 'A') {
          const frameInterval = readInt32();
          void frameInterval;
          let remaining = readInt32();
          const frames: { sheet: string | null; tileIndex: number }[] = [];
          let frameSheet: string | null = null;
          while (remaining > 0) {
            const ch = String.fromCharCode(readUInt8());
            if (ch === 'T') {
              frameSheet = readString();
            } else if (ch === 'S') {
              frames.push({ sheet: frameSheet, tileIndex: readStatic().tileIndex });
              remaining--;
            } else {
              throw new Error(t(`动画帧标记错误：${ch}`, `Invalid animation frame marker: ${ch}`));
            }
          }
          skipProperties();
          tiles[y * layerSize.w + x] = { kind: 'animated', sheet: currentSheet, frames };
          x++;
        } else {
          throw new Error(t(`地图块标记错误：${tag}`, `Invalid map tile marker: ${tag}`));
        }
      }
      y++;
    }

    layers.push({ id, visible, layerSize, tileSize, tiles });
  }

  return { tileSheets, layers };
}
