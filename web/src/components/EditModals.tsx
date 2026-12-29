import { useEffect, useRef, useState, type ReactNode } from 'react';
import { editSave } from '../api/client';
import type { FarmerAssets } from '../lib/farmer/assets';
import {
  FARMER_CANVAS_HEIGHT,
  FARMER_CANVAS_WIDTH,
  FACING_DOWN,
  renderFarmer,
} from '../lib/farmer/render';
import type { FarmerData } from '../lib/save';
import { t } from '../lib/i18n';
import type { Rgba } from '../lib/xml';

export function editWarningText(): string {
  return t(
    '在编辑存档信息前，确保游戏已经完全退出，避免损坏存档！编辑有风险，请备份重要存档再编辑！',
    'Make sure the game is completely closed before editing save data to avoid corrupting the save! Editing carries risk—please back up important saves before editing!',
  );
}

function toHex(color: Rgba): string {
  return `#${[color.r, color.g, color.b].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

function fromHex(hex: string): { r: number; g: number; b: number } {
  const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) {
    return { r: 255, g: 255, b: 255 };
  }
  return {
    r: parseInt(match[1], 16),
    g: parseInt(match[2], 16),
    b: parseInt(match[3], 16),
  };
}

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  hideClose?: boolean;
  children: ReactNode;
}

export function ModalShell({ title, subtitle, onClose, hideClose = false, children }: ModalShellProps) {
  useEffect(() => {
    const handler = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal edit-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h3 className="modal-title">{title}</h3>
            {subtitle ? <span className="modal-sub">{subtitle}</span> : null}
          </div>
          {hideClose ? null : (
            <button type="button" className="btn small" onClick={onClose}>
              {t('关闭', 'Close')}
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

export function EditWarningModal({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <ModalShell
      title={t('启用存档编辑', 'Enable Save Editing')}
      subtitle={t('请先阅读以下警告', 'Please read the following warning first')}
      onClose={onCancel}
    >
      <div className="warning-box">{editWarningText()}</div>
      <div className="modal-actions">
        <button type="button" className="btn" onClick={onCancel}>
          {t('取消', 'Cancel')}
        </button>
        <button type="button" className="btn danger" onClick={onConfirm}>
          {t('我已知晓，启用编辑', 'I Understand, Enable Editing')}
        </button>
      </div>
    </ModalShell>
  );
}

interface MoneyEditModalProps {
  saveId: string;
  current: number;
  onClose: () => void;
  onSaved: (backup?: string) => void;
}

export function MoneyEditModal({ saveId, current, onClose, onSaved }: MoneyEditModalProps) {
  const [value, setValue] = useState(String(current));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (): Promise<void> => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0 || !Number.isInteger(parsed)) {
      setError(t('请输入 0 到 999,999,999 之间的整数', 'Enter an integer between 0 and 999,999,999'));
      return;
    }

    setSaving(true);
    setError(null);
    const result = await editSave(saveId, { money: parsed });
    setSaving(false);

    if (!result.ok) {
      setError(result.error ?? t('保存失败', 'Save failed'));
      return;
    }
    onSaved(result.backup);
  };

  return (
    <ModalShell
      title={t('编辑金币数', 'Edit Gold')}
      subtitle={t('修改后写入存档，游戏内显示的金币会同步变化', 'Writes to the save; the gold shown in-game will update accordingly')}
      onClose={onClose}
    >
      <label className="form-row">
        <span>{t('金币数', 'Gold')}</span>
        <input
          className="input"
          type="number"
          min={0}
          max={999999999}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </label>
      {error ? <div className="error-box">{error}</div> : null}
      <div className="modal-actions">
        <button type="button" className="btn" onClick={onClose}>
          {t('取消', 'Cancel')}
        </button>
        <button type="button" className="btn danger" disabled={saving} onClick={() => void submit()}>
          {saving ? t('保存中…', 'Saving…') : t('保存修改', 'Save Changes')}
        </button>
      </div>
    </ModalShell>
  );
}

interface FavoriteEditModalProps {
  saveId: string;
  current: string;
  onClose: () => void;
  onSaved: (backup?: string) => void;
}

export function FavoriteEditModal({ saveId, current, onClose, onSaved }: FavoriteEditModalProps) {
  const [value, setValue] = useState(current);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (): Promise<void> => {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      setError(t('「最爱」不能为空', '"Favorite Thing" cannot be empty'));
      return;
    }

    setSaving(true);
    setError(null);
    const result = await editSave(saveId, { favoriteThing: trimmed });
    setSaving(false);

    if (!result.ok) {
      setError(result.error ?? t('保存失败', 'Save failed'));
      return;
    }
    onSaved(result.backup);
  };

  return (
    <ModalShell
      title={t('编辑最爱', 'Edit Favorite Thing')}
      subtitle={t('对应创建角色时填写的「最爱的物品」', 'The "favorite thing" entered when creating the character')}
      onClose={onClose}
    >
      <label className="form-row">
        <span>{t('最爱', 'Favorite Thing')}</span>
        <input
          className="input"
          type="text"
          maxLength={60}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </label>
      {error ? <div className="error-box">{error}</div> : null}
      <div className="modal-actions">
        <button type="button" className="btn" onClick={onClose}>
          {t('取消', 'Cancel')}
        </button>
        <button type="button" className="btn danger" disabled={saving} onClick={() => void submit()}>
          {saving ? t('保存中…', 'Saving…') : t('保存修改', 'Save Changes')}
        </button>
      </div>
    </ModalShell>
  );
}

interface AppearanceEditModalProps {
  saveId: string;
  farmer: FarmerData;
  assets: FarmerAssets | null;
  onClose: () => void;
  onSaved: (backup?: string) => void;
}

export function AppearanceEditModal({ saveId, farmer, assets, onClose, onSaved }: AppearanceEditModalProps) {
  const appearance = farmer.appearance;
  const [gender, setGender] = useState<'Male' | 'Female'>(appearance.isMale ? 'Male' : 'Female');
  const [hair, setHair] = useState(String(appearance.hair));
  const [skin, setSkin] = useState(String(appearance.skin));
  const [accessory, setAccessory] = useState(String(appearance.accessory));
  const [facialHair, setFacialHair] = useState(String(appearance.facialHair));
  const [shoes, setShoes] = useState(String(appearance.shoes));
  const [hairColor, setHairColor] = useState(toHex(appearance.hairColor));
  const [pantsColor, setPantsColor] = useState(toHex(appearance.pantsColor));
  const [eyeColor, setEyeColor] = useState(toHex(appearance.eyeColor));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !assets) {
      return;
    }

    const preview: FarmerData = {
      ...farmer,
      appearance: {
        ...appearance,
        isMale: gender === 'Male',
        hair: Number(hair) || 0,
        skin: Number(skin) || 0,
        accessory: Number(accessory),
        facialHair: Number(facialHair),
        shoes: Number(shoes) || 0,
        hairColor: { ...fromHex(hairColor), a: 255 },
        pantsColor: { ...fromHex(pantsColor), a: 255 },
        eyeColor: { ...fromHex(eyeColor), a: 255 },
      },
    };

    renderFarmer(canvas, assets, preview, { facing: FACING_DOWN });
  }, [assets, farmer, appearance, gender, hair, skin, accessory, facialHair, shoes, hairColor, pantsColor, eyeColor]);

  const submit = async (): Promise<void> => {
    const hairNum = Number(hair);
    const skinNum = Number(skin);
    const accessoryNum = Number(accessory);
    const facialNum = Number(facialHair);
    const shoesNum = Number(shoes);

    if (![hairNum, skinNum, accessoryNum, facialNum, shoesNum].every(Number.isInteger)) {
      setError(t('外观编号必须是整数', 'Appearance IDs must be integers'));
      return;
    }

    setSaving(true);
    setError(null);
    const result = await editSave(saveId, {
      gender,
      hair: hairNum,
      skin: skinNum,
      accessory: accessoryNum,
      facialHair: facialNum,
      shoes: shoesNum,
      hairColor: fromHex(hairColor),
      pantsColor: fromHex(pantsColor),
      eyeColor: fromHex(eyeColor),
    });
    setSaving(false);

    if (!result.ok) {
      setError(result.error ?? t('保存失败', 'Save failed'));
      return;
    }
    onSaved(result.backup);
  };

  return (
    <ModalShell
      title={t('编辑角色形象与配饰', 'Edit Character Appearance & Accessories')}
      subtitle={t(
        '修改发型、肤色、配饰、性别与配色；服装仍可在游戏内更换',
        'Edit hairstyle, skin tone, accessories, gender and colors; clothes can still be changed in-game',
      )}
      onClose={onClose}
    >
      <div className="appearance-editor">
        <div className="appearance-preview">
          <canvas ref={canvasRef} width={FARMER_CANVAS_WIDTH} height={FARMER_CANVAS_HEIGHT} className="farmer-canvas" />
          <span className="hint">{t('实时预览', 'Live Preview')}</span>
        </div>

        <div className="appearance-fields">
          <label className="form-row">
            <span>{t('性别', 'Gender')}</span>
            <select className="select" value={gender} onChange={(event) => setGender(event.target.value as 'Male' | 'Female')}>
              <option value="Male">{t('男性', 'Male')}</option>
              <option value="Female">{t('女性', 'Female')}</option>
            </select>
          </label>
          <label className="form-row">
            <span>{t('发型编号（0–200）', 'Hairstyle ID (0–200)')}</span>
            <input className="input" type="number" min={0} max={200} value={hair} onChange={(e) => setHair(e.target.value)} />
          </label>
          <label className="form-row">
            <span>{t('肤色编号（0–23）', 'Skin Tone ID (0–23)')}</span>
            <input className="input" type="number" min={0} max={23} value={skin} onChange={(e) => setSkin(e.target.value)} />
          </label>
          <label className="form-row">
            <span>{t('配饰编号（-1 为无）', 'Accessory ID (-1 for none)')}</span>
            <input
              className="input"
              type="number"
              min={-1}
              max={40}
              value={accessory}
              onChange={(e) => setAccessory(e.target.value)}
            />
          </label>
          <label className="form-row">
            <span>{t('胡须编号（-1 为无）', 'Facial Hair ID (-1 for none)')}</span>
            <input
              className="input"
              type="number"
              min={-1}
              max={20}
              value={facialHair}
              onChange={(e) => setFacialHair(e.target.value)}
            />
          </label>
          <label className="form-row">
            <span>{t('鞋子配色编号（0–20）', 'Shoe Color ID (0–20)')}</span>
            <input className="input" type="number" min={0} max={20} value={shoes} onChange={(e) => setShoes(e.target.value)} />
          </label>
          <label className="form-row">
            <span>{t('发色', 'Hair Color')}</span>
            <input className="color-input" type="color" value={hairColor} onChange={(e) => setHairColor(e.target.value)} />
          </label>
          <label className="form-row">
            <span>{t('裤色', 'Pants Color')}</span>
            <input className="color-input" type="color" value={pantsColor} onChange={(e) => setPantsColor(e.target.value)} />
          </label>
          <label className="form-row">
            <span>{t('瞳色', 'Eye Color')}</span>
            <input className="color-input" type="color" value={eyeColor} onChange={(e) => setEyeColor(e.target.value)} />
          </label>
        </div>
      </div>

      {!assets ? (
        <p className="hint">
          {t(
            '游戏素材尚未加载完成，无法实时预览，但仍可保存修改。',
            'Game assets are not loaded yet, so live preview is unavailable, but changes can still be saved.',
          )}
        </p>
      ) : null}
      {error ? <div className="error-box">{error}</div> : null}

      <div className="modal-actions">
        <button type="button" className="btn" onClick={onClose}>
          {t('取消', 'Cancel')}
        </button>
        <button type="button" className="btn danger" disabled={saving} onClick={() => void submit()}>
          {saving ? t('保存中…', 'Saving…') : t('保存修改', 'Save Changes')}
        </button>
      </div>
    </ModalShell>
  );
}
