import { useEffect, useState } from 'react';
import { fetchInventory, type InventoryResponse } from '../api/client';
import { loadItemNames, translateItemName } from '../lib/itemNames';
import { ItemIcon } from './ItemIcon';

interface PlayerInventoryProps {
  saveId: string;
}

const QUALITY_CLASS: Record<number, string> = {
  1: 'q1',
  2: 'q2',
  3: 'q3',
  4: 'q4',
};

export function PlayerInventory({ saveId }: PlayerInventoryProps) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<InventoryResponse | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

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
      return;
    }

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const filled = data ? data.slots.filter((slot) => slot !== null).length : 0;

  return (
    <div className="inventory-block">
      <button
        type="button"
        className={`btn inventory-toggle${open ? ' active' : ''}`}
        onClick={() => setOpen(true)}
      >
        查看玩家物品栏
      </button>

      {open ? (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <div
            className="modal inventory-modal"
            role="dialog"
            aria-modal="true"
            aria-label="玩家物品栏"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <h3 className="modal-title">玩家物品栏</h3>
                <span className="modal-sub">
                  {data ? `${filled} / ${data.slots.length} 格已使用 · 按游戏内顺序排列` : '读取中…'}
                </span>
              </div>
              <button
                type="button"
                className="modal-close-x"
                onClick={() => setOpen(false)}
                aria-label="关闭物品栏"
                title="关闭（Esc）"
              >
                ×
              </button>
            </div>

            {error ? <div className="error-box">{error}</div> : null}
            {!data && !error ? <p className="hint">正在读取物品栏…</p> : null}
            {data ? (
              <div className="inventory-grid">
                {data.slots.map((slot, index) => (
                  <div
                    key={index}
                    className={`inventory-slot${slot ? ' filled' : ''}`}
                    title={
                      slot
                        ? `${translateItemName(slot.name, names)} ×${slot.stack}`
                        : `空槽位 #${index + 1}`
                    }
                  >
                    {slot ? (
                      <>
                        <ItemIcon item={slot} />
                        {slot.quality > 0 ? (
                          <span className={`quality-star ${QUALITY_CLASS[slot.quality] ?? 'q1'}`}>★</span>
                        ) : null}
                        {slot.stack > 1 ? <span className="slot-count">{slot.stack}</span> : null}
                      </>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
