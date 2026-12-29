import { useEffect, useState } from 'react';
import {
  cancelUpdate,
  fetchUpdateProgress,
  installUpdate,
  type UpdateCheckResponse,
  type UpdateProgress,
} from '../api/client';
import { t } from '../lib/i18n';
import { skipVersion } from '../lib/update';
import { ModalShell } from './EditModals';

interface NoteBlock {
  kind: 'heading' | 'item' | 'text';
  text: string;
}

function cleanMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .trim();
}

// 把 GitHub Release 的 Markdown 正文解析成简单的标题/条目/段落，便于在弹窗中排版
function parseReleaseNotes(raw: string): NoteBlock[] {
  const blocks: NoteBlock[] = [];
  for (const line of raw.replace(/\r\n/g, '\n').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    if (/^#{1,6}\s+/.test(trimmed)) {
      blocks.push({ kind: 'heading', text: cleanMarkdown(trimmed.replace(/^#{1,6}\s+/, '')) });
    } else if (/^[-*+]\s+/.test(trimmed)) {
      blocks.push({ kind: 'item', text: cleanMarkdown(trimmed.replace(/^[-*+]\s+/, '')) });
    } else if (/^\d+[.)]\s+/.test(trimmed)) {
      blocks.push({ kind: 'item', text: cleanMarkdown(trimmed.replace(/^\d+[.)]\s+/, '')) });
    } else {
      blocks.push({ kind: 'text', text: cleanMarkdown(trimmed) });
    }
  }
  return blocks;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${bytes} B`;
}

export function UpdateModal({ info, onClose }: { info: UpdateCheckResponse; onClose: () => void }) {
  const [installing, setInstalling] = useState(false);
  const [done, setDone] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [progress, setProgress] = useState<UpdateProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const latest = info.latestVersion ?? '';
  const notes = (info.releaseNotes ?? '').trim();
  const blocks = parseReleaseNotes(notes);
  const targetUrl = info.downloadUrl ?? info.releaseUrl ?? '';

  // 下载期间轮询后端进度
  useEffect(() => {
    if (!installing || done) {
      return;
    }

    let cancelled = false;
    const tick = async (): Promise<void> => {
      const next = await fetchUpdateProgress();
      if (!cancelled && next) {
        setProgress(next);
      }
    };

    void tick();
    const timer = window.setInterval(() => {
      void tick();
    }, 400);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [installing, done]);

  const handleIgnore = (): void => {
    if (latest) {
      skipVersion(latest);
    }
    onClose();
  };

  const handleInstall = async (): Promise<void> => {
    if (!targetUrl || installing) {
      return;
    }
    setInstalling(true);
    setDone(false);
    setCancelling(false);
    setError(null);
    setNotice(null);
    setProgress(null);
    const result = await installUpdate(targetUrl);
    setInstalling(false);
    setCancelling(false);
    setProgress(null);
    if (result.cancelled) {
      setNotice(t('已取消下载', 'Download cancelled'));
      return;
    }
    if (!result.ok) {
      setError(result.error ?? t('更新失败，请稍后重试', 'Update failed. Please try again later.'));
      return;
    }
    setDone(true);
    setInstalling(true);
  };

  const handleCancel = async (): Promise<void> => {
    if (cancelling || done) {
      return;
    }
    setCancelling(true);
    await cancelUpdate();
  };

  const percent = progress && progress.percent >= 0 ? Math.min(100, progress.percent) : -1;
  const showBar = installing && !done && percent >= 0;
  const progressText = (() => {
    if (!installing || done) {
      return '';
    }
    if (progress?.phase === 'preparing') {
      return t('下载完成，正在准备替换…', 'Download complete. Preparing to replace…');
    }
    if (progress && progress.total > 0 && percent >= 0) {
      return t(
        `正在下载新版本… ${percent}%（${formatBytes(progress.received)} / ${formatBytes(progress.total)}）`,
        `Downloading the new version… ${percent}% (${formatBytes(progress.received)} / ${formatBytes(progress.total)})`,
      );
    }
    if (progress && progress.received > 0) {
      return t(
        `正在下载新版本… 已下载 ${formatBytes(progress.received)}`,
        `Downloading the new version… ${formatBytes(progress.received)} downloaded`,
      );
    }
    return t('正在下载新版本，请稍候…', 'Downloading the new version, please wait…');
  })();

  return (
    <ModalShell
      title={t('发现新版本', 'New Version Available')}
      subtitle={t(`当前版本 v${info.currentVersion}，最新版本 v${latest}`, `Current v${info.currentVersion}, latest v${latest}`)}
      onClose={installing ? () => undefined : onClose}
      hideClose={installing}
    >
      <div className="update-box">
        <p className="update-box-title">
          {t(
            `星露谷存档仪表盘发布了新版本 v${latest}，是否更新？`,
            `Stardew Valley Save Dashboard v${latest} is available. Update now?`,
          )}
        </p>
        <div className="update-notes">
          <span className="update-notes-title">{t('本次更新内容', "What's New")}</span>
          {blocks.length > 0 ? (
            <div className="update-notes-body">
              {blocks.map((block, index) => {
                if (block.kind === 'item') {
                  return (
                    <div className="update-notes-item" key={index}>
                      <span className="update-notes-bullet">•</span>
                      <span>{block.text}</span>
                    </div>
                  );
                }
                if (block.kind === 'heading') {
                  return (
                    <p className="update-notes-heading" key={index}>
                      {block.text}
                    </p>
                  );
                }
                return (
                  <p className="update-notes-text" key={index}>
                    {block.text}
                  </p>
                );
              })}
            </div>
          ) : (
            <p className="update-notes-empty">{t('暂无更新说明', 'No release notes provided.')}</p>
          )}
        </div>
        {installing && !done ? (
          <div className="update-progress">
            <div className="update-progress-bar">
              <div
                className={`update-progress-fill${showBar ? '' : ' unknown'}`}
                style={showBar ? { width: `${percent}%` } : undefined}
              />
            </div>
            <p className="update-status">{progressText}</p>
          </div>
        ) : null}
        {done ? (
          <p className="update-status ok">
            {t('更新已下载，正在自动替换并重启应用…', 'Update downloaded. Replacing the app and restarting…')}
          </p>
        ) : null}
        {notice && !installing ? <p className="update-status">{notice}</p> : null}
        {error ? <p className="update-status error">{error}</p> : null}
      </div>
      <div className="modal-actions">
        <button type="button" className="btn" onClick={handleIgnore} disabled={installing}>
          {t('忽略此版本', 'Ignore This Version')}
        </button>
        <button type="button" className="btn" onClick={onClose} disabled={installing}>
          {t('稍后再说', 'Later')}
        </button>
        {installing && !done ? (
          <button type="button" className="btn danger" onClick={() => void handleCancel()} disabled={cancelling}>
            {cancelling ? t('正在取消…', 'Cancelling…') : t('取消下载', 'Cancel Download')}
          </button>
        ) : (
          <button
            type="button"
            className="btn danger"
            onClick={() => void handleInstall()}
            disabled={installing || !targetUrl}
          >
            {installing ? t('正在重启…', 'Restarting…') : t('立即更新', 'Update Now')}
          </button>
        )}
      </div>
    </ModalShell>
  );
}
