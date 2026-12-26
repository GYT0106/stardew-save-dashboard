import { useEffect, useRef } from 'react';
import { modAssetUrl, type InventoryItemDto, type ModItemDto } from '../api/client';
import { loadTexture } from '../lib/xnb';

const modImageCache = new Map<string, Promise<HTMLImageElement>>();

function loadModImage(path: string): Promise<HTMLImageElement> {
  let promise = modImageCache.get(path);
  if (!promise) {
    promise = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`模组贴图加载失败：${path}`));
      img.src = modAssetUrl(path);
    });
    promise.catch(() => modImageCache.delete(path));
    modImageCache.set(path, promise);
  }
  return promise;
}

interface IconSpec {
  sheet: string;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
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
  'Slingshot',
  'Shears',
  'MilkPail',
  'ReturnScepter',
]);

function tileSpec(sheet: string, index: number, cols: number, size: number): IconSpec {
  return {
    sheet,
    sx: (index % cols) * size,
    sy: Math.floor(index / cols) * size,
    sw: size,
    sh: size,
  };
}

function iconSpec(item: InventoryItemDto): IconSpec | null {
  const menuIndex = item.menuIndex >= 0 ? item.menuIndex : item.parentSheetIndex;

  if (item.type === 'MeleeWeapon' || item.type === 'Weapon') {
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

    // 模组物品：使用模组自带贴图与 SpriteIndex 绘制
    if (modItem) {
      const texture = modItem.texture;
      if (!texture) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }

      void loadModImage(texture)
        .then((img) => {
          if (cancelled || !canvas) {
            return;
          }
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            return;
          }
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          const cellH = modItem.bigCraftable ? 32 : 16;
          const cols = Math.max(1, Math.floor(img.width / 16));
          const index = Math.max(0, modItem.spriteIndex);
          const sx = (index % cols) * 16;
          const sy = Math.floor(index / cols) * cellH;
          if (sx + 16 > img.width || sy + cellH > img.height) {
            return;
          }
          if (modItem.bigCraftable) {
            ctx.drawImage(img, sx, sy, 16, cellH, 16, 0, 32, 64);
          } else {
            ctx.drawImage(img, sx, sy, 16, 16, 0, 0, canvas.width, canvas.height);
          }
        })
        .catch(() => {
          // 贴图缺失时保持空槽
        });

      return () => {
        cancelled = true;
      };
    }

    const spec = iconSpec(item);
    if (!spec) {
      return;
    }

    void loadTexture(spec.sheet)
      .then((texture) => {
        if (cancelled || !canvas) {
          return;
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return;
        }

        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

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

        if (spec.sx + spec.sw > texture.width || spec.sy + spec.sh > texture.height) {
          return;
        }

        if (spec.tall) {
          // 大型可制作物：16x32 的贴图按 2 倍绘制并居中
          ctx.drawImage(texture, spec.sx, spec.sy, spec.sw, spec.sh, 16, 0, 32, 64);
          return;
        }

        ctx.drawImage(texture, spec.sx, spec.sy, spec.sw, spec.sh, 0, 0, canvas.width, canvas.height);
      })
      .catch(() => {
        // 贴图缺失时保持空槽
      });

    return () => {
      cancelled = true;
    };
  }, [item, modItem]);

  return <canvas ref={canvasRef} width={64} height={64} className="item-icon" />;
}
