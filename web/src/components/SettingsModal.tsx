import { useState } from 'react';
import { openExternalUrl, type UpdateCheckResponse } from '../api/client';
import { t } from '../lib/i18n';
import { checkUpdateManually } from '../lib/update';
import { ModalShell } from './EditModals';

const REPO_URL = 'https://github.com/GYT0106/stardew-save-dashboard';

interface SettingsModalProps {
  updateEnabled: boolean;
  onToggleUpdate: (enabled: boolean) => void;
  onUpdateFound: (info: UpdateCheckResponse) => void;
  onClose: () => void;
}

export function SettingsModal({ updateEnabled, onToggleUpdate, onUpdateFound, onClose }: SettingsModalProps) {
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const handleCheckNow = async (): Promise<void> => {
    if (checking) {
      return;
    }
    setChecking(true);
    setFeedback(null);
    const result = await checkUpdateManually();
    setChecking(false);

    if (!result) {
      setFeedback({
        kind: 'error',
        text: t('检查失败，请检查网络连接后重试', 'Check failed. Please check your network connection and try again.'),
      });
      return;
    }
    if (result.hasUpdate) {
      onUpdateFound(result);
      onClose();
      return;
    }
    if (result.error) {
      setFeedback({
        kind: 'error',
        text: t(`检查失败：${result.error}`, `Check failed: ${result.error}`),
      });
      return;
    }
    setFeedback({
      kind: 'ok',
      text: t(`当前已是最新版本 v${result.currentVersion}`, `You are on the latest version v${result.currentVersion}`),
    });
  };

  return (
    <ModalShell title={t('设置', 'Settings')} subtitle={t('更新偏好与关于', 'Update preferences & about')} onClose={onClose}>
      <div className="settings-box">
        <div className="settings-row">
          <div className="settings-row-text">
            <span className="settings-row-title">{t('自动检查更新', 'Automatic Update Check')}</span>
            <span className="settings-row-desc">
              {t(
                '每天首次启动时检查 GitHub Releases，发现新版本会弹窗提示',
                'Check GitHub Releases once on first launch each day and prompt when a new version is available',
              )}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={updateEnabled}
            aria-label={t('自动检查更新', 'Automatic Update Check')}
            className={`pixel-switch${updateEnabled ? ' on' : ''}`}
            onClick={() => onToggleUpdate(!updateEnabled)}
          >
            <span className="pixel-switch-knob" />
          </button>
        </div>
        <span className="settings-status">
          {updateEnabled ? t('当前状态：已开启', 'Status: Enabled') : t('当前状态：已关闭', 'Status: Disabled')}
        </span>
        {feedback ? <span className={`settings-feedback ${feedback.kind}`}>{feedback.text}</span> : null}
        <div className="settings-repo">
          <span className="settings-row-title">{t('GitHub 仓库', 'GitHub Repository')}</span>
          <button type="button" className="settings-link" onClick={() => void openExternalUrl(REPO_URL)}>
            GYT0106/stardew-save-dashboard
          </button>
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn" onClick={() => void handleCheckNow()} disabled={checking}>
          {checking ? t('检查中…', 'Checking…') : t('立即检查更新', 'Check for Updates Now')}
        </button>
        <button type="button" className="btn" onClick={onClose}>
          {t('关闭', 'Close')}
        </button>
      </div>
    </ModalShell>
  );
}
