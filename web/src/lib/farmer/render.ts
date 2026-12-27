import type { FarmerAppearance, FarmerData } from '../save';
import type { Rgba } from '../xml';
import { t } from '../i18n';
import type { FarmerAssets, HairMeta } from './assets';

export const FARMER_CANVAS_WIDTH = 112;
export const FARMER_CANVAS_HEIGHT = 176;

export const FACING_UP = 0;
export const FACING_RIGHT = 1;
export const FACING_DOWN = 2;
export const FACING_LEFT = 3;

const ORIGIN_X = 20;
const ORIGIN_Y = 28;
const SCALE = 4;
const FRAME_W = 16;
const FRAME_H = 32;
const TRANSPARENT_SKIN = -12345;

const STANDING_FRAME: Record<number, number> = {
  [FACING_UP]: 12,
  [FACING_RIGHT]: 6,
  [FACING_DOWN]: 0,
  [FACING_LEFT]: 6,
};

const FEATURE_Y_OFFSET: number[] = [
  1, 2, 2, 0, 5, 6, 1, 2, 2, 1, 0, 2, 0, 1, 1, 0, 2, 2, 3, 3, 2, 2, 1, 1, 0, 0, 2, 2, 4, 4, 0, 0, 1, 2, 1, 1,
  1, 1, 0, 0, 1, 1, 1, 0, 0, -2, -1, 1, 1, 0, -1, -2, -1, -1, 5, 4, 0, 0, 3, 2, -1, 0, 4, 2, 0, 0, 2, 1, 0, -1,
  1, -2, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1, -1, -1, -1, -1, 1, 1, 0, 0, 0, 0, 4, 1, 0, 1, 2, 1, 0, 1, 0, 1,
  2, -3, -4, -1, 0, 0, 2, 1, -4, -1, 0, 0, -3, 0, 0, -1, 0, 0, 2, 1, 1,
];

const FEATURE_X_OFFSET: number[] = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0, 0,
  -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
];

const HAIRSTYLE_HAT_OFFSET: number[] = [0, 0, 0, 4, 0, 0, 3, 0, 4, 0, 0, 0, 0, 0, 0, 0];

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 255 };

export interface RenderOptions {
  facing: number;
  frame?: number;
}

export function walkFrames(facing: number): number[] {
  const base = STANDING_FRAME[facing] ?? 0;
  return [base + 1, base, base + 2, base];
}

function clampByte(value: number): number {
  return Math.min(255, Math.max(0, value));
}

function opaque(color: Rgba): Rgba {
  return { r: color.r, g: color.g, b: color.b, a: 255 };
}

function sameColor(a: Rgba, b: Rgba): boolean {
  return a.r === b.r && a.g === b.g && a.b === b.b && a.a === b.a;
}

function changeBrightness(color: Rgba, brightness: number): Rgba {
  const blueDelta = brightness > 0 ? Math.trunc((brightness * 5) / 6) : Math.trunc((brightness * 8) / 7);
  return {
    r: clampByte(color.r + brightness),
    g: clampByte(color.g + brightness),
    b: clampByte(color.b + blueDelta),
    a: color.a,
  };
}

function multiplyColor(a: Rgba, b: Rgba): Rgba {
  return {
    r: clampByte(Math.round((a.r / 255) * (b.r / 255) * 255)),
    g: clampByte(Math.round((a.g / 255) * (b.g / 255) * 255)),
    b: clampByte(Math.round((a.b / 255) * (b.b / 255) * 255)),
    a: clampByte(Math.round((a.a / 255) * (b.a / 255) * 255)),
  };
}

const pixelCache = new WeakMap<HTMLCanvasElement, ImageData>();

function pixelsOf(canvas: HTMLCanvasElement): ImageData {
  const cached = pixelCache.get(canvas);
  if (cached) {
    return cached;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error(t('无法读取画布像素', 'Unable to read canvas pixels'));
  }

  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  pixelCache.set(canvas, data);
  return data;
}

