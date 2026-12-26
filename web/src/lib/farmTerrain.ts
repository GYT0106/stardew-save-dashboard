import type { FarmBuildingDto } from '../api/client';
import { farmMapFor } from './farmMaps';
import { parseTbin, type TbinTileSheet } from './tbin';
import { loadTexture, loadTbin } from './xnb';

/** 地图在画布上的每格像素（源贴图 16px，按 2 倍渲染以保证放大后依然清晰） */
export const TILE = 32;
/** 画布相对源贴图的放大倍数 */
const SPRITE_SCALE = TILE / 16;
/** 组件排版时每格的逻辑像素 */
export const BASE_TILE = 16;

export interface FarmTerrain {
  canvas: HTMLCanvasElement;
  cols: number;
  rows: number;
  /** 画布左上角对应的地图格子坐标（室内地图会裁掉空白区域） */
  originX: number;
  originY: number;
}

const terrainCache = new Map<string, Promise<FarmTerrain | null>>();

// 与游戏一致：只绘制 Back/Buildings/Front/AlwaysFront 系列图层，Paths 图层仅用于寻路与生成规则，不显示
const DRAWN_LAYER_PREFIXES = ['Back', 'Buildings', 'Front', 'AlwaysFront'];

function isDrawnLayer(layerId: string): boolean {
  return DRAWN_LAYER_PREFIXES.some((prefix) => layerId.startsWith(prefix));
}

async function buildTerrain(mapName: string): Promise<FarmTerrain | null> {
  const map = parseTbin(await loadTbin(`Maps/${mapName}.xnb`));

  const sheetMeta = new Map<string, TbinTileSheet>();
  const sheetImages = new Map<string, HTMLCanvasElement>();
  await Promise.all(
    map.tileSheets.map(async (sheet) => {
      sheetMeta.set(sheet.id, sheet);
      const source = sheet.imageSource.replace(/\\/g, '/');
      try {
        sheetImages.set(sheet.id, await loadTexture(`Maps/${source}.xnb`));
      } catch {
        // 缺少贴图时跳过该图块集
      }
    }),
  );

  const base = map.layers[0];
  if (!base) {
    return null;
  }
  const layers = map.layers.filter((layer) => layer.visible && isDrawnLayer(layer.id));
  if (layers.length === 0) {
    return null;
  }

  // 计算有效图块范围，裁掉四周空白（例如农舍 2 级地图的房屋只占中间一块区域）
  let minX = base.layerSize.w;
  let minY = base.layerSize.h;
  let maxX = -1;
  let maxY = -1;
  for (const layer of layers) {
    for (let y = 0; y < layer.layerSize.h; y++) {
      for (let x = 0; x < layer.layerSize.w; x++) {
        if (layer.tiles[y * layer.layerSize.w + x]) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  }
  if (maxX < minX || maxY < minY) {
    return null;
  }

  const originX = Math.max(0, minX - 1);
  const originY = Math.max(0, minY - 1);
  const endX = Math.min(base.layerSize.w - 1, maxX + 1);
  const endY = Math.min(base.layerSize.h - 1, maxY + 1);
  const cols = endX - originX + 1;
  const rows = endY - originY + 1;

  const canvas = document.createElement('canvas');
  canvas.width = cols * TILE;
  canvas.height = rows * TILE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }
  ctx.imageSmoothingEnabled = false;

  for (const layer of layers) {
    for (let y = 0; y < layer.layerSize.h; y++) {
      for (let x = 0; x < layer.layerSize.w; x++) {
        const tile = layer.tiles[y * layer.layerSize.w + x];
        if (!tile) {
          continue;
        }
        let sheetId: string | null;
        let tileIndex: number;
        if (tile.kind === 'static') {
          sheetId = tile.sheet;
          tileIndex = tile.tileIndex ?? -1;
        } else {
          const frame = tile.frames?.[0];
          sheetId = frame?.sheet ?? tile.sheet;
          tileIndex = frame?.tileIndex ?? -1;
        }
        if (sheetId === null || tileIndex < 0) {
          continue;
        }
        const meta = sheetMeta.get(sheetId);
        const image = sheetImages.get(sheetId);
        if (!meta || !image) {
          continue;
        }
        const sheetCols = meta.sheetSize.w;
        if (sheetCols <= 0) {
          continue;
        }
        const col = tileIndex % sheetCols;
        const row = Math.floor(tileIndex / sheetCols);
        const sx = meta.margin.w + col * (meta.tileSize.w + meta.spacing.w);
        const sy = meta.margin.h + row * (meta.tileSize.h + meta.spacing.h);
        if (sx + meta.tileSize.w > image.width || sy + meta.tileSize.h > image.height) {
          continue;
        }
        ctx.drawImage(
          image,
          sx,
          sy,
          meta.tileSize.w,
          meta.tileSize.h,
          (x - originX) * TILE,
          (y - originY) * TILE,
          TILE,
          TILE,
        );
      }
    }
  }

  return { canvas, cols, rows, originX, originY };
}

export function loadTerrain(mapName: string): Promise<FarmTerrain | null> {
  const cached = terrainCache.get(mapName);
  if (cached) {
    return cached;
  }

  const promise = buildTerrain(mapName).catch(() => null);
  terrainCache.set(mapName, promise);
  return promise;
}

export function loadFarmTerrain(whichFarm: string | undefined): Promise<FarmTerrain | null> {
  const info = farmMapFor(whichFarm);
  if (!info) {
    return Promise.resolve(null);
  }
  return loadTerrain(info.mapName);
}

const HOUSE_SPRITE_SIZE = 144;
const HOUSE_SPRITE_WIDTH = 160;

const cleanedCoopTextures = new Map<string, HTMLCanvasElement>();

// 鸡舍类贴图右下角有一块纯白占位（游戏内由动物门覆盖），渲染时替换成深色门洞
function cleanCoopTexture(type: string, source: HTMLCanvasElement): HTMLCanvasElement {
  const cached = cleanedCoopTextures.get(type);
  if (cached) {
    return cached;
  }
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return source;
  }
  ctx.drawImage(source, 0, 0);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 200 && data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 235) {
      data[i] = 43;
      data[i + 1] = 27;
      data[i + 2] = 16;
    }
  }
  ctx.putImageData(image, 0, 0);
  cleanedCoopTextures.set(type, canvas);
  return canvas;
}

