import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { GiftSection } from '../lib/giftTastes';
import { t } from '../lib/i18n';

export function GiftTipContent({ displayName, sections }: { displayName: string; sections: GiftSection[] }) {
  return (
    <>
      <span className="gift-tip-title">
        {t(`${displayName} 喜欢的礼物`, `Gifts ${displayName} likes`)}
      </span>
      {sections.length > 0 ? (
        sections.map((section) => (
          <span key={section.kind} className="gift-group">
            <span className={`gift-label ${section.kind}`}>{section.label}</span>
            <span className="gift-items">{section.items.join(t('、', ', '))}</span>
          </span>
        ))
      ) : (
        <span className="gift-items">{t('暂无礼物偏好数据', 'No gift preference data')}</span>
      )}
    </>
  );
}

export interface GiftHoverState {
  displayName: string;
  sections: GiftSection[];
  x: number;
  y: number;
}

// 通过 portal 悬浮显示礼物偏好，避免被滚动列表裁剪
export function GiftTooltipPortal({ hover }: { hover: GiftHoverState | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    if (!hover) {
      setPos(null);
      return;
    }
    const el = ref.current;
    if (!el) {
      return;
    }
    const rect = el.getBoundingClientRect();
    const left = Math.max(8, Math.min(hover.x + 14, window.innerWidth - rect.width - 8));
    const top = Math.max(8, Math.min(hover.y + 14, window.innerHeight - rect.height - 8));
    setPos((prev) => (prev && prev.left === left && prev.top === top ? prev : { left, top }));
  }, [hover]);

  if (!hover) {
    return null;
  }

  return createPortal(
    <div
      ref={ref}
      className="gift-tip floating"
      style={{ left: pos?.left ?? hover.x + 14, top: pos?.top ?? hover.y + 14 }}
      role="tooltip"
    >
      <GiftTipContent displayName={hover.displayName} sections={hover.sections} />
    </div>,
    document.body,
  );
}
