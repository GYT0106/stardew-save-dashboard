import { useEffect, useMemo, useState } from 'react';
import { buildCollectionDetail, type CollectionDetail, type CollectionKey } from '../lib/collections';
import type { FarmerData } from '../lib/save';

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
            <h3 className="modal-title">{detail?.title ?? '加载中…'}</h3>
            {detail ? <span className="modal-sub">{detail.subtitle}</span> : null}
          </div>
          <button type="button" className="btn small" onClick={onClose}>
            关闭
          </button>
        </div>

        {error ? <div className="error-box">读取收集数据失败：{error}</div> : null}

        {detail ? (
          <>
            <div className="collection-summary">
              {detail.hasCatalog ? (
                <>
                  <span className="badge">已获得 {detail.obtainedKnown} / {detail.totalKnown}</span>
                  <span className="badge soon">还差 {missing}</span>
                </>
              ) : (
                <span className="badge">共 {detail.items.length} 项</span>
              )}

              <div className="filter-tabs">
                <button
                  type="button"
                  className={`btn small${filter === 'all' ? ' active' : ''}`}
                  onClick={() => setFilter('all')}
                >
                  全部
                </button>
                <button
                  type="button"
                  className={`btn small${filter === 'got' ? ' active' : ''}`}
                  onClick={() => setFilter('got')}
                >
                  已获得
                </button>
                {detail.hasCatalog ? (
                  <button
                    type="button"
                    className={`btn small${filter === 'missing' ? ' active' : ''}`}
                    onClick={() => setFilter('missing')}
                  >
                    未获得
                  </button>
                ) : null}
              </div>
            </div>

            <div className="collection-grid">
              {visible.map((item) => (
                <div
                  key={item.id}
                  className={`collection-item${item.obtained ? ' obtained' : ' missing'}`}
                  title={item.nameEn}
                >
                  <span className="collection-mark">{item.obtained ? '✓' : '○'}</span>
                  <span className="collection-name">{item.name}</span>
                  {item.obtained && item.count > 1 ? <span className="collection-count">×{item.count}</span> : null}
                </div>
              ))}
            </div>

            {visible.length === 0 ? <p className="empty">没有符合条件的条目</p> : null}
          </>
        ) : !error ? (
          <p className="hint">正在读取收集数据…</p>
        ) : null}
      </div>
    </div>
  );
}
