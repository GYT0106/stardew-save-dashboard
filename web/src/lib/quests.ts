import { langFile } from './i18n';
import { loadXnbJson } from './xnb';

export interface QuestText {
  type: string;
  title: string;
  description: string;
  objective: string;
}

let cache: Promise<Map<string, QuestText>> | null = null;

// 游戏官方任务文本（Data/Quests.xnb），按任务 id 索引，语言随界面语言切换
export function loadQuestData(): Promise<Map<string, QuestText>> {
  if (!cache) {
    cache = loadXnbJson<Record<string, string>>(langFile('Data/Quests.xnb'))
      .then((raw) => {
        const map = new Map<string, QuestText>();
        for (const [id, value] of Object.entries(raw)) {
          if (typeof value !== 'string') {
            continue;
          }
          const parts = value.split('/');
          if (parts.length < 4) {
            continue;
          }
          map.set(id, {
            type: parts[0],
            title: parts[1],
            description: parts[2],
            objective: parts[3],
          });
        }
        return map;
      })
      .catch(() => new Map<string, QuestText>());
  }
  return cache;
}

export function isUsableQuestField(value: string | undefined): boolean {
  if (!value) {
    return false;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed !== '.' && trimmed !== '...' && trimmed !== '-1' && trimmed !== '-';
}
