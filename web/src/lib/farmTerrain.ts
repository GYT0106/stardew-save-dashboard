import type { FarmBuildingDto } from '../api/client';
import { farmMapFor } from './farmMaps';
import { parseTbin, type TbinTileSheet } from './tbin';
import { loadTexture, loadTbin } from './xnb';

const TILE = 16;

export interface FarmTerrain {
  canvas: HTMLCanvasElement;
  cols: number;
  rows: number;
}

const terrainCache = new Map<string, Promise<FarmTerrain | null>>();

async function buildTerrain(mapName: string): Promise<FarmTerrain | null> {
  const map = parseTbin(await loadTbin(`Maps/${mapName}.xnb`));

  const sheetMeta = new Map<string, TbinTileSheet>();
  const sheetImages = new Map<string, HTMLCanvasElement>();
  await Promise.all(
    map.tileSheets.map(async (sheet) => {
      sheetMeta.set(sheet.id, sheet);
      try {
        sheetImages.set(sheet.id, await loadTexture(`Maps/${sheet.imageSource}.xnb`));
      } catch {
        // 缺少贴图时跳过该图块集
      }
    }),
  );

  const base = map.layers[0];
  if (!base) {
    return null;
  }
  const cols = base.layerSize.w;
  const rows = base.layerSize.h;
  const canvas = document.createElement('canvas');
  canvas.width = cols * TILE;
  canvas.height = rows * TILE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }
  ctx.imageSmoothingEnabled = false;

  for (const layer of map.layers) {
    if (!layer.visible) {
      continue;
    }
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
        ctx.drawImage(image, sx, sy, meta.tileSize.w, meta.tileSize.h, x * TILE, y * TILE, TILE, TILE);
      }
    }
  }

  return { canvas, cols, rows };
}

export function loadFarmTerrain(whichFarm: string | undefined): Promise<FarmTerrain | null> {
  const info = farmMapFor(whichFarm);
  if (!info) {
    return Promise.resolve(null);
  }

  const cached = terrainCache.get(info.mapName);
  if (cached) {
    return cached;
  }

  const promise = buildTerrain(info.mapName).catch(() => null);
  terrainCache.set(info.mapName, promise);
  return promise;
}

const HOUSE_SPRITE_SIZE = 144;
const HOUSE_SPRITE_WIDTH = 160;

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
        bottom - HOUSE_SPRITE_SIZE,
        HOUSE_SPRITE_WIDTH,
        HOUSE_SPRITE_SIZE,
      );
    } catch {
      // 贴图缺失时跳过
    }
    return;
  }

  try {
    const texture = await loadTexture(`Buildings/${building.type}.xnb`);

    // 温室贴图左半边上下两帧：上=损坏、下=修复完成
    if (building.type === 'Greenhouse') {
      const frameW = 120;
      const frameH = 160;
      const sy = Math.min(160, texture.height - frameH);
      if (frameW <= texture.width && sy >= 0) {
        ctx.drawImage(texture, 0, sy, frameW, frameH, building.tileX * TILE, bottom - frameH, frameW, frameH);
      }
      return;
    }

    // 祝尼魔小屋贴图横向 4 种皮肤，取第一种
    if (building.type === 'Junimo Hut') {
      const size = 64;
      if (size <= texture.width && size <= texture.height) {
        ctx.drawImage(texture, 0, 0, size, size, building.tileX * TILE, bottom - size, size, size);
      }
      return;
    }

    // 只有贴图宽度正好等于建筑占地宽度时才按整张精灵绘制（部分建筑贴图包含多帧/组件）
    if (texture.width !== building.tilesWide * TILE) {
      return;
    }
    ctx.drawImage(texture, building.tileX * TILE, bottom - texture.height);
  } catch {
    // 模组建筑或缺失贴图时跳过
  }
}

export async function composeFarmMap(
  whichFarm: string | undefined,
  buildings: FarmBuildingDto[],
  houseUpgradeLevel: number,
): Promise<FarmTerrain | null> {
  const terrain = await loadFarmTerrain(whichFarm);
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

  return { canvas, cols: terrain.cols, rows: terrain.rows };
}
