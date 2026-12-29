import { useState } from 'react';
import { chooseSaveFolder, openExternalUrl, resetSaveFolder, type UpdateCheckResponse } from '../api/client';
import { t } from '../lib/i18n';
import { checkUpdateManually } from '../lib/update';
import { ModalShell } from './EditModals';

const REPO_URL = 'https://github.com/GYT0106/stardew-save-dashboard';

interface SettingsModalProps {
  updateEnabled: boolean;
  onToggleUpdate: (enabled: boolean) => void;
  onUpdateFound: (info: UpdateCheckResponse) => void;
  currentVersion: string;
  savesRoot: string | null;
  customSavesRoot: boolean;
  onSaveFolderChanged: () => void;
  onClose: () => void;
}

export function SettingsModal({
  updateEnabled,
  onToggleUpdate,
  onUpdateFound,
  currentVersion,
  savesRoot,
  customSavesRoot,
  onSaveFolderChanged,
  onClose,
}: SettingsModalProps) {
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [folderBusy, setFolderBusy] = useState(false);
  const [folderFeedback, setFolderFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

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

  const handleChooseFolder = async (): Promise<void> => {
    if (folderBusy) {
      return;
    }
    setFolderBusy(true);
    setFolderFeedback(null);
    const result = await chooseSaveFolder();
    setFolderBusy(false);
    if (result.cancelled) {
      return;
    }
    if (!result.ok) {
      setFolderFeedback({
        kind: 'error',
        text: result.error ?? t('选择存档文件夹失败，请重试', 'Failed to select the saves folder. Please try again.'),
      });
      return;
    }
    onSaveFolderChanged();
    setFolderFeedback({
      kind: 'ok',
      text: t(`已切换存档文件夹（识别到 ${result.count ?? 0} 个存档）`, `Saves folder changed (${result.count ?? 0} save(s) found)`),
    });
  };

  const handleResetFolder = async (): Promise<void> => {
    if (folderBusy) {
      return;
    }
    setFolderBusy(true);
    setFolderFeedback(null);
    const result = await resetSaveFolder();
    setFolderBusy(false);
    if (!result.ok) {
      setFolderFeedback({
        kind: 'error',
        text: result.error ?? t('恢复默认存档目录失败', 'Failed to restore the default saves folder.'),
      });
      return;
    }
    onSaveFolderChanged();
    setFolderFeedback({
      kind: 'ok',
      text: t('已恢复默认存档目录', 'Default saves folder restored'),
    });
  };

  return (
    <ModalShell
      title={t('设置', 'Settings')}
      subtitle={t('更新偏好与关于', 'Update preferences & about')}
      onClose={onClose}
      hideClose
    >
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

        <div className="settings-row settings-folder">
          <div className="settings-row-text">
            <span className="settings-row-title">{t('存档文件夹', 'Saves Folder')}</span>
            <span className="settings-row-desc settings-path">
              {savesRoot ?? t('未检测到存档目录，可手动选择', 'No saves folder detected. Select one manually.')}
            </span>
          </div>
          <div className="settings-actions">
            <button type="button" className="btn small" onClick={() => void handleChooseFolder()} disabled={folderBusy}>
              {folderBusy ? t('请选择…', 'Selecting…') : t('更改…', 'Change…')}
            </button>
            {customSavesRoot ? (
              <button type="button" className="btn small" onClick={() => void handleResetFolder()} disabled={folderBusy}>
                {t('恢复默认', 'Reset')}
              </button>
            ) : null}
          </div>
        </div>
        {folderFeedback ? <span className={`settings-feedback ${folderFeedback.kind}`}>{folderFeedback.text}</span> : null}

        <div className="settings-repo">
          <span className="settings-row-title">{t('当前版本', 'Current Version')}</span>
          <span className="settings-version">v{currentVersion || '—'}</span>
        </div>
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
