import { useState } from 'react';
import { openExternalUrl, type UpdateCheckResponse } from '../api/client';
import { t } from '../lib/i18n';
import { ModalShell } from './EditModals';

export function UpdateModal({ info, onClose }: { info: UpdateCheckResponse; onClose: () => void }) {
  const [opening, setOpening] = useState(false);
  const latest = info.latestVersion ?? '';
  const notes = (info.releaseNotes ?? '').trim();
  const targetUrl = info.downloadUrl ?? info.releaseUrl ?? '';

  const handleDownload = async (): Promise<void> => {
    if (!targetUrl) {
      return;
    }
    setOpening(true);
    await openExternalUrl(targetUrl);
    setOpening(false);
  };

  return (
    <ModalShell
      title={t('发现新版本', 'New Version Available')}
      subtitle={t(`当前版本 v${info.currentVersion}，最新版本 v${latest}`, `Current v${info.currentVersion}, latest v${latest}`)}
      onClose={onClose}
    >
      <div className="update-box">
        <p className="update-box-title">
          {t(
            `星露谷存档仪表盘发布了新版本 v${latest}，建议下载更新。`,
            `Stardew Valley Save Dashboard v${latest} is available. We recommend downloading the update.`,
          )}
        </p>
        {notes ? <pre className="update-notes">{notes}</pre> : null}
      </div>
      <div className="modal-actions">
        <button type="button" className="btn" onClick={onClose}>
          {t('稍后再说', 'Later')}
        </button>
        <button type="button" className="btn danger" onClick={() => void handleDownload()} disabled={opening || !targetUrl}>
          {opening ? t('正在打开…', 'Opening…') : t('前往下载', 'Download')}
        </button>
      </div>
    </ModalShell>
  );
}