async function drawBuilding(
  ctx: CanvasRenderingContext2D,
  building: FarmBuildingDto,
  houseUpgradeLevel: number,
): Promise<void> {
  const bottom = (building.tileY + building.tilesHigh) * TILE;

  if (building.type === 'Farmhouse') {
    try {
      const texture = await loadTexture('Buildings/houses.xnb');
      const frame = Math.min(Math.max(houseUpgradeLevel, 0), 2);
      const sy = frame * HOUSE_SPRITE_SIZE;
      if (sy + HOUSE_SPRITE_SIZE > texture.height) {
        return;
      }
      ctx.drawImage(
        texture,
        0,
        sy,
        HOUSE_SPRITE_WIDTH,
        HOUSE_SPRITE_SIZE,
        building.tileX * TILE,
        bottom - HOUSE_SPRITE_SIZE * SPRITE_SCALE,
        HOUSE_SPRITE_WIDTH * SPRITE_SCALE,
        HOUSE_SPRITE_SIZE * SPRITE_SCALE,
      );
    } catch {
      // 贴图缺失时跳过
    }
    return;
  }

  try {
    let texture = await loadTexture(`Buildings/${building.type}.xnb`);
    if (building.type === 'Coop' || building.type === 'Big Coop' || building.type === 'Deluxe Coop') {
      texture = cleanCoopTexture(building.type, texture);
    }

    // 温室贴图左半边上下两帧：上=损坏、下=修复完成
    if (building.type === 'Greenhouse') {
      const frameW = 120;
      const frameH = 160;
      const sy = Math.min(160, texture.height - frameH);
      if (frameW <= texture.width && sy >= 0) {
        ctx.drawImage(
          texture,
          0,
          sy,
          frameW,
          frameH,
          building.tileX * TILE,
          bottom - frameH * SPRITE_SCALE,
          frameW * SPRITE_SCALE,
          frameH * SPRITE_SCALE,
        );
      }
      return;
    }

    // 祝尼魔小屋贴图横向 4 种皮肤，取第一种
    if (building.type === 'Junimo Hut') {
      const size = 64;
      if (size <= texture.width && size <= texture.height) {
        ctx.drawImage(
          texture,
          0,
          0,
          size,
          size,
          building.tileX * TILE,
          bottom - size * SPRITE_SCALE,
          size * SPRITE_SCALE,
          size * SPRITE_SCALE,
        );
      }
      return;
    }

    // 只有贴图宽度正好等于建筑占地宽度时才按整张精灵绘制（部分建筑贴图包含多帧/组件）
    if (texture.width !== building.tilesWide * 16) {
      return;
    }
    ctx.drawImage(
      texture,
      building.tileX * TILE,
      bottom - texture.height * SPRITE_SCALE,
      texture.width * SPRITE_SCALE,
      texture.height * SPRITE_SCALE,
    );
  } catch {
    // 模组建筑或缺失贴图时跳过
  }
}

export async function composeFarmMap(
  mapName: string,
  buildings: FarmBuildingDto[],
  houseUpgradeLevel: number,
): Promise<FarmTerrain | null> {
  const terrain = await loadTerrain(mapName);
  if (!terrain) {
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = terrain.canvas.width;
  canvas.height = terrain.canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(terrain.canvas, 0, 0);

  // 按纵坐标排序，靠下的建筑覆盖靠上的
  const sorted = [...buildings].sort((a, b) => a.tileY + a.tilesHigh - (b.tileY + b.tilesHigh));
  for (const building of sorted) {
    await drawBuilding(ctx, building, houseUpgradeLevel);
  }

  return {
    canvas,
    cols: terrain.cols,
    rows: terrain.rows,
    originX: terrain.originX,
    originY: terrain.originY,
  };
}

export async function composeInteriorMap(mapName: string): Promise<FarmTerrain | null> {
  return loadTerrain(mapName);
}
