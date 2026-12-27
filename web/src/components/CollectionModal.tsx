import { useEffect, useMemo, useRef, useState } from 'react';
import { buildCollectionDetail, type CollectionDetail, type CollectionItem, type CollectionKey } from '../lib/collections';
import { buildCollectionTooltip } from '../lib/collectionTooltip';
import { t } from '../lib/i18n';
import type { FarmerData } from '../lib/save';
import { ItemTooltip, type TooltipState } from './ItemTooltip';

interface CollectionModalProps {
  category: CollectionKey | null;
  farmer: FarmerData;
  onClose: () => void;
}

type Filter = 'all' | 'got' | 'missing';

export function CollectionModal({ category, farmer, onClose }: CollectionModalProps) {
  const [detail, setDetail] = useState<CollectionDetail | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [error, setError] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const hoverRef = useRef<{ key: string; x: number; y: number } | null>(null);

  // 关闭或切换条目筛选时收起悬停详情
  useEffect(() => {
    hoverRef.current = null;
    setTooltip(null);
  }, [category, filter]);

  const clearTooltip = (): void => {
    hoverRef.current = null;
    setTooltip(null);
  };

  // 悬停收集条目时按原版与 wiki 资料显示具体详情
  const handleHover = (item: CollectionItem, x: number, y: number): void => {
    if (!category) {
      return;
    }
    const key = `${item.id}|${item.nameEn}`;
    const active = hoverRef.current;
    if (active && active.key === key) {
      active.x = x;
      active.y = y;
      setTooltip((prev) => (prev ? { ...prev, x, y } : prev));
      return;
    }
    hoverRef.current = { key, x, y };
    setTooltip(null);
    const targetCategory = category;
    void buildCollectionTooltip(targetCategory, item, farmer.name)
      .then((tip) => {
        const current = hoverRef.current;
        if (current && current.key === key) {
          setTooltip({ item: tip, x: current.x, y: current.y });
        }
      })
      .catch(() => {
        // 详情读取失败时不显示提示
      });
  };

  useEffect(() => {
    if (!category) {
      return;
    }

    let cancelled = false;
    setDetail(null);
    setError(null);
    setFilter('all');

    void buildCollectionDetail(category, farmer)
      .then((result) => {
        if (!cancelled) {
          setDetail(result);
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
  }, [category, farmer]);

  useEffect(() => {
    if (!category) {
      return;
    }
    const handler = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [category, onClose]);

  const visible = useMemo(() => {
    if (!detail) {
      return [];
    }
    if (filter === 'got') {
      return detail.items.filter((item) => item.obtained);
    }
    if (filter === 'missing') {
      return detail.items.filter((item) => !item.obtained);
    }
    return detail.items;
  }, [detail, filter]);

  if (!category) {
    return null;
  }

  const missing = detail && detail.hasCatalog ? detail.totalKnown - detail.obtainedKnown : 0;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal collection-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h3 className="modal-title">{detail?.title ?? t('加载中…', 'Loading…')}</h3>
            {detail ? <span className="modal-sub">{detail.subtitle}</span> : null}
          </div>
          <button type="button" className="btn small" onClick={onClose}>
            {t('关闭', 'Close')}
          </button>
        </div>

        {error ? <div className="error-box">{t(`读取收集数据失败：${error}`, `Failed to load collection data: ${error}`)}</div> : null}

        {detail ? (
          <>
            <div className="collection-summary">
              {detail.hasCatalog ? (
                <>
                  <span className="badge">
                    {t(`已获得 ${detail.obtainedKnown} / ${detail.totalKnown}`, `Obtained ${detail.obtainedKnown} / ${detail.totalKnown}`)}
                  </span>
                  <span className="badge soon">{t(`还差 ${missing}`, `${missing} missing`)}</span>
                </>
              ) : (
                <span className="badge">{t(`共 ${detail.items.length} 项`, `${detail.items.length} items`)}</span>
              )}

              <div className="filter-tabs">
                <button
                  type="button"
                  className={`btn small${filter === 'all' ? ' active' : ''}`}
                  onClick={() => setFilter('all')}
                >
                  {t('全部', 'All')}
                </button>
                <button
                  type="button"
                  className={`btn small${filter === 'got' ? ' active' : ''}`}
                  onClick={() => setFilter('got')}
                >
                  {t('已获得', 'Obtained')}
                </button>
                {detail.hasCatalog ? (
                  <button
                    type="button"
                    className={`btn small${filter === 'missing' ? ' active' : ''}`}
                    onClick={() => setFilter('missing')}
                  >
                    {t('未获得', 'Missing')}
                  </button>
                ) : null}
              </div>
            </div>

            <div className="collection-grid">
              {visible.map((item) => (
                <div
                  key={item.id}
                  className={`collection-item${item.obtained ? ' obtained' : ' missing'}`}
                  onMouseEnter={(event) => handleHover(item, event.clientX, event.clientY)}
                  onMouseMove={(event) => handleHover(item, event.clientX, event.clientY)}
                  onMouseLeave={clearTooltip}
                >
                  <span className="collection-mark">{item.obtained ? '✓' : '○'}</span>
                  <span className="collection-name">{item.name}</span>
                  {item.obtained && item.count > 1 ? <span className="collection-count">×{item.count}</span> : null}
                </div>
              ))}
            </div>

            {visible.length === 0 ? <p className="empty">{t('没有符合条件的条目', 'No matching items')}</p> : null}
          </>
        ) : !error ? (
          <p className="hint">{t('正在读取收集数据…', 'Loading collection data…')}</p>
        ) : null}
        <ItemTooltip tooltip={tooltip} />
      </div>
    </div>
  );
}
