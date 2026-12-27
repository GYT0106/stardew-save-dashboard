import { useEffect, useRef } from 'react';
import { modAssetUrl, type InventoryItemDto, type ModItemDto } from '../api/client';
import { findItemSprite, loadItemSprites, type SpriteKind, type SpriteTables } from '../lib/itemSprites';
import { t } from '../lib/i18n';
import { loadTexture } from '../lib/xnb';

const modImageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadModImage(path: string): Promise<HTMLImageElement> {
  let promise = modImageCache.get(path);
  if (!promise) {
    promise = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(t(`模组贴图加载失败：${path}`, `Failed to load mod sprite: ${path}`)));
      img.src = modAssetUrl(path);
    });
    promise.catch(() => modImageCache.delete(path));
    modImageCache.set(path, promise);
  }
  return promise;
}

interface IconSpec {
  sheet: string;
  sx?: number;
  sy?: number;
  sw: number;
  sh: number;
  // 按标准格子排列的贴图索引（列数按贴图实际宽度计算）
  index?: number;
  kind?: SpriteKind;
  // 家具等直接指定贴图区域
  rect?: { x: number; y: number; w: number; h: number };
  tall?: boolean;
  dynamic?: boolean;
}

const TOOL_TYPES = new Set([
  'Pickaxe',
  'Axe',
  'Hoe',
  'WateringCan',
  'FishingRod',
  'Pan',
  'Wand',
  'Shears',
  'MilkPail',
  'ReturnScepter',
  'TrashCan',
]);

// 弹弓虽然属于工具，但游戏里它的图标绘制在武器贴图（TileSheets/weapons）上
const WEAPON_SHEET_TYPES = new Set(['MeleeWeapon', 'Weapon', 'Slingshot']);

function tileSpec(sheet: string, index: number, cols: number, size: number): IconSpec {
  return {
    sheet,
    sx: (index % cols) * size,
    sy: Math.floor(index / cols) * size,
    sw: size,
    sh: size,
  };
}

function iconSpec(item: InventoryItemDto, sprites: SpriteTables | null): IconSpec | null {
  const menuIndex = item.menuIndex >= 0 ? item.menuIndex : item.parentSheetIndex;

  // 家具：存档里记录了 defaultSourceRect，按该区域从家具贴图中裁切
  if (item.type.includes('Furniture') && (item.sourceWidth ?? 0) > 0 && (item.sourceHeight ?? 0) > 0) {
    return {
      sheet: 'TileSheets/furniture.xnb',
      rect: {
        x: item.sourceX ?? 0,
        y: item.sourceY ?? 0,
        w: item.sourceWidth ?? 0,
        h: item.sourceHeight ?? 0,
      },
      sw: item.sourceWidth ?? 0,
      sh: item.sourceHeight ?? 0,
    };
  }

  // 优先按游戏数据表里的贴图与精灵索引绘制（工具用 MenuSpriteIndex，服装/饰品/大制作物各自有默认贴图）
  const dataSprite = sprites ? findItemSprite(sprites, item) : null;
  if (dataSprite) {
    return {
      sheet: dataSprite.sheet,
      index: dataSprite.index,
      sw: dataSprite.kind === 'shirt' ? 8 : 16,
      sh: dataSprite.kind === 'tall' ? 32 : dataSprite.kind === 'shirt' ? 8 : 16,
      kind: dataSprite.kind,
      tall: dataSprite.kind === 'tall',
    };
  }

  if (item.type === 'Hat') {
    if (item.parentSheetIndex < 0) {
      return null;
    }
    return {
      sheet: 'Characters/Farmer/hats.xnb',
      sx: 0,
      sy: 0,
      sw: 20,
      sh: 20,
      dynamic: true,
    };
  }

  if (WEAPON_SHEET_TYPES.has(item.type)) {
    return menuIndex >= 0 ? tileSpec('TileSheets/weapons.xnb', menuIndex, 8, 16) : null;
  }

  if (TOOL_TYPES.has(item.type) || item.menuIndex >= 0) {
    return menuIndex >= 0 ? tileSpec('TileSheets/tools.xnb', menuIndex, 21, 16) : null;
  }

  if (item.type === 'Trinket') {
    return item.parentSheetIndex >= 0
      ? tileSpec('TileSheets/Objects_2.xnb', item.parentSheetIndex, 8, 16)
      : null;
  }

  if (item.bigCraftable) {
    if (item.parentSheetIndex < 0) {
      return null;
    }
    const col = item.parentSheetIndex % 8;
    const row = Math.floor(item.parentSheetIndex / 8);
    return { sheet: 'TileSheets/Craftables.xnb', sx: col * 16, sy: row * 32, sw: 16, sh: 32, tall: true };
  }

  const idx = item.parentSheetIndex >= 0 ? item.parentSheetIndex : menuIndex;
  if (idx < 0) {
    return null;
  }

  if (idx < 936) {
    return tileSpec('Maps/springobjects.xnb', idx, 24, 16);
  }

  const secondIndex = idx >= 2000 ? idx - 2000 : idx % 160;
  return tileSpec('TileSheets/Objects_2.xnb', secondIndex, 8, 16);
}

interface ItemIconProps {
  item: InventoryItemDto;
  modItem?: ModItemDto | null;
}

