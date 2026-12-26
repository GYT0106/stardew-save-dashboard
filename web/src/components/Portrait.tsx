import { useEffect, useRef } from 'react';
import { loadPortrait } from '../lib/npc';

interface PortraitProps {
  name: string;
  size?: number;
}

export function Portrait({ name, size = 64 }: PortraitProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;

    void loadPortrait(name).then((source) => {
      if (cancelled || !source || !ref.current) {
        return;
      }
      const ctx = ref.current.getContext('2d');
      if (!ctx) {
        return;
      }
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 64, 64);
      ctx.drawImage(source, 0, 0);
    });

    return () => {
      cancelled = true;
    };
  }, [name]);

  return <canvas ref={ref} width={64} height={64} className="portrait" style={{ width: size, height: size }} />;
}
