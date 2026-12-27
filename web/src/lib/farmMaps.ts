import standardFarm from 'stardew-valley-data/images/maps/full-image/Standard Farm Map.png';
import riverlandFarm from 'stardew-valley-data/images/maps/full-image/Riverland Farm Map.png';
import forestFarm from 'stardew-valley-data/images/maps/full-image/Forest Farm Map.png';
import hilltopFarm from 'stardew-valley-data/images/maps/full-image/Hilltop Farm Map.png';
import wildernessFarm from 'stardew-valley-data/images/maps/full-image/Wilderness Farm Map.png';
import fourCornersFarm from 'stardew-valley-data/images/maps/full-image/Four Corners Farm Map.png';
import beachFarm from 'stardew-valley-data/images/maps/full-image/Beach Farm Map.png';
import meadowlandsFarm from 'stardew-valley-data/images/maps/full-image/Meadowlands Farm Map.png';
import { t } from './i18n';

export interface FarmMapInfo {
  image: string;
  cols: number;
  rows: number;
  label: string;
  labelEn: string;
  /** 游戏内地图名（Maps/<mapName>.xnb），用于渲染真实地形 */
  mapName: string;
}

// whichFarm 与农场地图的对应关系（cols/rows 为地图的格子数，与 Farm.getMapNameFromTypeInt 一致）
export const FARM_MAPS: Record<string, FarmMapInfo> = {
  '0': { image: standardFarm, cols: 80, rows: 65, label: '标准农场', labelEn: 'Standard Farm', mapName: 'Farm' },
  '1': { image: riverlandFarm, cols: 80, rows: 65, label: '河边农场', labelEn: 'Riverland Farm', mapName: 'Farm_Fishing' },
  '2': { image: forestFarm, cols: 80, rows: 65, label: '森林农场', labelEn: 'Forest Farm', mapName: 'Farm_Foraging' },
  '3': { image: hilltopFarm, cols: 80, rows: 65, label: '山顶农场', labelEn: 'Hilltop Farm', mapName: 'Farm_Mining' },
  '4': { image: wildernessFarm, cols: 80, rows: 65, label: '荒野农场', labelEn: 'Wilderness Farm', mapName: 'Farm_Combat' },
  '5': { image: fourCornersFarm, cols: 80, rows: 80, label: '四角农场', labelEn: 'Four Corners Farm', mapName: 'Farm_FourCorners' },
  '6': { image: beachFarm, cols: 110, rows: 110, label: '海滩农场', labelEn: 'Beach Farm', mapName: 'Farm_Island' },
  '7': { image: meadowlandsFarm, cols: 100, rows: 75, label: '草原农场', labelEn: 'Meadowlands Farm', mapName: 'Farm_Ranching' },
};

export function farmMapFor(whichFarm: string | undefined): FarmMapInfo | null {
  if (!whichFarm) {
    return null;
  }
  const info = FARM_MAPS[whichFarm.trim()] ?? null;
  if (!info) {
    return null;
  }
  return { ...info, label: t(info.label, info.labelEn) };
}
