import { t } from './i18n';
import { loadTexture } from './xnb';

let initialized = false;

export interface UiTextureResult {
  ok: boolean;
  error?: string;
}

function crop(source: HTMLCanvasElement, x: number, y: number, width: number, height: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return '';
  }
  ctx.drawImage(source, x, y, width, height, 0, 0, width, height);
  return canvas.toDataURL('image/png');
}

export async function initUiTextures(): Promise<UiTextureResult> {
  if (initialized) {
    return { ok: true };
  }
  initialized = true;

  try {
    const [letter, textBox, dayBackground, panorama] = await Promise.all([
      loadTexture('LooseSprites/letterBG.xnb'),
      loadTexture('LooseSprites/textBox.xnb'),
      loadTexture('LooseSprites/daybg.xnb'),
      loadTexture('LooseSprites/stardewPanorama.xnb'),
    ]);

    const root = document.documentElement;
    root.style.setProperty('--tex-parchment', `url(${crop(letter, 0, 0, 320, 128)})`);
    root.style.setProperty('--tex-textbox', `url(${textBox.toDataURL('image/png')})`);
    root.style.setProperty('--tex-daybg', `url(${dayBackground.toDataURL('image/png')})`);
    root.style.setProperty('--tex-panorama', `url(${panorama.toDataURL('image/png')})`);
    root.dataset.textures = 'ready';
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(t('界面贴图加载失败，回退到纯 CSS 主题', 'Failed to load UI textures; falling back to plain CSS theme'), error);
    return { ok: false, error: message };
  }
}
