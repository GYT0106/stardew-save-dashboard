import { t } from '../lib/i18n';
import { ModalShell } from './EditModals';

interface SettingsModalProps {
  updateEnabled: boolean;
  onToggleUpdate: (enabled: boolean) => void;
  onClose: () => void;
}

export function SettingsModal({ updateEnabled, onToggleUpdate, onClose }: SettingsModalProps) {
  return (
    <ModalShell title={t('设置', 'Settings')} subtitle={t('更新偏好', 'Update preferences')} onClose={onClose}>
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
      </div>
      <div className="modal-actions">
        <button type="button" className="btn" onClick={onClose}>
          {t('关闭', 'Close')}
        </button>
      </div>
    </ModalShell>
  );
}
