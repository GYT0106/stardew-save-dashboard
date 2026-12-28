import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CLOCK_ICON,
  ENCHANTMENT_ICON,
  SECONDARY_ENCHANTMENT_ICON,
  type TooltipEnchantLine,
  type TooltipIconSpec,
  type TooltipStatLine,
} from '../lib/itemTooltip';
import { isEnglish, t } from '../lib/i18n';
import { loadTexture } from '../lib/xnb';

export interface TooltipItem {
  name: string;
  nameEn: string;
  description: string;
  stack: number;
  quality: number;
  ammo?: { name: string; stack: number } | null;
  categoryName?: string;
  categoryColor?: string | null;
  forged?: string | null;
  galaxyForged?: string | null;
  stats?: TooltipStatLine[];
  diamondForge?: string | null;
  enchantments?: TooltipEnchantLine[];
  buffs?: TooltipStatLine[];
  buffDuration?: string | null;
  // 可装配物品上安装的附件（鱼饵、浮漂、弹弓弹药等）
  attachmentLines?: string[];
  // 自定义底部说明（收集图鉴等场景覆盖默认的 ×数量 · 英文名）
  meta?: string;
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

const QUALITY_LABEL: Record<number, { zh: string; en: string }> = {
  1: { zh: '银星', en: 'Silver' },
  2: { zh: '金星', en: 'Gold' },
  3: { zh: '铱星', en: 'Iridium' },
  4: { zh: '铱星', en: 'Iridium' },
};

// 原版提示里的小图标（取自游戏 LooseSprites 光标贴图）
function TooltipIcon({ icon }: { icon: TooltipIconSpec }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    let cancelled = false;
    void loadTexture(icon.sheet)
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
        if (icon.sx + icon.sw <= texture.width && icon.sy + icon.sh <= texture.height) {
          ctx.drawImage(texture, icon.sx, icon.sy, icon.sw, icon.sh, 0, 0, canvas.width, canvas.height);
        }
      })
      .catch(() => {
        // 贴图缺失时保持空图标
      });
    return () => {
      cancelled = true;
    };
  }, [icon.sheet, icon.sx, icon.sy, icon.sw, icon.sh]);

  return <canvas ref={canvasRef} width={icon.sw} height={icon.sh} className="tooltip-icon" aria-hidden="true" />;
}

function StatRows({ rows }: { rows: TooltipStatLine[] }) {
  if (rows.length === 0) {
    return null;
  }
  return (
    <>
      {rows.map((row, index) => (
        <div key={`${row.text}-${index}`} className={`item-tooltip-line${row.tone === 'danger' ? ' danger' : row.tone === 'accent' ? ' accent' : ''}`}>
          {row.icon ? <TooltipIcon icon={row.icon} /> : null}
          <span>{row.text}</span>
        </div>
      ))}
    </>
  );
}

