import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { fetchInventory, type InventoryItemDto, type InventoryResponse, type ModItemDto } from '../api/client';
import { resolveItemDisplay } from '../lib/itemDisplay';
import { t } from '../lib/i18n';
import { loadItemNames } from '../lib/itemNames';
import { attachmentLabel, buildTooltipExtras } from '../lib/itemTooltip';
import { loadModItemsLower } from '../lib/modItems';
import { loadObjectData, type ObjectDataEntry } from '../lib/objectData';
import { ItemIcon } from './ItemIcon';
import { ItemTooltip, type TooltipState } from './ItemTooltip';
import { QualityStar } from './QualityStar';

interface PlayerInventoryProps {
  saveId: string;
}

interface DisplaySlot {
  type: string;
  name: string;
  nameEn: string;
  itemId: string;
  parentSheetIndex: number;
  menuIndex: number;
  stack: number;
  quality: number;
  bigCraftable: boolean;
  preserve: string;
  preservedParentSheetIndex: number;
  description: string;
  modItem: ModItemDto | null;
  ammo: { name: string; stack: number } | null;
  attachmentLines: string[];
  source: InventoryItemDto;
}

export function PlayerInventory({ saveId }: PlayerInventoryProps) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<InventoryResponse | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [modItems, setModItems] = useState<Map<string, ModItemDto> | null>(null);
  const [objects, setObjects] = useState<Map<string, ObjectDataEntry> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  useEffect(() => {
    setOpen(false);
  }, [saveId]);

  useEffect(() => {
    if (!open) {
      return;
    }

    let cancelled = false;
    setData(null);
    setError(null);

    void loadItemNames().then((dict) => {
      if (!cancelled) {
        setNames(dict);
      }
    });

    void loadModItemsLower().then((map) => {
      if (!cancelled) {
        setModItems(map);
      }
    });

    void loadObjectData().then((map) => {
      if (!cancelled) {
        setObjects(map);
      }
    });

    void fetchInventory(saveId)
      .then((res) => {
        if (!cancelled) {
          setData(res);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, saveId]);

  useEffect(() => {
    if (!open) {
      setTooltip(null);
      return;
    }

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setTooltip(null);
        setOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const slots = useMemo<Array<DisplaySlot | null>>(() => {
    if (!data) {
      return [];
    }
    return data.slots.map((slot) => {
      if (!slot) {
        return null;
      }
      const resolved = resolveItemDisplay(
        {
          name: slot.name,
          type: slot.type,
          itemId: slot.itemId,
          parentSheetIndex: slot.parentSheetIndex,
          bigCraftable: slot.bigCraftable,
          preserve: slot.preserve,
          preservedParentSheetIndex: slot.preservedParentSheetIndex,
        },
        names,
        modItems,
      );
      // 可装配物品上的附件（弹弓弹药、鱼竿的鱼饵与浮漂等）
      const attachmentLines: string[] = [];
      for (const attachment of slot.attachments ?? []) {
        if (!attachment || !(attachment.name || attachment.itemId)) {
          continue;
        }
        const attachmentResolved = resolveItemDisplay(
          {
            name: attachment.name,
            type: attachment.type,
            itemId: attachment.itemId,
            parentSheetIndex: attachment.parentSheetIndex,
            bigCraftable: attachment.bigCraftable,
            preserve: attachment.preserve,
            preservedParentSheetIndex: attachment.preservedParentSheetIndex,
          },
          names,
          modItems,
        );
        const label = slot.type === 'Slingshot' ? t('弹药', 'Ammo') : attachmentLabel(attachment.category);
        attachmentLines.push(
          t(
            `${label}：${attachmentResolved.name} ×${attachment.stack}`,
            `${label}: ${attachmentResolved.name} ×${attachment.stack}`,
          ),
        );
      }
      // 弹弓装载的弹药（原版在物品栏格子右下角显示弹药数量）
      let ammo: { name: string; stack: number } | null = null;
      if (slot.type === 'Slingshot' && attachmentLines.length > 0) {
        const first = slot.attachments?.find((entry) => entry && (entry.name || entry.itemId));
        ammo = { name: first?.name ?? '', stack: first?.stack ?? 0 };
      }
      return {
        type: slot.type,
        name: resolved.name,
        nameEn: slot.name,
        itemId: slot.itemId,
        parentSheetIndex: slot.parentSheetIndex,
        menuIndex: slot.menuIndex,
        stack: slot.stack,
        quality: slot.quality,
        bigCraftable: slot.bigCraftable,
        preserve: slot.preserve,
        preservedParentSheetIndex: slot.preservedParentSheetIndex,
        description: resolved.description,
        modItem: resolved.modItem,
        ammo,
        attachmentLines,
        source: slot,
      };
    });
  }, [data, names, modItems]);

  const filled = slots.filter((slot) => slot !== null).length;

  const handleHover = (item: DisplaySlot, x: number, y: number): void => {
    setTooltip({
      item: {
        name: item.name,
        nameEn: item.nameEn,
        description: item.description,
        stack: item.stack,
        quality: item.quality,
        ammo: item.ammo,
        attachmentLines: item.attachmentLines,
        ...buildTooltipExtras(item.source, objects),
      },
      x,
      y,
    });
  };

  return (
    <div className="inventory-block">
      <button
        type="button"
        className={`btn inventory-toggle${open ? ' active' : ''}`}
        onClick={() => {
          setTooltip(null);
          setOpen(true);
        }}
      >
        {t('查看玩家物品栏', 'View Player Inventory')}
      </button>

      {open
        ? createPortal(
            <div className="modal-backdrop" onClick={() => setOpen(false)}>
              <div
                className="modal inventory-modal"
                role="dialog"
                aria-modal="true"
                aria-label={t('玩家物品栏', 'Player Inventory')}
                onClick={(event) => event.stopPropagation()}
              >
                <div className="modal-head">
                  <div>
                    <h3 className="modal-title">{t('玩家物品栏', 'Player Inventory')}</h3>
                    <span className="modal-sub">
                      {data
                        ? t(
                            `${filled} / ${slots.length} 格已使用 · 按游戏内顺序排列`,
                            `${filled} / ${slots.length} slots used · In-game order`,
                          )
                        : t('读取中…', 'Loading…')}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="modal-close-x"
                    onClick={() => setOpen(false)}
                    aria-label={t('关闭物品栏', 'Close inventory')}
                    title={t('关闭（Esc）', 'Close (Esc)')}
                  >
                    ×
                  </button>
                </div>

                {error ? <div className="error-box">{error}</div> : null}
                {!data && !error ? <p className="hint">{t('正在读取物品栏…', 'Loading inventory…')}</p> : null}
                {data ? (
                  <div className="inventory-grid">
                    {slots.map((slot, index) => (
                      <div
                        key={index}
                        className={`inventory-slot${slot ? ' filled' : ''}`}
                        onMouseEnter={
                          slot ? (event) => handleHover(slot, event.clientX, event.clientY) : undefined
                        }
                        onMouseMove={
                          slot ? (event) => handleHover(slot, event.clientX, event.clientY) : undefined
                        }
                        onMouseLeave={() => setTooltip(null)}
                      >
                        {slot ? (
                          <>
                            <ItemIcon item={slot} modItem={slot.modItem} />
                            {slot.quality > 0 ? <QualityStar quality={slot.quality} /> : null}
                            {slot.ammo ? (
                              <span className="slot-count">{slot.ammo.stack}</span>
                            ) : slot.stack > 1 ? (
                              <span className="slot-count">{slot.stack}</span>
                            ) : null}
                          </>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}

      <ItemTooltip tooltip={tooltip} />
    </div>
  );
}