function pixelAtIndex(image: ImageData, index: number): Rgba {
  const p = index * 4;
  if (p < 0 || p + 3 >= image.data.length) {
    return { r: 0, g: 0, b: 0, a: 0 };
  }
  return { r: image.data[p], g: image.data[p + 1], b: image.data[p + 2], a: image.data[p + 3] };
}

function rgbaKey(color: Rgba): string {
  return `${color.r},${color.g},${color.b},${color.a}`;
}

interface RecolorInput {
  baseKey: keyof FarmerAssets['base'];
  skin: number;
  shoes: number;
  eyeColor: Rgba;
  shirtColor: Rgba;
  shirtIndex: number;
  hasSleeves: boolean;
}

const recolorCache = new Map<string, HTMLCanvasElement>();

function recoloredBase(assets: FarmerAssets, input: RecolorInput): HTMLCanvasElement | null {
  const key = [
    input.baseKey,
    input.skin,
    input.shoes,
    rgbaKey(input.eyeColor),
    rgbaKey(input.shirtColor),
    input.shirtIndex,
    input.hasSleeves ? 1 : 0,
  ].join('|');

  const cached = recolorCache.get(key);
  if (cached) {
    return cached;
  }

  const source = assets.base[input.baseKey];
  if (!source) {
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error(t('无法创建画布', 'Unable to create canvas'));
  }
  ctx.drawImage(source, 0, 0);

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = image.data;

  const buckets = new Map<number, number[]>();
  for (let p = 0; p < data.length; p += 4) {
    const packed = ((data[p + 3] << 24) | (data[p + 2] << 16) | (data[p + 1] << 8) | data[p]) >>> 0;
    const list = buckets.get(packed);
    if (list) {
      list.push(p);
    } else {
      buckets.set(packed, [p]);
    }
  }

  const positionsFor = (index: number): number[] => {
    const p = index * 4;
    if (p + 3 >= data.length) {
      return [];
    }
    const packed = ((data[p + 3] << 24) | (data[p + 2] << 16) | (data[p + 1] << 8) | data[p]) >>> 0;
    return buckets.get(packed) ?? [];
  };

  const paint = (positions: number[], color: Rgba): void => {
    for (const p of positions) {
      data[p] = color.r;
      data[p + 1] = color.g;
      data[p + 2] = color.b;
      data[p + 3] = color.a;
    }
  };

  // eyes
  const eye = { ...input.eyeColor };
  const darker = changeBrightness(eye, -75);
  if (sameColor(eye, darker)) {
    eye.b = clampByte(eye.b + 10);
  }
  paint(positionsFor(276), eye);
  paint(positionsFor(277), darker);

  // skin
  let skinColors: Rgba[] = [WHITE, WHITE, WHITE];
  if (assets.skinColors) {
    const skinImage = pixelsOf(assets.skinColors);
    let skinRow = input.skin;
    if (skinRow < 0) {
      skinRow = skinImage.height - 1;
    }
    if (skinRow > skinImage.height - 1) {
      skinRow = 0;
    }
    const skinBase = skinRow * skinImage.width;
    skinColors = [
      pixelAtIndex(skinImage, skinBase),
      pixelAtIndex(skinImage, skinBase + 1),
      pixelAtIndex(skinImage, skinBase + 2),
    ];
    paint(positionsFor(260), skinColors[0]);
    paint(positionsFor(261), skinColors[1]);
    paint(positionsFor(262), skinColors[2]);
  }

  // shoes
  if (assets.shoeColors) {
    const shoeImage = pixelsOf(assets.shoeColors);
    let shoeRow = Number.isFinite(input.shoes) ? input.shoes : 12;
    if (shoeRow < 0) {
      shoeRow = 12;
    }
    if (shoeRow >= shoeImage.height) {
      shoeRow = shoeImage.height - 1;
    }
    const shoeBase = shoeRow * shoeImage.width;
    for (let i = 0; i < 4; i++) {
      paint(positionsFor(268 + i), pixelAtIndex(shoeImage, shoeBase + i));
    }
  }

  // sleeves
  const shirtTexture = assets.shirts;
  if (!shirtTexture || !input.hasSleeves) {
    paint(positionsFor(256), skinColors[0]);
    paint(positionsFor(257), skinColors[1]);
    paint(positionsFor(258), skinColors[2]);
  } else {
    const shirtImage = pixelsOf(shirtTexture);
    const shirtWidth = shirtTexture.width;
    const shirtPixelCount = shirtImage.data.length / 4;
    const sleeveIndex =
      Math.floor((input.shirtIndex * 8) / 128) * 32 * shirtWidth + ((input.shirtIndex * 8) % 128) + shirtWidth * 4;
    const dyeIndex = sleeveIndex + 128;

    if (sleeveIndex >= shirtPixelCount) {
      paint(positionsFor(256), skinColors[0]);
      paint(positionsFor(257), skinColors[1]);
      paint(positionsFor(258), skinColors[2]);
    } else {
      let tint = opaque(input.shirtColor);

      let source = pixelAtIndex(shirtImage, dyeIndex);
      if (source.a < 255) {
        source = pixelAtIndex(shirtImage, sleeveIndex);
        tint = WHITE;
      }
      paint(positionsFor(256), multiplyColor(source, tint));

      source = pixelAtIndex(shirtImage, dyeIndex - shirtWidth);
      if (source.a < 255) {
        source = pixelAtIndex(shirtImage, sleeveIndex - shirtWidth);
        tint = WHITE;
      }
      paint(positionsFor(257), multiplyColor(source, tint));

      source = pixelAtIndex(shirtImage, dyeIndex - shirtWidth * 2);
      if (source.a < 255) {
        source = pixelAtIndex(shirtImage, sleeveIndex - shirtWidth * 2);
        tint = WHITE;
      }
      paint(positionsFor(258), multiplyColor(source, tint));
    }
  }

  ctx.putImageData(image, 0, 0);
  recolorCache.set(key, canvas);
  return canvas;
}

