import { useEffect, useState } from 'react';
import {
  chooseSaveFolder,
  fetchWeather,
  openSaveFolder,
  resetSaveFolder,
  type UpdateCheckResponse,
  type WeatherResponse,
} from './api/client';
import { BirthdayPanel } from './components/BirthdayPanel';
import { ChestPanel } from './components/ChestPanel';
import { CollectionModal } from './components/CollectionModal';
import {
  AppearanceEditModal,
  EditWarningModal,
  FavoriteEditModal,
  MoneyEditModal,
} from './components/EditModals';
import { FarmerPreview } from './components/FarmerPreview';
import { CollectionPanel, FriendsPanel, OverviewPanel, QuestsPanel } from './components/OverviewPanel';
import { Panel } from './components/Panel';
import { PlayerInventory } from './components/PlayerInventory';
import { SaveSwitcher } from './components/SaveSwitcher';
import { SchedulePanel } from './components/SchedulePanel';
import { SettingsModal } from './components/SettingsModal';
import { UpdateModal } from './components/UpdateModal';
import { WeatherIcon, weatherLabel } from './components/WeatherIcon';
import { useSaves } from './hooks/useSaves';
import type { CollectionKey } from './lib/collections';
import { loadFarmerAssets, type FarmerAssets } from './lib/farmer/assets';
import { formatDate } from './lib/gameDate';
import { t } from './lib/i18n';
import { loadVillagers, type VillagerInfo } from './lib/npc';
import { formatPlaytime } from './lib/save';
import { initUiTextures } from './lib/uiTextures';
import { checkDailyUpdate, isUpdateCheckEnabled, setUpdateCheckEnabled } from './lib/update';

type Tab = 'home' | 'stats';
type EditTarget = 'money' | 'favorite' | 'appearance' | null;

