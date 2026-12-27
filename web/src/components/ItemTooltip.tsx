import { createPortal } from 'react-dom';

export interface TooltipItem {
  name: string;
  nameEn: string;
  description: string;
  stack: number;
  quality: number;
  ammo?: { name: string; stack: number } | null;
}

export interface TooltipState {
  item: TooltipItem;
  x: number;
  y: number;
}

const QUALITY_CLASS: Record<number, string> = {
  1: 'q1',
  2: 'q2',
  3: 'q3',
  4: 'q4',
};

const QUALITY_LABEL: Record<number, string> = {
  1: '银星',
  2: '金星',
  3: '铱星',
  4: '铱星',
};

// 与原版一致的物品悬停提示（通过 portal 挂到 body，避免被面板样式影响定位）
export function ItemTooltip({ tooltip }: { tooltip: TooltipState | null }) {
  if (!tooltip) {
    return null;
  }

  const { item, x, y } = tooltip;
  const width = 280;
  const left = Math.max(8, Math.min(x + 18, window.innerWidth - width - 8));
  const top = Math.max(8, Math.min(y + 18, window.innerHeight - 170));

  return createPortal(
    <div className="item-tooltip" style={{ left, top }}>
      <div
        className={`item-tooltip-name${item.quality > 0 ? ` ${QUALITY_CLASS[item.quality] ?? 'q1'}` : ''}`}
      >
        {item.name}
        {item.quality > 0 ? `（${QUALITY_LABEL[item.quality] ?? ''}）` : ''}
      </div>
      {item.description ? <div className="item-tooltip-desc">{item.description}</div> : null}
      <div className="item-tooltip-meta">
        ×{item.stack}
        {item.nameEn && item.nameEn !== item.name ? ` · ${item.nameEn}` : ''}
      </div>
      {item.ammo ? (
        <div className="item-tooltip-meta">
          弹药：{item.ammo.name} ×{item.ammo.stack}
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
