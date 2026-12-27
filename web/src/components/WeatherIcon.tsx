// 存档里的天气值（1.6：Sun / Rain / Storm / Snow / Wind / GreenRain）转换为显示名称与图标
import { t } from '../lib/i18n';

export type WeatherKind = 'sun' | 'rain' | 'storm' | 'snow' | 'wind' | 'greenrain' | 'festival' | 'unknown';

export function normalizeWeather(raw: string): WeatherKind {
  const key = raw.trim().toLowerCase().replace(/[^a-z]/g, '');
  if (!key) {
    return 'unknown';
  }
  if (key.startsWith('sun')) {
    return 'sun';
  }
  if (key.startsWith('rain')) {
    return 'rain';
  }
  if (key.startsWith('storm') || key.startsWith('thunder')) {
    return 'storm';
  }
  if (key.startsWith('snow')) {
    return 'snow';
  }
  if (key.startsWith('wind') || key.startsWith('debris')) {
    return 'wind';
  }
  if (key.startsWith('green')) {
    return 'greenrain';
  }
  if (key.startsWith('festival')) {
    return 'festival';
  }
  return 'unknown';
}

export function weatherLabel(raw: string): string {
  switch (normalizeWeather(raw)) {
    case 'sun':
      return t('晴天', 'Sunny');
    case 'rain':
      return t('雨天', 'Rainy');
    case 'storm':
      return t('雷雨', 'Storm');
    case 'snow':
      return t('雪天', 'Snowy');
    case 'wind':
      return t('大风', 'Windy');
    case 'greenrain':
      return t('苔雨', 'Green Rain');
    case 'festival':
      return t('节日', 'Festival');
    default:
      return raw || t('未知', 'Unknown');
  }
}

export function WeatherIcon({ kind, size = 26 }: { kind: string; size?: number }) {
  const normalized = normalizeWeather(kind);
  const cloud = '#dfe6ee';
  const cloudDark = '#9fb0c2';

  return (
    <svg
      className="weather-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      {normalized === 'sun' ? (
        <>
          <g stroke="#ffd24a" strokeWidth="2" strokeLinecap="square">
            <line x1="12" y1="2" x2="12" y2="5" />
            <line x1="12" y1="19" x2="12" y2="22" />
            <line x1="2" y1="12" x2="5" y2="12" />
            <line x1="19" y1="12" x2="22" y2="12" />
            <line x1="5" y1="5" x2="7" y2="7" />
            <line x1="17" y1="17" x2="19" y2="19" />
            <line x1="5" y1="19" x2="7" y2="17" />
            <line x1="17" y1="7" x2="19" y2="5" />
          </g>
          <circle cx="12" cy="12" r="4.5" fill="#ffd24a" />
        </>
      ) : normalized === 'rain' ? (
        <>
          <path d="M6 15h12a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6-1.2A3.6 3.6 0 0 0 6 15z" fill={cloud} />
          <g stroke="#4fa3ff" strokeWidth="2" strokeLinecap="square">
            <line x1="8" y1="17" x2="7" y2="21" />
            <line x1="12" y1="17" x2="11" y2="21" />
            <line x1="16" y1="17" x2="15" y2="21" />
          </g>
        </>
      ) : normalized === 'storm' ? (
        <>
          <path d="M6 14h12a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6-1.2A3.6 3.6 0 0 0 6 14z" fill={cloudDark} />
          <polygon points="13,14 8,20 12,20 10,24 17,17 13,17" fill="#ffd24a" />
        </>
      ) : normalized === 'snow' ? (
        <>
          <path d="M6 14h12a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6-1.2A3.6 3.6 0 0 0 6 14z" fill={cloud} />
          <g fill="#cfe9ff">
            <rect x="7" y="17" width="2" height="2" />
            <rect x="11" y="19" width="2" height="2" />
            <rect x="15" y="17" width="2" height="2" />
          </g>
        </>
      ) : normalized === 'wind' ? (
        <>
          <path d="M6 13h12a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6-1.2A3.6 3.6 0 0 0 6 13z" fill={cloud} />
          <g stroke="#b8e0ff" strokeWidth="2" strokeLinecap="square">
            <line x1="4" y1="17" x2="15" y2="17" />
            <line x1="7" y1="21" x2="19" y2="21" />
          </g>
        </>
      ) : normalized === 'greenrain' ? (
        <>
          <path d="M6 14h12a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6-1.2A3.6 3.6 0 0 0 6 14z" fill="#bfe8a8" />
          <g stroke="#5fd35a" strokeWidth="2" strokeLinecap="square">
            <line x1="8" y1="16" x2="7" y2="21" />
            <line x1="12" y1="16" x2="11" y2="21" />
            <line x1="16" y1="16" x2="15" y2="21" />
          </g>
        </>
      ) : normalized === 'festival' ? (
        <>
          <polygon points="12,3 14.6,9.2 21,9.6 16,13.8 17.6,20 12,16.5 6.4,20 8,13.8 3,9.6 9.4,9.2" fill="#ffd24a" />
        </>
      ) : (
        <path d="M6 15h12a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6-1.2A3.6 3.6 0 0 0 6 15z" fill={cloud} />
      )}
    </svg>
  );
}
