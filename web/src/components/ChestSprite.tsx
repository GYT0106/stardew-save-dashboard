import { useEffect, useRef } from 'react';
import type { ChestDto, ModItemDto } from '../api/client';
import { loadTexture } from '../lib/xnb';
import { loadModImage } from './ItemIcon';

// 原版箱子在 Craftables.xnb 中的贴图索引（16x32 的大型可制作物）
const DEFAULT_CHEST_SPRITE: Record<string, number> = {
  '130': 130,
  Chest: 130,
  BigChest: 304,
  '256': 256,
  JunimoChest: 256,
  '248': 248,
  MiniShippingBin: 248,
  '216': 216,
  'Mini-Fridge': 216,
  MiniFridge: 216,
  '232': 232,
  StoneChest: 232,
  '328': 328,
  BigStoneChest: 328,
};

// 原版染色箱子的绘制层：白色底图(着色) + 底部白条 + 白色描边(不着色) + 箱盖(着色)
type ColorLayer =
  | { kind: 'sprite'; index: number; tinted: boolean }
  | { kind: 'strip'; y: number };

function stripY(baseIndex: number): number {
  return Math.floor(baseIndex / 8) * 32 + 53;
}

function colorLayersFor(chest: ChestDto, psi: number): ColorLayer[] | null {
  const itemId = chest.itemId;
  if (itemId === '130' || itemId === '(BC)130' || (psi === 130 && chest.name === 'Chest')) {
    return [
      { kind: 'sprite', index: 168, tinted: true },
      { kind: 'strip', y: stripY(168) },
      { kind: 'sprite', index: 177, tinted: false },
      { kind: 'sprite', index: 169, tinted: true },
    ];
  }
  if (itemId === 'BigChest' || itemId === '(BC)BigChest' || chest.specialChestType === 'BigChest') {
    return [
      { kind: 'sprite', index: 312, tinted: true },
      { kind: 'strip', y: stripY(312) },
      { kind: 'sprite', index: 321, tinted: false },
      { kind: 'sprite', index: 313, tinted: true },
    ];
  }
  if (itemId === '232' || itemId === '(BC)232' || (psi === 232 && chest.name === 'StoneChest')) {
    return [
      { kind: 'sprite', index: 232, tinted: true },
      { kind: 'strip', y: stripY(232) },
      { kind: 'sprite', index: 241, tinted: false },
      { kind: 'sprite', index: 233, tinted: true },
    ];
  }
  if (itemId === 'BigStoneChest' || itemId === '(BC)BigStoneChest' || (psi === 328 && chest.name === 'BigStoneChest')) {
    return [
      { kind: 'sprite', index: 328, tinted: true },
      { kind: 'strip', y: stripY(328) },
      { kind: 'sprite', index: 337, tinted: false },
      { kind: 'sprite', index: 329, tinted: true },
    ];
  }
  return null;
}

export function ChestSprite({
  chest,
  modItem,
  size = 36,
}: {
  chest: ChestDto;
  modItem: ModItemDto | null;
  size?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    let cancelled = false;

    const psi =
      chest.parentSheetIndex !== undefined && chest.parentSheetIndex >= 0
        ? chest.parentSheetIndex
        : (DEFAULT_CHEST_SPRITE[chest.itemId] ?? DEFAULT_CHEST_SPRITE[chest.name] ?? -1);

    const r = chest.colorR ?? 0;
    const g = chest.colorG ?? 0;
    const b = chest.colorB ?? 0;
    const a = chest.colorA ?? 255;
    const colored = a > 0 && (r !== 0 || g !== 0 || b !== 0);
    const layers = colored ? colorLayersFor(chest, psi) : null;

    // 离屏画布用于按原版方式给单层贴图乘算着色
    const tintCanvas = document.createElement('canvas');
    tintCanvas.width = canvas.width;
    tintCanvas.height = canvas.height;
    const tintCtx = tintCanvas.getContext('2d');

    const drawLayer = (
      ctx: CanvasRenderingContext2D,
      texture: CanvasImageSource,
      sx: number,
      sy: number,
      sw: number,
      sh: number,
      tinted: boolean,
    ): void => {
      if (!tinted || !tintCtx) {
        ctx.drawImage(texture, sx, sy, sw, sh, 16, 0, 32, 64);
        return;
      }
      tintCtx.imageSmoothingEnabled = false;
      tintCtx.globalCompositeOperation = 'source-over';
      tintCtx.clearRect(0, 0, tintCanvas.width, tintCanvas.height);
      tintCtx.drawImage(texture, sx, sy, sw, sh, 16, 0, 32, 64);
      tintCtx.globalCompositeOperation = 'multiply';
      tintCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      tintCtx.fillRect(0, 0, tintCanvas.width, tintCanvas.height);
      tintCtx.globalCompositeOperation = 'destination-in';
      tintCtx.drawImage(texture, sx, sy, sw, sh, 16, 0, 32, 64);
      tintCtx.globalCompositeOperation = 'source-over';
      ctx.drawImage(tintCanvas, 0, 0);
    };

    const drawVanilla = (): void => {
      if (psi < 0) {
        return;
      }
      void loadTexture('TileSheets/Craftables.xnb')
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

          if (layers) {
            for (const layer of layers) {
              if (layer.kind === 'strip') {
                if (layer.y + 11 <= texture.height) {
                  // 原版在箱子底部叠一条 16x11 的白色高光条（世界坐标 y*64+20，即贴图 y=21）
                  ctx.drawImage(texture, 0, layer.y, 16, 11, 16, 42, 32, 22);
                }
                continue;
              }
              const sx = (layer.index % 8) * 16;
              const sy = Math.floor(layer.index / 8) * 32;
              if (sx + 16 <= texture.width && sy + 32 <= texture.height) {
                drawLayer(ctx, texture, sx, sy, 16, 32, layer.tinted);
              }
            }
            return;
          }

          const sx = (psi % 8) * 16;
          const sy = Math.floor(psi / 8) * 32;
          if (sx + 16 <= texture.width && sy + 32 <= texture.height) {
            drawLayer(ctx, texture, sx, sy, 16, 32, false);
          }
        })
        .catch(() => {
          // 贴图缺失时保持空图标
        });
    };

    // 模组箱子：使用模组自带贴图绘制
    if (modItem?.texture) {
      const texturePath = modItem.texture;
      void loadModImage(texturePath)
        .then((img) => {
          if (cancelled) {
            return;
          }
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            return;
          }
          const cellWidth = modItem.cellWidth ?? 16;
          const cellHeight = modItem.cellHeight ?? 32;
          const cols = Math.max(1, Math.floor(img.width / cellWidth));
          const index = Math.max(0, modItem.spriteIndex);
          const sx = (index % cols) * cellWidth;
          const sy = Math.floor(index / cols) * cellHeight;
          if (sx >= img.width || sy >= img.height) {
            drawVanilla();
            return;
          }
          const sw = Math.min(cellWidth, img.width - sx);
          const sh = Math.min(cellHeight, img.height - sy);
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          drawLayer(ctx, img, sx, sy, sw, sh, colored);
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
  }, [chest, modItem]);

  return (
    <canvas
      ref={canvasRef}
      width={64}
      height={64}
      className="chest-sprite"
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}