function tintedRegion(
  source: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  tint: Rgba,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error(t('无法创建画布', 'Unable to create canvas'));
  }

  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
  const image = ctx.getImageData(0, 0, sw, sh);
  const data = image.data;

  for (let p = 0; p < data.length; p += 4) {
    if (data[p + 3] === 0) {
      continue;
    }
    data[p] = clampByte(Math.round((data[p] * tint.r) / 255));
    data[p + 1] = clampByte(Math.round((data[p + 1] * tint.g) / 255));
    data[p + 2] = clampByte(Math.round((data[p + 2] * tint.b) / 255));
    data[p + 3] = clampByte(Math.round((data[p + 3] * tint.a) / 255));
  }

  ctx.putImageData(image, 0, 0);
  return canvas;
}

interface DrawOptions {
  flip?: boolean;
  tint?: Rgba;
}

function drawRegion(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement | null,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  options: DrawOptions = {},
): void {
  if (!source) {
    return;
  }

  if (sx < 0 || sy < 0 || sw <= 0 || sh <= 0 || sx + sw > source.width || sy + sh > source.height) {
    return;
  }

  let image: CanvasImageSource = source;
  let sourceX = sx;
  let sourceY = sy;

  if (options.tint) {
    image = tintedRegion(source, sx, sy, sw, sh, options.tint);
    sourceX = 0;
    sourceY = 0;
  }

  if (options.flip) {
    ctx.save();
    ctx.translate(dx + dw, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(image, sourceX, sourceY, sw, sh, 0, 0, dw, dh);
    ctx.restore();
    return;
  }

  ctx.drawImage(image, sourceX, sourceY, sw, sh, dx, dy, dw, dh);
}

function isAccessoryFacialHair(which: number): boolean {
  if (which >= 6) {
    if (which >= 19) {
      return which <= 22;
    }
    return false;
  }
  return true;
}

function drawAccessoryBelowHair(which: number): boolean {
  if (which >= 8) {
    return isAccessoryFacialHair(which);
  }
  return true;
}

function resolveHairIndex(appearance: FarmerAppearance): number {
  const hat = appearance.hat;
  if (!hat) {
    return appearance.hair;
  }

  const drawType = hat.hairDrawType ?? 0;
  if (drawType === 2) {
    return -1;
  }

  if (drawType !== 1) {
    return appearance.hair;
  }

  const hair = appearance.hair;
  if (hair >= 50 && hair <= 55) {
    return hair;
  }

  switch (hair) {
    case 48:
      return 6;
    case 49:
      return 52;
    case 3:
      return 11;
    case 1:
    case 5:
    case 6:
    case 9:
    case 11:
    case 17:
    case 20:
    case 23:
    case 24:
    case 25:
    case 27:
    case 28:
    case 29:
    case 30:
    case 32:
    case 33:
    case 34:
    case 36:
    case 39:
    case 41:
    case 43:
    case 44:
    case 45:
    case 46:
    case 47:
      return hair;
    case 18:
    case 19:
    case 21:
    case 31:
      return 23;
    case 42:
      return 46;
    default:
      if (hair >= 16) {
        return hair < 100 ? 30 : hair;
      }
      return 7;
  }
}

function resolveShirtIndex(appearance: FarmerAppearance): number {
  const shirt = appearance.shirt;
  if (!shirt) {
    return appearance.isMale ? 209 : 41;
  }
  if (!appearance.isMale && shirt.indexInTileSheetFemale !== null) {
    return shirt.indexInTileSheetFemale;
  }
  return shirt.indexInTileSheet ?? (appearance.isMale ? 209 : 41);
}

function resolvePantsIndex(appearance: FarmerAppearance): number {
  const pants = appearance.pants;
  if (!pants) {
    return 14;
  }
  return pants.indexInTileSheet ?? 14;
}

function resolveShoeIndex(appearance: FarmerAppearance): number {
  const boots = appearance.boots;
  if (boots && boots.indexInColorSheet !== null) {
    return boots.indexInColorSheet;
  }
  return Number.isFinite(appearance.shoes) ? appearance.shoes : 12;
}

function isBaldStyle(assets: FarmerAssets, hair: number): boolean {
  const meta = assets.hairData[hair];
  if (meta) {
    return meta.isBaldStyle;
  }
  return hair >= 49 && hair <= 55;
}

export function renderFarmer(
  target: HTMLCanvasElement,
  assets: FarmerAssets,
  farmer: FarmerData,
  options: RenderOptions,
): void {
  const ctx = target.getContext('2d');
  if (!ctx) {
    return;
  }

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, target.width, target.height);

  const appearance = farmer.appearance;
  const isMale = appearance.isMale;
  const facing = options.facing;
  const frame = options.frame ?? STANDING_FRAME[facing] ?? 0;
  const flipBase = facing === FACING_LEFT;

  const offsetX = FEATURE_X_OFFSET[frame] ?? 0;
  const offsetY = FEATURE_Y_OFFSET[frame] ?? 0;
  const heightOffset = isMale ? 0 : 4;

  let hairIndex = resolveHairIndex(appearance);
  let hairMeta: HairMeta | null = assets.hairData[hairIndex] ?? null;
  const hat = appearance.hat;

  if (hat && hat.hairDrawType === 1 && hairMeta && hairMeta.coveredIndex !== -1) {
    hairIndex = hairMeta.coveredIndex;
    hairMeta = assets.hairData[hairIndex] ?? null;
  }

  const shirtIndex = resolveShirtIndex(appearance);
  const pantsIndex = resolvePantsIndex(appearance);
  const shirtColor = opaque(appearance.shirt?.color ?? WHITE);
  const pantsColor = opaque(appearance.pants?.color ?? appearance.pantsColor);
  const hasSleeves = appearance.shirt ? (assets.shirtData[appearance.shirt.itemId]?.hasSleeves ?? true) : true;

  const baseKey = (isMale ? 'male' : 'female') + (isBaldStyle(assets, appearance.hair) ? 'Bald' : '');
  const base = recoloredBase(assets, {
    baseKey: baseKey as keyof FarmerAssets['base'],
    skin: appearance.skin,
    shoes: resolveShoeIndex(appearance),
    eyeColor: appearance.eyeColor,
    shirtColor,
    shirtIndex,
    hasSleeves,
  });

  const frameX = (frame % 6) * FRAME_W;
  const frameY = Math.floor(frame / 6) * FRAME_H;
  const originX = ORIGIN_X;
  const originY = ORIGIN_Y;

  // base body
  drawRegion(ctx, base, frameX, frameY, FRAME_W, FRAME_H, originX, originY, FRAME_W * SCALE, FRAME_H * SCALE, {
    flip: flipBase,
  });

  // pants
  if (appearance.skin !== TRANSPARENT_SKIN || appearance.pants) {
    const pantsX = frameX + (pantsIndex % 10) * 192 + (isMale ? 0 : 96);
    const pantsY = frameY + Math.floor(pantsIndex / 10) * 688;
    drawRegion(
      ctx,
      assets.pants,
      pantsX,
      pantsY,
      FRAME_W,
      FRAME_H,
      originX,
      originY,
      FRAME_W * SCALE,
      FRAME_H * SCALE,
      { flip: flipBase, tint: pantsColor },
    );
  }

  // shirt
  const shirtFacingOffset = [24, 8, 0, 16][facing] ?? 0;
  const shirtSourceX = (shirtIndex * 8) % 128;
  const shirtSourceY = Math.floor((shirtIndex * 8) / 128) * 32 + shirtFacingOffset;
  const shirtDestX = originX + 16 + (facing === FACING_LEFT ? -offsetX * 4 : offsetX * 4);
  const shirtDestY = originY + 56 + offsetY * 4 + heightOffset;

  drawRegion(ctx, assets.shirts, shirtSourceX, shirtSourceY, 8, 8, shirtDestX, shirtDestY, 8 * SCALE, 8 * SCALE);
  drawRegion(ctx, assets.shirts, shirtSourceX + 128, shirtSourceY, 8, 8, shirtDestX, shirtDestY, 8 * SCALE, 8 * SCALE, {
    tint: shirtColor,
  });

  // accessory
  const accessory = appearance.accessory;
  let pendingAccessory: (() => void) | null = null;

  if (accessory >= 0 && facing !== FACING_UP && assets.accessories) {
    const accessoryWidth = assets.accessories.width;
    const accessorySourceX = (accessory * 16) % accessoryWidth;
    const accessorySourceY = Math.floor((accessory * 16) / accessoryWidth) * 32 + (facing === FACING_DOWN ? 0 : 16);
    const accessoryDestX = originX + (facing === FACING_LEFT ? -offsetX * 4 : offsetX * 4);
    const accessoryDestY = originY + 4 + offsetY * 4 + heightOffset;
    const accessoryTint = isAccessoryFacialHair(accessory) ? appearance.hairColor : undefined;

    const drawAccessory = (): void => {
      drawRegion(
        ctx,
        assets.accessories,
        accessorySourceX,
        accessorySourceY,
        16,
        16,
        accessoryDestX,
        accessoryDestY,
        16 * SCALE,
        16 * SCALE,
        { flip: facing === FACING_LEFT, tint: accessoryTint },
      );
    };

    if (drawAccessoryBelowHair(accessory)) {
      drawAccessory();
    } else {
      pendingAccessory = drawAccessory;
    }
  }

  // hair
  const defaultHairTexture = assets.hair.hairstyles;
  const hairTexture = hairMeta ? (assets.hair[hairMeta.texture] ?? defaultHairTexture) : defaultHairTexture;

  if (hairIndex >= 0 && hairTexture && (hairMeta !== null || defaultHairTexture !== null)) {
    const fallbackWidth = defaultHairTexture?.width ?? hairTexture.width;

    const hairSourceX = hairMeta ? hairMeta.tileX * 16 : (hairIndex * 16) % fallbackWidth;
    const hairSourceY = hairMeta
      ? hairMeta.tileY * 16
      : Math.floor((hairIndex * 16) / fallbackWidth) * 96;

    let facingOffset = 0;
    if (facing === FACING_UP) {
      facingOffset = 64;
    } else if (facing === FACING_RIGHT) {
      facingOffset = 32;
    } else if (facing === FACING_LEFT) {
      facingOffset = hairMeta?.usesUniqueLeftSprite ? 96 : 32;
    }

    const hairForOffset = facing === FACING_UP ? hairIndex : appearance.hair;
    const genderAdjust = isMale
      ? hairForOffset >= 16
        ? -4
        : 0
      : hairForOffset < 16
        ? 4
        : 0;

    const hairDestX = originX + (facing === FACING_LEFT ? -offsetX * 4 : offsetX * 4);
    const hairDestY = originY + offsetY * 4 + 4 + genderAdjust;
    const flipHair = facing === FACING_LEFT && !(hairMeta?.usesUniqueLeftSprite ?? false);

    drawRegion(
      ctx,
      hairTexture,
      hairSourceX,
      hairSourceY + facingOffset,
      FRAME_W,
      FRAME_H,
      hairDestX,
      hairDestY,
      FRAME_W * SCALE,
      FRAME_H * SCALE,
      { flip: flipHair, tint: appearance.hairColor },
    );
  }

  if (pendingAccessory) {
    pendingAccessory();
  }

  // hat
  if (hat && assets.hats) {
    const hatIndex = hat.parentSheetIndex;
    const hatTexture = assets.hats;
    const hatSourceX = (20 * hatIndex) % hatTexture.width;
    const hatSourceY = Math.floor((20 * hatIndex) / hatTexture.width) * 80 + ([60, 20, 0, 40][facing] ?? 0);
    const hatStyleOffset = hat.ignoreHairstyleOffset ? 0 : (HAIRSTYLE_HAT_OFFSET[appearance.hair % 16] ?? 0);
    const hatDestX = originX - 8 + (facing === FACING_LEFT ? -1 : 1) * offsetX * 4;
    const hatDestY = originY - 16 + offsetY * 4 + hatStyleOffset + 4 + heightOffset;

    drawRegion(ctx, hatTexture, hatSourceX, hatSourceY, 20, 20, hatDestX, hatDestY, 20 * SCALE, 20 * SCALE);
  }

  // arms（原版基础贴图把手臂放在同一行右侧 x+96，armOffset = 6，最后叠加）
  drawRegion(ctx, base, frameX + 96, frameY, FRAME_W, FRAME_H, originX, originY, FRAME_W * SCALE, FRAME_H * SCALE, {
    flip: flipBase,
  });
}

