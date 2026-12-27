// 界面语言：跟随系统语言，中文系统显示中文，英文系统显示英文
export type Language = 'zh' | 'en';

let current: Language = 'zh';

export function setLanguage(lang: Language): void {
  current = lang;
}

export function getLanguage(): Language {
  return current;
}

export function isEnglish(): boolean {
  return current === 'en';
}

/** 按当前语言取文案：t('中文', 'English') */
export function t(zh: string, en: string): string {
  return current === 'en' ? en : zh;
}

// 游戏文本文件的语言后缀：中文使用 *.zh-CN.xnb，英文使用默认 *.xnb
export function langFile(base: string): string {
  return current === 'en' ? base : base.replace(/\.xnb$/i, '.zh-CN.xnb');
}

export async function initLanguage(): Promise<void> {
  try {
    const res = await fetch('/api/language');
    if (res.ok) {
      const data = (await res.json()) as { language?: string };
      if (data.language === 'en') {
        current = 'en';
        return;
      }
      if (data.language === 'zh') {
        current = 'zh';
        return;
      }
    }
  } catch {
    // 宿主接口不可用时按浏览器语言判断
  }
  const nav = (typeof navigator !== 'undefined' ? navigator.language : 'zh').toLowerCase();
  current = nav.startsWith('zh') ? 'zh' : 'en';
}
