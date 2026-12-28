import { checkForUpdate, type UpdateCheckResponse } from '../api/client';

const ENABLED_KEY = 'sdv-update-check-enabled';
const LAST_CHECK_KEY = 'sdv-update-last-check';
const SKIPPED_VERSION_KEY = 'sdv-update-skipped-version';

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

export function skipVersion(version: string): void {
  try {
    localStorage.setItem(SKIPPED_VERSION_KEY, version);
  } catch {
    // ignore
  }
}

export function isVersionSkipped(version: string | null | undefined): boolean {
  if (!version) {
    return false;
  }
  try {
    return localStorage.getItem(SKIPPED_VERSION_KEY) === version;
  } catch {
    return false;
  }
}

// 每天首次启动只检查一次；有新版本且未被忽略时返回版本信息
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
    if (!result.hasUpdate || isVersionSkipped(result.latestVersion)) {
      return null;
    }
    return result;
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