export function describeOutfit(assets: FarmerAssets, farmer: FarmerData): { label: string; value: string }[] {
  const appearance = farmer.appearance;
  const hat = appearance.hat;
  const shirt = appearance.shirt;
  const pants = appearance.pants;
  const boots = appearance.boots;

  const shirtInfo = shirt ? assets.shirtData[shirt.itemId] : undefined;
  const shirtName = shirtInfo?.displayNameKey
    ? (assets.shirtNames[shirtInfo.displayNameKey] ?? shirt?.name)
    : shirt?.name;

  const pantsInfo = pants ? assets.pantsData[pants.itemId] : undefined;
  const pantsName = pantsInfo?.displayNameKey
    ? (assets.pantsNames[pantsInfo.displayNameKey] ?? pants?.name)
    : pants?.name;

  return [
    { label: t('帽子', 'Hat'), value: hat ? (assets.hatNames[hat.itemId] ?? hat.name) : t('未佩戴', 'None') },
    { label: t('上衣', 'Shirt'), value: shirt ? (shirtName ?? shirt.name) : t('默认', 'Default') },
    { label: t('裤子', 'Pants'), value: pants ? (pantsName ?? pants.name) : t('默认', 'Default') },
    { label: t('鞋子', 'Boots'), value: boots ? (assets.bootNames[boots.itemId] ?? boots.name) : t('默认', 'Default') },
  ];
}