export default function App() {
  const { state, entries, selected, selectedId, setSelectedId, loading, error, refresh } = useSaves();
  const [assets, setAssets] = useState<FarmerAssets | null>(null);
  const [villagers, setVillagers] = useState<VillagerInfo[]>([]);
  const [tab, setTab] = useState<Tab>('home');
  const [assetError, setAssetError] = useState<string | null>(null);
  const [uiTextureError, setUiTextureError] = useState<string | null>(null);
  const [collectionCategory, setCollectionCategory] = useState<CollectionKey | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [showEditWarning, setShowEditWarning] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [editTarget, setEditTarget] = useState<EditTarget>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [updateEnabled, setUpdateEnabled] = useState(() => isUpdateCheckEnabled());
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResponse | null>(null);
  const [folderBusy, setFolderBusy] = useState(false);
  const [folderFeedback, setFolderFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    void initUiTextures().then((result) => {
      if (!result.ok) {
        setUiTextureError(result.error ?? t('未知错误', 'Unknown error'));
      }
    });
  }, []);

  // 每天首次启动检查一次更新
  useEffect(() => {
    let cancelled = false;
    void checkDailyUpdate().then((result) => {
      if (!cancelled && result) {
        setUpdateInfo(result);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleUpdateToggle = (next: boolean): void => {
    setUpdateEnabled(next);
    setUpdateCheckEnabled(next);
    if (next) {
      void checkDailyUpdate().then((result) => {
        if (result) {
          setUpdateInfo(result);
        }
      });
    }
  };

  const handleChooseSaveFolder = async (): Promise<void> => {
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
    setFolderFeedback(null);
    await refresh();
  };

  const handleResetSaveFolder = async (): Promise<void> => {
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
    await refresh();
  };

  useEffect(() => {
    if (!state?.game.hasAssets) {
      return;
    }

    let cancelled = false;

    void loadFarmerAssets()
      .then((loaded) => {
        if (!cancelled) {
          setAssets(loaded);
          setAssetError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setAssetError(err instanceof Error ? err.message : String(err));
        }
      });

    void loadVillagers()
      .then((loaded) => {
        if (!cancelled) {
          setVillagers(loaded);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setVillagers([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [state?.game.hasAssets]);

  useEffect(() => {
    setEditMode(false);
    setEditTarget(null);
    setCollectionCategory(null);
  }, [selectedId]);

  // 读取当前存档的当日与次日天气
  useEffect(() => {
    if (!selectedId) {
      setWeather(null);
      return;
    }
    let cancelled = false;
    setWeather(null);
    void fetchWeather(selectedId)
      .then((res) => {
        if (!cancelled) {
          setWeather(res.available ? res : null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWeather(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, selected?.dto.lastWriteUnixMs]);

  const farmer = selected?.farmer ?? null;
  const isRaining = selected?.summary?.fields?.isRaining === 'true';

  const handleSaved = (backup?: string): void => {
    setEditTarget(null);
    setNotice(
      backup
        ? t(`修改已保存，原存档已自动备份到：${backup}`, `Changes saved. Original save backed up to: ${backup}`)
        : t('修改已保存', 'Changes saved'),
    );
    void refresh();
  };

  const toggleEditMode = (): void => {
    if (editMode) {
      setEditMode(false);
      setEditTarget(null);
      return;
    }
    setShowEditWarning(true);
  };

  return (
    <div className="app">
      <div className="app-inner">
        <header className="topbar">
          <div className="topbar-title">
            <div className="topbar-title-row">
              <h1>{t('星露谷存档仪表盘-byGYT0106', 'Stardew Valley Save Dashboard by GYT0106')}</h1>
              <button
                type="button"
                className="btn small icon-btn"
                onClick={() => setShowSettings(true)}
                title={t('设置', 'Settings')}
                aria-label={t('设置', 'Settings')}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="28"
                  height="28"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
              </button>

              <button
                type="button"
                className={`btn small edit-toggle${editMode ? ' active' : ''}`}
                onClick={toggleEditMode}
                title={editMode ? t('退出编辑模式', 'Exit edit mode') : t('启用存档编辑', 'Enable save editing')}
              >
                ✎ {editMode ? t('退出编辑', 'Exit Edit') : t('编辑', 'Edit')}
              </button>
            </div>
          </div>

          <button type="button" className="btn small" onClick={() => void refresh()}>
            {t('立即刷新', 'Refresh Now')}
          </button>

          <SaveSwitcher
            entries={entries}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onOpenFolder={(id) => void openSaveFolder(id)}
          />
        </header>

        {editMode ? (
          <div className="edit-banner">
            {t(
              '编辑模式已启用：点击带 ✎ 标记的地方进行修改，保存前请确保游戏已完全退出。',
              'Edit mode is on: click items marked with ✎ to edit. Make sure the game is fully closed before saving.',
            )}
          </div>
        ) : null}

        {notice ? (
          <div className="notice-box">
            <span>{notice}</span>
            <button type="button" className="btn small" onClick={() => setNotice(null)}>
              {t('知道了', 'Got it')}
            </button>
          </div>
        ) : null}

        {error ? <div className="error-box">{t(`读取存档失败：${error}`, `Failed to load saves: ${error}`)}</div> : null}
        {assetError ? (
          <div className="error-box">{t(`游戏素材加载失败：${assetError}`, `Failed to load game assets: ${assetError}`)}</div>
        ) : null}
        {uiTextureError ? (
          <div className="error-box">
            {t(
              `界面贴图加载失败（已回退为纯 CSS 主题）：${uiTextureError}`,
              `Failed to load UI textures (falling back to plain CSS theme): ${uiTextureError}`,
            )}
          </div>
        ) : null}
        {assets && assets.missing.length > 0 ? (
          <div className="error-box">
            {t(
              `部分游戏素材加载失败：${assets.missing.join('；')}`,
              `Some game assets failed to load: ${assets.missing.join('; ')}`,
            )}
          </div>
        ) : null}
        {state && !state.game.hasAssets ? (
          <div className="error-box">
            {t(
              '未找到星露谷安装目录，角色外观与日程功能不可用（存档信息仍可查看）。',
              'Stardew Valley installation not found; character appearance and schedules are unavailable (save info is still available).',
            )}
          </div>
        ) : null}

        {loading ? <div className="loading">{t('正在读取存档…', 'Loading saves…')}</div> : null}

        {!loading && entries.length === 0 && !error ? (
          <Panel title={t('没有找到存档', 'No Saves Found')}>
            <p className="empty">
              {t(
                '未在存档目录中找到任何存档，请确认游戏已保存过进度，或手动选择存档文件夹。',
                'No saves were found in the save directory. Make sure the game has saved progress, or select your saves folder manually.',
              )}
            </p>
            {state?.savesRoot ? (
              <p className="empty-path">
                {t(`当前存档目录：${state.savesRoot}`, `Current saves folder: ${state.savesRoot}`)}
              </p>
            ) : null}
            <div className="empty-actions">
              <button
                type="button"
                className="btn"
                onClick={() => void handleChooseSaveFolder()}
                disabled={folderBusy}
              >
                {folderBusy ? t('请选择文件夹…', 'Choose a folder…') : t('手动选择存档文件夹', 'Select Saves Folder')}
              </button>
              {state?.customSavesRoot ? (
                <button
                  type="button"
                  className="btn"
                  onClick={() => void handleResetSaveFolder()}
                  disabled={folderBusy}
                >
                  {t('恢复默认存档目录', 'Restore Default Folder')}
                </button>
              ) : null}
            </div>
            {folderFeedback ? <p className={`empty-feedback ${folderFeedback.kind}`}>{folderFeedback.text}</p> : null}
          </Panel>
        ) : null}

        {farmer ? (
          <>
            <div className="hero">
              <div className="hero-overlay">
                <div className="hero-main">
                  <h2>
                    {farmer.farmName} · {farmer.name}
                  </h2>
                  <span>
                    {formatDate(farmer.date)} ·{' '}
                    {t(`已游玩 ${formatPlaytime(farmer.playtimeMs)}`, `Played ${formatPlaytime(farmer.playtimeMs)}`)}
                  </span>
                </div>
                {weather && (weather.today || weather.tomorrow) ? (
                  <div className="hero-weather">
                    <div className="weather-chip">
                      <span className="weather-tag">{t('今日天气', "Today's Weather")}</span>
                      <span className="weather-value">
                        <WeatherIcon kind={weather.today} />
                        <b>{weatherLabel(weather.today)}</b>
                      </span>
                    </div>
                    <div className="weather-chip">
                      <span className="weather-tag">{t('明日天气', "Tomorrow's Weather")}</span>
                      <span className="weather-value">
                        <WeatherIcon kind={weather.tomorrow} />
                        <b>{weatherLabel(weather.tomorrow)}</b>
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            <nav className="tabs">
              <button type="button" className={`tab${tab === 'home' ? ' active' : ''}`} onClick={() => setTab('home')}>
                {t('主页', 'Home')}
              </button>
              <button
                type="button"
                className={`tab${tab === 'stats' ? ' active' : ''}`}
                onClick={() => setTab('stats')}
              >
                {t('档案统计', 'Stats')}
              </button>
            </nav>

            {tab === 'home' ? (
              <>
                <div className="grid-home">
                  <div className="stack">
                    <Panel
                      title={t('我的角色', 'My Character')}
                      extra={
                        <span className="panel-extra-edit">
                          {farmer.appearance.isMale ? t('男性', 'Male') : t('女性', 'Female')}
                          {editMode ? (
                            <button
                              type="button"
                              className="edit-mark-btn"
                              onClick={() => setEditTarget('appearance')}
                              title={t('编辑角色形象与配饰', 'Edit character appearance and accessories')}
                            >
                              ✎ {t('编辑', 'Edit')}
                            </button>
                          ) : null}
                        </span>
                      }
                    >
                      <FarmerPreview farmer={farmer} assets={assets} />
                    </Panel>

                    <PlayerInventory saveId={selectedId ?? ''} />
                  </div>

                  <div className="stack">
                    <OverviewPanel
                      farmer={farmer}
                      editMode={editMode}
                      onEditMoney={() => setEditTarget('money')}
                      onEditFavorite={() => setEditTarget('favorite')}
                    />
                    <QuestsPanel farmer={farmer} />
                  </div>

                  <div className="stack">
                    <BirthdayPanel farmer={farmer} villagers={villagers} />
                  </div>
                </div>

                <SchedulePanel farmer={farmer} villagers={villagers} isRaining={isRaining} />
              </>
            ) : (
              <>
                <div className="grid-two">
                  <div className="stack">
                    <CollectionPanel farmer={farmer} onOpen={setCollectionCategory} />
                  </div>
                  <div className="stack">
                    <FriendsPanel farmer={farmer} villagers={villagers} />
                  </div>
                </div>

                <ChestPanel
                  saveId={selectedId ?? ''}
                  whichFarm={selected?.summary?.fields?.whichFarm}
                  houseUpgradeLevel={farmer.houseUpgradeLevel}
                />
              </>
            )}
          </>
        ) : null}

        {selected && !selected.farmer && selected.error ? (
          <div className="error-box">
            {t(
              `存档「${selected.dto.folderName}」读取失败：${selected.error}`,
              `Failed to read save "${selected.dto.folderName}": ${selected.error}`,
            )}
          </div>
        ) : null}
      </div>

      {farmer && collectionCategory ? (
        <CollectionModal category={collectionCategory} farmer={farmer} onClose={() => setCollectionCategory(null)} />
      ) : null}

      {showEditWarning ? (
        <EditWarningModal
          onConfirm={() => {
            setShowEditWarning(false);
            setEditMode(true);
          }}
          onCancel={() => setShowEditWarning(false)}
        />
      ) : null}

      {farmer && selectedId && editTarget === 'money' ? (
        <MoneyEditModal
          saveId={selectedId}
          current={farmer.money}
          onClose={() => setEditTarget(null)}
          onSaved={handleSaved}
        />
      ) : null}

      {farmer && selectedId && editTarget === 'favorite' ? (
        <FavoriteEditModal
          saveId={selectedId}
          current={farmer.favoriteThing}
          onClose={() => setEditTarget(null)}
          onSaved={handleSaved}
        />
      ) : null}

      {farmer && selectedId && editTarget === 'appearance' ? (
        <AppearanceEditModal
          saveId={selectedId}
          farmer={farmer}
          assets={assets}
          onClose={() => setEditTarget(null)}
          onSaved={handleSaved}
        />
      ) : null}

      {showSettings ? (
        <SettingsModal
          updateEnabled={updateEnabled}
          onToggleUpdate={handleUpdateToggle}
          onUpdateFound={(info) => setUpdateInfo(info)}
          currentVersion={state?.currentVersion ?? ''}
          savesRoot={state?.savesRoot ?? null}
          customSavesRoot={state?.customSavesRoot ?? false}
          onSaveFolderChanged={() => void refresh()}
          onClose={() => setShowSettings(false)}
        />
      ) : null}

      {updateInfo ? <UpdateModal info={updateInfo} onClose={() => setUpdateInfo(null)} /> : null}
    </div>
  );
}