export function ItemIcon({ item, modItem }: ItemIconProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    let cancelled = false;

    // 原版贴图绘制；模组贴图缺失或越界时也回退到这里
    const drawVanilla = (): void => {
      void loadItemSprites().then((sprites) => {
        if (cancelled) {
          return;
        }
        const spec = iconSpec(item, sprites);
        if (!spec) {
          const ctx = canvas.getContext('2d');
          ctx?.clearRect(0, 0, canvas.width, canvas.height);
          return;
        }

        void loadTexture(spec.sheet)
          .then((texture) => {
            if (cancelled) {
              return;
            }
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              return;
            }

            ctx.imageSmoothingEnabled = false;
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            if (spec.rect) {
              // 家具等大尺寸贴图：等比缩放到画布内并居中
              const { x, y, w, h } = spec.rect;
              if (x + w <= texture.width && y + h <= texture.height && w > 0 && h > 0) {
                const scale = Math.min(canvas.width / w, canvas.height / h);
                const dw = Math.round(w * scale);
                const dh = Math.round(h * scale);
                ctx.drawImage(texture, x, y, w, h, Math.round((canvas.width - dw) / 2), Math.round((canvas.height - dh) / 2), dw, dh);
              }
              return;
            }

            if (spec.dynamic) {
              // 帽子贴图每格 20x20，按贴图宽度计算列数
              const cols = Math.max(1, Math.floor(texture.width / 20));
              const index = item.parentSheetIndex;
              const sx = (index % cols) * 20;
              const sy = Math.floor(index / cols) * 20;
              if (sx + 20 <= texture.width && sy + 20 <= texture.height) {
                ctx.drawImage(texture, sx, sy, 20, 20, 0, 0, canvas.width, canvas.height);
              }
              return;
            }

            if (spec.index !== undefined) {
              if (spec.kind === 'shirt') {
                // 衬衫：左半张贴图内每格 8x8、行高 32，按 4 倍居中绘制
                const halfWidth = Math.floor(texture.width / 2);
                const cols = Math.max(1, Math.floor(halfWidth / 8));
                const sx = (spec.index % cols) * 8;
                const sy = Math.floor(spec.index / cols) * 32;
                if (sx + 8 <= halfWidth && sy + 8 <= texture.height) {
                  ctx.drawImage(texture, sx, sy, 8, 8, 16, 16, 32, 32);
                }
                return;
              }
              if (spec.kind === 'pants') {
                // 裤子：原版贴图中每 192px 宽一格，纵向每 688px 一行并偏移 672
                const cols = Math.max(1, Math.floor(texture.width / 192));
                const sx = 192 * (spec.index % cols);
                const sy = 688 * Math.floor(spec.index / cols) + 672;
                if (sx + 16 <= texture.width && sy + 16 <= texture.height) {
                  ctx.drawImage(texture, sx, sy, 16, 16, 0, 0, canvas.width, canvas.height);
                }
                return;
              }
              // 标准格子贴图：按贴图实际宽度计算列数
              const cols = Math.max(1, Math.floor(texture.width / spec.sw));
              const sx = (spec.index % cols) * spec.sw;
              const sy = Math.floor(spec.index / cols) * spec.sh;
              if (sx + spec.sw > texture.width || sy + spec.sh > texture.height) {
                return;
              }
              if (spec.tall) {
                // 大型可制作物：16x32 的贴图按 2 倍绘制并居中
                ctx.drawImage(texture, sx, sy, spec.sw, spec.sh, 16, 0, 32, 64);
              } else {
                ctx.drawImage(texture, sx, sy, spec.sw, spec.sh, 0, 0, canvas.width, canvas.height);
              }
              return;
            }

            const sx = spec.sx ?? 0;
            const sy = spec.sy ?? 0;
            if (sx + spec.sw > texture.width || sy + spec.sh > texture.height) {
              return;
            }

            if (spec.tall) {
              // 大型可制作物：16x32 的贴图按 2 倍绘制并居中
              ctx.drawImage(texture, sx, sy, spec.sw, spec.sh, 16, 0, 32, 64);
              return;
            }

            ctx.drawImage(texture, sx, sy, spec.sw, spec.sh, 0, 0, canvas.width, canvas.height);
          })
          .catch(() => {
            // 贴图缺失时保持空槽
          });
      });
    };

    // 模组物品：使用模组自带贴图与 SpriteIndex 绘制
    if (modItem?.texture) {
      const texture = modItem.texture;
      const cellWidth = modItem.cellWidth ?? 16;
      const cellHeight = modItem.cellHeight ?? (modItem.bigCraftable ? 32 : 16);

      void loadModImage(texture)
        .then((img) => {
          if (cancelled) {
            return;
          }
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            return;
          }

          const cols = Math.max(1, Math.floor(img.width / cellWidth));
          const index = Math.max(0, modItem.spriteIndex);
          const sx = (index % cols) * cellWidth;
          const sy = Math.floor(index / cols) * cellHeight;
          if (sx >= img.width || sy >= img.height) {
            drawVanilla();
            return;
          }

          // 个别模组贴图尺寸略小于标准格子（如 15x16），按实际可用区域裁剪
          const sw = Math.min(cellWidth, img.width - sx);
          const sh = Math.min(cellHeight, img.height - sy);

          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          if (modItem.bigCraftable) {
            ctx.drawImage(img, sx, sy, sw, sh, 16, 0, 32, 64);
          } else {
            ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
          }
        })
        .catch(() => {
          if (!cancelled) {
            drawVanilla();
          }
        });

      return () => {
        cancelled = true;
      };
    }

    drawVanilla();

    return () => {
      cancelled = true;
    };
  }, [item, modItem]);

  return <canvas ref={canvasRef} width={64} height={64} className="item-icon" />;
}
