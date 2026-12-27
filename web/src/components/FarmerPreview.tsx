import { useEffect, useRef, useState } from 'react';
import type { FarmerAssets } from '../lib/farmer/assets';
import {
  FACING_DOWN,
  FACING_LEFT,
  FACING_RIGHT,
  FACING_UP,
  FARMER_CANVAS_HEIGHT,
  FARMER_CANVAS_WIDTH,
  describeOutfit,
  renderFarmer,
  walkFrames,
} from '../lib/farmer/render';
import type { FarmerData } from '../lib/save';
import { t } from '../lib/i18n';

interface FarmerPreviewProps {
  farmer: FarmerData;
  assets: FarmerAssets | null;
}

const FACING_OPTIONS = [
  { value: FACING_DOWN, zh: '正面', en: 'Front' },
  { value: FACING_RIGHT, zh: '右侧', en: 'Right' },
  { value: FACING_UP, zh: '背面', en: 'Back' },
  { value: FACING_LEFT, zh: '左侧', en: 'Left' },
];

export function FarmerPreview({ farmer, assets }: FarmerPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [facing, setFacing] = useState<number>(FACING_DOWN);
  const [walking, setWalking] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!walking) {
      setStep(0);
      return;
    }

    const timer = window.setInterval(() => {
      setStep((current) => (current + 1) % 4);
    }, 200);

    return () => window.clearInterval(timer);
  }, [walking]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !assets) {
      return;
    }

    const frame = walking ? walkFrames(facing)[step] : undefined;
    renderFarmer(canvas, assets, farmer, { facing, frame });
  }, [assets, farmer, facing, walking, step]);

  const outfit = assets ? describeOutfit(assets, farmer) : [];

  return (
    <>
      <div className="farmer-stage">
        <canvas
          ref={canvasRef}
          width={FARMER_CANVAS_WIDTH}
          height={FARMER_CANVAS_HEIGHT}
          className="farmer-canvas"
        />
        <div className="farmer-controls">
          {FACING_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`btn small${facing === option.value ? ' active' : ''}`}
              onClick={() => setFacing(option.value)}
            >
              {t(option.zh, option.en)}
            </button>
          ))}
          <button
            type="button"
            className={`btn small${walking ? ' active' : ''}`}
            onClick={() => setWalking((current) => !current)}
          >
            {walking ? t('停止', 'Stop') : t('行走', 'Walk')}
          </button>
        </div>
      </div>

      {outfit.length > 0 ? (
        <dl className="outfit-list">
          {outfit.map((item) => (
            <div key={item.label} style={{ display: 'contents' }}>
              <dt>{item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="hint">{t('正在加载游戏贴图…', 'Loading game sprites…')}</p>
      )}
    </>
  );
}
