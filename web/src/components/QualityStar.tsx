import { useEffect, useRef } from 'react';
import { loadTexture } from '../lib/xnb';

// 原版品质星星来自 LooseSprites/Cursors 贴图：银星 / 金星 / 铱星（8x8）
const STAR_RECT: Record<number, { sx: number; sy: number }> = {
  1: { sx: 338, sy: 400 },
  2: { sx: 346, sy: 400 },
  3: { sx: 354, sy: 400 },
  4: { sx: 346, sy: 392 },
};

export function QualityStar({ quality }: { quality: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const rect = STAR_RECT[quality];
    if (!rect) {
      return;
    }

    let cancelled = false;

    void loadTexture('LooseSprites/Cursors.xnb')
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
        ctx.drawImage(texture, rect.sx, rect.sy, 8, 8, 0, 0, canvas.width, canvas.height);
      })
      .catch(() => {
        // 贴图缺失时不显示星星
      });

    return () => {
      cancelled = true;
    };
  }, [quality]);

  return <canvas ref={canvasRef} width={24} height={24} className="quality-star" aria-hidden="true" />;
}