// 与原版一致的物品悬停提示（通过 portal 挂到 body，避免被面板样式影响定位）
export function ItemTooltip({ tooltip }: { tooltip: TooltipState | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<{ left: number; top: number } | null>(null);

  // 按实际渲染尺寸把提示框限制在视口内，内容过长时可在提示框内滚动
  useLayoutEffect(() => {
    if (!tooltip) {
      setPlacement(null);
      return;
    }
    const el = ref.current;
    if (!el) {
      return;
    }
    const rect = el.getBoundingClientRect();
    const left = Math.max(8, Math.min(tooltip.x + 18, window.innerWidth - rect.width - 8));
    const top = Math.max(8, Math.min(tooltip.y + 18, window.innerHeight - rect.height - 8));
    setPlacement((prev) => (prev && prev.left === left && prev.top === top ? prev : { left, top }));
  }, [tooltip]);

  useEffect(() => {
    if (!tooltip) {
      return;
    }
    const onWheel = (event: WheelEvent): void => {
      const el = ref.current;
      if (!el) {
        return;
      }
      if (el.scrollHeight > el.clientHeight + 1) {
        el.scrollTop += event.deltaY;
        event.preventDefault();
      }
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, [tooltip]);

  if (!tooltip) {
    return null;
  }

  const { item, x, y } = tooltip;
  const stats = item.stats ?? [];
  const buffs = item.buffs ?? [];
  const enchantments = item.enchantments ?? [];

  const descriptionLines = item.description ? Math.max(1, item.description.split('\n').length) + 1 : 0;
  const lineCount =
    2 +
    (item.categoryName ? 1 : 0) +
    (item.forged ? 1 : 0) +
    (item.galaxyForged ? 1 : 0) +
    descriptionLines +
    stats.length +
    (item.diamondForge ? 1 : 0) +
    enchantments.length +
    (buffs.length > 0 ? buffs.length + 1 : 0) +
    (item.buffDuration ? 1 : 0) +
    (item.attachmentLines?.length ?? 0);
  const estimatedHeight = Math.min(window.innerHeight - 16, 46 + lineCount * 24);

  const width = 300;
  const fallbackLeft = Math.max(8, Math.min(x + 18, window.innerWidth - width - 8));
  const fallbackTop = Math.max(8, Math.min(y + 18, window.innerHeight - estimatedHeight - 8));
  const left = placement?.left ?? fallbackLeft;
  const top = placement?.top ?? fallbackTop;

  return createPortal(
    <div ref={ref} className="item-tooltip" style={{ left, top }}>
      <div
        className={`item-tooltip-name${item.quality > 0 ? ` ${QUALITY_CLASS[item.quality] ?? 'q1'}` : ''}`}
      >
        {item.name}
        {item.quality > 0
          ? t(
              `（${QUALITY_LABEL[item.quality]?.zh ?? ''}）`,
              ` (${QUALITY_LABEL[item.quality]?.en ?? ''})`,
            )
          : ''}
      </div>
      {item.categoryName ? (
        <div className="item-tooltip-category" style={item.categoryColor ? { color: item.categoryColor } : undefined}>
          {item.categoryName}
        </div>
      ) : null}
      {item.forged ? (
        <div className="item-tooltip-line forged">
          <span>{item.forged}</span>
        </div>
      ) : null}
      {item.galaxyForged ? (
        <div className="item-tooltip-line forged">
          <span>{item.galaxyForged}</span>
        </div>
      ) : null}
      {item.description ? <div className="item-tooltip-desc">{item.description}</div> : null}
      <StatRows rows={stats} />
      {item.diamondForge ? (
        <div className="item-tooltip-line accent">
          <span>{item.diamondForge}</span>
        </div>
      ) : null}
      {enchantments.map((line, index) => (
        <div key={`${line.text}-${index}`} className={`item-tooltip-line enchant${line.secondary ? ' secondary' : ''}`}>
          <TooltipIcon icon={line.secondary ? SECONDARY_ENCHANTMENT_ICON : ENCHANTMENT_ICON} />
          <span>{line.text}</span>
        </div>
      ))}
      {buffs.length > 0 ? <div className="item-tooltip-divider" /> : null}
      <StatRows rows={buffs} />
      {item.buffDuration ? (
        <div className="item-tooltip-line">
          <TooltipIcon icon={CLOCK_ICON} />
          <span>{item.buffDuration}</span>
        </div>
      ) : null}
      {item.attachmentLines && item.attachmentLines.length > 0 ? (
        <div className="item-tooltip-attachments">
          {item.attachmentLines.map((line, index) => (
            <div key={`${line}-${index}`} className="item-tooltip-line">
              <span>{line}</span>
            </div>
          ))}
        </div>
      ) : null}
      {item.meta !== undefined ? (
        item.meta ? (
          <div className="item-tooltip-meta">{item.meta}</div>
        ) : null
      ) : (
        <div className="item-tooltip-meta">
          ×{item.stack}
          {isEnglish() && item.nameEn && item.nameEn !== item.name ? ` · ${item.nameEn}` : ''}
        </div>
      )}
    </div>,
    document.body,
  );
}
