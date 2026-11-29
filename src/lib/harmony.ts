import type { ColorRoleMap, HarmonyType, Palette, PaletteRole, OKLCH } from './types';
import { hexToRgb, rgbToOklch, oklchToHex, clamp, rgbToHex } from './color';
import { contrastHex } from './contrast';

export const HARMONY_ORDER: HarmonyType[] = [
  'monochrome',
  'analogous',
  'complementary',
  'split',
  'triadic',
  'tetradic'
];

export const HARMONY_OFFSETS: Record<Exclude<HarmonyType, 'custom'>, number[]> = {
  monochrome: [0],
  analogous: [-30, 0, 30],
  complementary: [0, 180],
  split: [0, 150, 210],
  triadic: [0, 120, 240],
  tetradic: [0, 60, 180, 240]
};

export function harmonyHues(baseHex: string, type: HarmonyType, customAngle = 30): number[] {
  const rgb = hexToRgb(baseHex) ?? { r: 0, g: 0, b: 0 };
  const base = rgbToOklch(rgb).h;
  const offsets = type === 'custom' ? [0, customAngle, -customAngle] : HARMONY_OFFSETS[type];
  return offsets.map((offset) => ((base + offset) % 360 + 360) % 360);
}

const setL = (base: OKLCH, l: number, c: number, h: number): string =>
  oklchToHex({ l: clamp(l, 0.02, 0.995), c: clamp(c, 0, 0.4), h: ((h % 360) + 360) % 360 });

function tuneTextForContrast(initial: OKLCH, bgHex: string): OKLCH {
  const bgLch = rgbToOklch(hexToRgb(bgHex) ?? { r: 255, g: 255, b: 255 });
  const needsDarkText = bgLch.l > 0.5;
  let current = { ...initial, l: needsDarkText ? Math.min(initial.l, 0.28) : 0.86 };
  for (let i = 0; i < 70; i++) {
    if (contrastHex(oklchToHex(current), bgHex) >= 7) break;
    current = {
      ...current,
      l: clamp(current.l + (needsDarkText ? -0.01 : 0.01), 0.04, 0.98)
    };
  }
  return current;
}

export interface GenerateOptions {
  lockedRoles?: PaletteRole[];
  previous?: ColorRoleMap;
}

export interface GeneratedPalette {
  roles: ColorRoleMap;
  needsReview: boolean;
  notes: string[];
}

export function buildRoles(
  baseHex: string,
  type: HarmonyType,
  options: GenerateOptions = {},
  customAngle = 30
): GeneratedPalette {
  const normalized = (hexToRgb(baseHex) ? rgbToHex(hexToRgb(baseHex)!) : '#FF6B35');
  const base = rgbToOklch(hexToRgb(normalized)!);
  const hues = harmonyHues(normalized, type, customAngle);
  const accentHue = hues.length > 1 ? hues[1] : base.h;
  const locked = new Set(options.lockedRoles ?? []);
  const previous = options.previous;
  const notes: string[] = [];
  let needsReview = false;

  const bgInitial: OKLCH = { l: 0.975, c: Math.min(base.c * 0.12, 0.02), h: base.h };
  const background = locked.has('background') && previous ? previous.background : oklchToHex(bgInitial);
  if (contrastHex(normalized, background) < 3) {
    needsReview = true;
    notes.push('主色与背景对比不足 3:1，建议为按钮增加边框或改用深色底');
  }
  const bgLch = rgbToOklch(hexToRgb(background) ?? { r: 255, g: 255, b: 255 });

  const surfaceInitial: OKLCH = {
    l: clamp(bgLch.l > 0.5 ? bgLch.l - 0.045 : bgLch.l + 0.045, 0.05, 0.97),
    c: Math.min(base.c * 0.18, 0.03),
    h: base.h
  };
  const surface = locked.has('surface') && previous ? previous.surface : oklchToHex(surfaceInitial);

  const textInitial: OKLCH = { l: 0.22, c: Math.min(base.c * 0.35, 0.05), h: base.h };
  const textTuned = tuneTextForContrast(textInitial, background);
  if (contrastHex(oklchToHex(textTuned), background) < 4.5) needsReview = true;
  const text = locked.has('text') && previous ? previous.text : oklchToHex(textTuned);

  const primary = locked.has('primary') && previous ? previous.primary : normalized;

  let accentHex = setL(base, 0.62, Math.min(base.c * 1.05, 0.18), accentHue);
  if (contrastHex(accentHex, background) < 3) {
    for (let i = 0; i < 50; i++) {
      const l = rgbToOklch(hexToRgb(accentHex)!).l;
      const dir = l > 0.55 ? -1 : 1;
      accentHex = setL(base, clamp(l + dir * 0.01, 0.05, 0.95), Math.min(base.c * 1.05, 0.18), accentHue);
      if (contrastHex(accentHex, background) >= 3) break;
    }
  }
  if (contrastHex(accentHex, background) < 3) needsReview = true;
  const accent = locked.has('accent') && previous ? previous.accent : accentHex;

  return {
    roles: { background, surface, text, primary, accent },
    needsReview,
    notes
  };
}

let seq = 0;
export function makePalette(
  baseHex: string,
  type: HarmonyType,
  customAngle = 30,
  options: GenerateOptions = {}
): Palette {
  const generated = buildRoles(baseHex, type, options, customAngle);
  seq += 1;
  return {
    id: `palette-${Date.now()}-${seq}`,
    name: `方案 ${seq}`,
    roles: generated.roles,
    harmony: type,
    sourceColor: baseHex,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    meta: { manuallyEdited: false, lockedRoles: options.lockedRoles ?? [] }
  };
}

export function generatePaletteOptions(
  baseHex: string,
  count = 4,
  options: GenerateOptions = {}
): Palette[] {
  const types = HARMONY_ORDER.slice(0, clamp(count, 2, 6));
  return types.map((type, index) => {
    const palette = makePalette(baseHex, type, 30, options);
    return { ...palette, name: `${['单色', '类似', '互补', '分裂', '三角', '矩形'][index]}方案` };
  });
}

export function roleContrastSummary(roles: ColorRoleMap): {
  textOnBg: number;
  primaryOnBg: number;
  accentOnBg: number;
  textOnSurface: number;
  worst: number;
} {
  const textOnBg = contrastHex(roles.text, roles.background);
  const primaryOnBg = contrastHex(roles.primary, roles.background);
  const accentOnBg = contrastHex(roles.accent, roles.background);
  const textOnSurface = contrastHex(roles.text, roles.surface);
  return {
    textOnBg: Math.round(textOnBg * 100) / 100,
    primaryOnBg: Math.round(primaryOnBg * 100) / 100,
    accentOnBg: Math.round(accentOnBg * 100) / 100,
    textOnSurface: Math.round(textOnSurface * 100) / 100,
    worst: Math.round(Math.min(textOnBg, primaryOnBg, accentOnBg, textOnSurface) * 100) / 100
  };
}