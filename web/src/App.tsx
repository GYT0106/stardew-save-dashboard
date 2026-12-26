import { useEffect, useState } from 'react';
import { openSaveFolder } from './api/client';
import { BirthdayPanel } from './components/BirthdayPanel';
import { FarmerPreview } from './components/FarmerPreview';
import { CollectionPanel, FriendsPanel, OverviewPanel, QuestsPanel } from './components/OverviewPanel';
import { Panel } from './components/Panel';
import { SaveSwitcher } from './components/SaveSwitcher';
import { SchedulePanel } from './components/SchedulePanel';
import { useSaves } from './hooks/useSaves';
import { loadFarmerAssets, type FarmerAssets } from './lib/farmer/assets';
import { formatDate } from './lib/gameDate';
import { loadVillagers, type VillagerInfo } from './lib/npc';
import { formatPlaytime } from './lib/save';
import { initUiTextures } from './lib/uiTextures';

type Tab = 'home' | 'stats';

export default function App() {
  const { state, entries, selected, selectedId, setSelectedId, loading, error, live, lastSync, refresh } =
    useSaves();
  const [assets, setAssets] = useState<FarmerAssets | null>(null);
  const [villagers, setVillagers] = useState<VillagerInfo[]>([]);
  const [tab, setTab] = useState<Tab>('home');
  const [assetError, setAssetError] = useState<string | null>(null);
  const [uiTextureError, setUiTextureError] = useState<string | null>(null);

  useEffect(() => {
    void initUiTextures().then((result) => {
      if (!result.ok) {
        setUiTextureError(result.error ?? '未知错误');
      }
    });
  }, []);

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

  const farmer = selected?.farmer ?? null;
  const isRaining = selected?.summary?.fields?.isRaining === 'true';

  return (
    <div className="app">
      <div className="app-inner">
        <header className="topbar">
          <div className="topbar-title">
            <h1>星露谷存档仪表盘</h1>
            <span>自动识别存档 · 实时监听文件变化</span>
          </div>

          <div className="topbar-status">
            <span className={`live-dot${live ? '' : ' offline'}`} />
            <span>{live ? '实时监听中' : '监听连接中'}</span>
            <span>·</span>
            <span>同步 {new Date(lastSync).toLocaleTimeString('zh-CN', { hour12: false })}</span>
          </div>

          <button type="button" className="btn small" onClick={() => void refresh()}>
            立即刷新
          </button>

          <SaveSwitcher
            entries={entries}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onOpenFolder={(id) => void openSaveFolder(id)}
          />
        </header>

        {error ? <div className="error-box">读取存档失败：{error}</div> : null}
        {assetError ? <div className="error-box">游戏素材加载失败：{assetError}</div> : null}
        {uiTextureError ? (
          <div className="error-box">界面贴图加载失败（已回退为纯 CSS 主题）：{uiTextureError}</div>
        ) : null}
        {assets && assets.missing.length > 0 ? (
          <div className="error-box">部分游戏素材加载失败：{assets.missing.join('；')}</div>
        ) : null}
        {state && !state.game.hasAssets ? (
          <div className="error-box">未找到星露谷安装目录，角色外观与日程功能不可用（存档信息仍可查看）。</div>
        ) : null}

        {loading ? <div className="loading">正在读取存档…</div> : null}

        {!loading && entries.length === 0 && !error ? (
          <Panel title="没有找到存档">
            <p className="empty">未在存档目录中找到任何存档，请确认游戏已保存过进度。</p>
          </Panel>
        ) : null}

        {farmer ? (
          <>
            <div className="hero">
              <div className="hero-overlay">
                <h2>
                  {farmer.farmName} · {farmer.name}
                </h2>
                <span>
                  {formatDate(farmer.date)} · 已游玩 {formatPlaytime(farmer.playtimeMs)}
                </span>
              </div>
            </div>

            <nav className="tabs">
              <button type="button" className={`tab${tab === 'home' ? ' active' : ''}`} onClick={() => setTab('home')}>
                主页
              </button>
              <button
                type="button"
                className={`tab${tab === 'stats' ? ' active' : ''}`}
                onClick={() => setTab('stats')}
              >
                档案统计
              </button>
            </nav>

            {tab === 'home' ? (
              <>
                <div className="grid-home">
                  <Panel title="我的角色" extra={farmer.appearance.isMale ? '男性' : '女性'}>
                    <FarmerPreview farmer={farmer} assets={assets} />
                  </Panel>

                  <div className="stack">
                    <OverviewPanel farmer={farmer} />
                    <QuestsPanel farmer={farmer} />
                  </div>

                  <div className="stack">
                    <BirthdayPanel farmer={farmer} villagers={villagers} />
                  </div>
                </div>

                <SchedulePanel farmer={farmer} villagers={villagers} isRaining={isRaining} />
              </>
            ) : (
              <div className="grid-two">
                <div className="stack">
                  <CollectionPanel farmer={farmer} />
                </div>
                <div className="stack">
                  <FriendsPanel farmer={farmer} villagers={villagers} />
                </div>
              </div>
            )}
          </>
        ) : null}

        {selected && !selected.farmer && selected.error ? (
          <div className="error-box">存档「{selected.dto.folderName}」读取失败：{selected.error}</div>
        ) : null}
      </div>
    </div>
  );
}
