import { checkForUpdate, type UpdateCheckResponse } from '../api/client';

const ENABLED_KEY = 'sdv-update-check-enabled';
const LAST_CHECK_KEY = 'sdv-update-last-check';

function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isUpdateCheckEnabled(): boolean {
  try {
    return localStorage.getItem(ENABLED_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setUpdateCheckEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    // 本地存储不可用时忽略
  }
}

// 每天首次启动只检查一次；有新版本时返回版本信息
export async function checkDailyUpdate(): Promise<UpdateCheckResponse | null> {
  if (!isUpdateCheckEnabled()) {
    return null;
  }
  try {
    if (localStorage.getItem(LAST_CHECK_KEY) === localDateKey()) {
      return null;
    }
    localStorage.setItem(LAST_CHECK_KEY, localDateKey());
  } catch {
    // 本地存储不可用时仍尝试检查一次
  }

  try {
    const result = await checkForUpdate();
    return result.hasUpdate ? result : null;
  } catch {
    return null;
  }
}

export async function checkUpdateManually(): Promise<UpdateCheckResponse | null> {
  try {
    localStorage.setItem(LAST_CHECK_KEY, localDateKey());
  } catch {
    // ignore
  }
  try {
    return await checkForUpdate();
  } catch {
    return null;
  }
}
