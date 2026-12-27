import { useEffect, useRef, useState } from 'react';
import type { SaveEntry } from '../hooks/useSaves';
import { formatShortDate } from '../lib/gameDate';
import { isEnglish, t } from '../lib/i18n';

interface SaveSwitcherProps {
  entries: SaveEntry[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onOpenFolder: (id: string) => void;
}

export function SaveSwitcher({ entries, selectedId, onSelect, onOpenFolder }: SaveSwitcherProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handler = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const current = entries.find((entry) => entry.dto.id === selectedId) ?? null;
  const label = current?.farmer
    ? `${current.farmer.farmName} · ${current.farmer.name}`
    : (current?.dto.folderName ?? t('选择存档', 'Select Save'));

  return (
    <div className="switcher" ref={containerRef}>
      <button type="button" className="btn switcher-button" onClick={() => setOpen((value) => !value)}>
        <span>{t(`存档：${label}`, `Save: ${label}`)}</span>
        <span aria-hidden="true">▾</span>
      </button>

      {open ? (
        <div className="switcher-menu">
          {entries.length === 0 ? <p className="hint">{t('没有找到存档', 'No saves found')}</p> : null}

          {entries.map((entry) => {
            const farmer = entry.farmer;
            const isSelected = entry.dto.id === selectedId;
            return (
              <button
                key={entry.dto.id}
                type="button"
                className={`switcher-item${isSelected ? ' selected' : ''}`}
                onClick={() => {
                  onSelect(entry.dto.id);
                  setOpen(false);
                }}
              >
                <span className="switcher-item-title">
                  {farmer ? `${farmer.farmName} · ${farmer.name}` : entry.dto.folderName}
                </span>
                <span className="switcher-item-sub">
                  {farmer
                    ? t(`${formatShortDate(farmer.date)} · 第 ${farmer.date.year} 年`, `${formatShortDate(farmer.date)} · Year ${farmer.date.year}`)
                    : t('无法读取存档信息', 'Unable to read save info')}
                  {' · '}
                  {new Date(entry.dto.lastWriteUnixMs).toLocaleString(isEnglish() ? 'en-US' : 'zh-CN', { hour12: false })}
                  {entry.dto.hasBackup ? t(` · 备份 ${entry.dto.backupCount}`, ` · Backups ${entry.dto.backupCount}`) : ''}
                </span>
              </button>
            );
          })}

          {selectedId ? (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 6 }}>
              <button
                type="button"
                className="btn small"
                onClick={() => {
                  onOpenFolder(selectedId);
                  setOpen(false);
                }}
              >
                {t('打开存档文件夹', 'Open Save Folder')}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
