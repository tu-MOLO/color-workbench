import type {
  HarmonyType,
  OKLCH,
  RGB,
  Scheme,
  SchemeColor,
  SchemeLightness,
  SchemeRole,
  SchemeTimeMood
} from './types';
import { HARMONY_LABELS } from './types';
import { HARMONY_OFFSETS } from './harmony';
import { clamp, deltaEOK, hexToRgb, oklchToHex, rgbToHex, rgbToOklch } from './color';

export const SCHEME_ROLE_ORDER: SchemeRole[] = [
  '主色',
  '辅助色',
  '过渡色',
  '点缀色',
  '中性色',
  '高光',
  '阴影'
];

export const SCHEME_LIGHTNESS_LABELS: Record<SchemeLightness, string> = {
  light: '亮调',
  mid: '中间调',
  dark: '暗调'
};

export type SchemeStyle = 'soft' | 'balanced' | 'vivid';

export const SCHEME_STYLE_LABELS: Record<SchemeStyle, string> = {
  soft: '柔和',
  balanced: '均衡',
  vivid: '鲜明'
};

export interface SchemeOptions {
  count?: 3 | 4 | 5 | 6;
  relation?: HarmonyType;
  lightness?: SchemeLightness;
  extracted?: string[];
  style?: SchemeStyle;
}

const FALLBACK_HEX = '#FF6B35';

const LIGHTNESS_ORDER: SchemeLightness[] = ['light', 'mid', 'dark'];

const BAND_SHIFT: Record<SchemeLightness, number> = {
  light: 0.12,
  mid: 0,
  dark: -0.17
};

const L_MIN = 0.16;
const L_MAX = 0.96;

const ROLE_L: Record<SchemeRole, number> = {
  主色: 0.6,
  辅助色: 0.68,
  过渡色: 0.52,
  点缀色: 0.64,
  中性色: 0.56,
  高光: 0.86,
  阴影: 0.34
};

/** 角色色相偏移，单位为度，相对基准色相。 */
const ROLE_HUE_OFFSETS: Record<HarmonyType, Record<SchemeRole, number>> = {
  analogous: { 主色: 0, 辅助色: 25, 过渡色: 12, 点缀色: -25, 中性色: 0, 高光: 0, 阴影: 0 },
  complementary: { 主色: 0, 辅助色: 180, 过渡色: 90, 点缀色: 180, 中性色: 0, 高光: 0, 阴影: 0 },
  split: { 主色: 0, 辅助色: 150, 过渡色: 180, 点缀色: 210, 中性色: 0, 高光: 0, 阴影: 0 },
  triadic: { 主色: 0, 辅助色: 120, 过渡色: 60, 点缀色: 240, 中性色: 0, 高光: 0, 阴影: 0 },
  tetradic: { 主色: 0, 辅助色: 90, 过渡色: 45, 点缀色: 180, 中性色: 0, 高光: 0, 阴影: 0 },
  monochrome: { 主色: 0, 辅助色: 0, 过渡色: 0, 点缀色: 0, 中性色: 0, 高光: 0, 阴影: 0 },
  custom: { 主色: 0, 辅助色: 30, 过渡色: 15, 点缀色: -30, 中性色: 0, 高光: 0, 阴影: 0 }
};

const ROLE_CHROMA_SCALE: Record<SchemeRole, number> = {
  主色: 1.15,
  辅助色: 0.85,
  过渡色: 0.55,
  点缀色: 1.3,
  中性色: 0.08,
  高光: 0.35,
  阴影: 0.5
};

const ROLE_CHROMA_FLOOR: Record<SchemeRole, number> = {
  主色: 0.11,
  辅助色: 0.07,
  过渡色: 0.05,
  点缀色: 0.14,
  中性色: 0,
  高光: 0,
  阴影: 0
};

const STYLE_FACTORS: Record<SchemeStyle, number> = {
  soft: 0.85,
  balanced: 1,
  vivid: 1.18
};

/** 参考图校正只作用于四个主用途角色，避免脏色污染中性色与明暗层次。 */
const EXTRACTED_ROLES: SchemeRole[] = ['主色', '辅助色', '过渡色', '点缀色'];

const CHROMA_CEILING = 0.26;
const NEUTRAL_CHROMA_RANGE: [number, number] = [0.03, 0.055];
/** 8 位 HEX 往返会损失约 0.002 彩度，保底值留出余量才能让最终色仍满足区间。 */
const CHROMA_QUANTIZE_MARGIN = 0.004;
const EXTRACTED_MAX_DISTANCE = 5;
const DISTINCTION_MIN_DELTA = 22;
const DISTINCTION_SHIFT = 0.1;
const DISTINCTION_MAX_ATTEMPTS = 3;
const MAIN_ROLE_MIN_DELTA = 18;
const TRANSITION_SHIFT = 0.06;
const TRANSITION_MAX_ATTEMPTS = 2;
const SHUFFLE_HUE_SHIFT = 15;
const SHUFFLE_L_STEP = 0.03;

let seq = 0;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq}`;
}

function normalizeBase(baseHex: string): string {
  const rgb = typeof baseHex === 'string' ? hexToRgb(baseHex) : null;
  return rgb ? rgbToHex(rgb) : FALLBACK_HEX;
}

function normalizeRelation(relation?: HarmonyType): HarmonyType {
  if (!relation) return 'analogous';
  if (relation === 'custom') return 'custom';
  return HARMONY_OFFSETS[relation] ? relation : 'analogous';
}

function normalizeCount(count?: number): number {
  const value = Math.round(Number(count));
  if (!Number.isFinite(value)) return 5;
  return clamp(value, 3, 6);
}

function normalizeStyle(style?: SchemeStyle): SchemeStyle {
  return style === 'soft' || style === 'vivid' ? style : 'balanced';
}


function slotRoles(count: number): SchemeRole[] {
  const roles: SchemeRole[] = [];
  for (let i = 0; i < count; i += 1) {
    roles.push(SCHEME_ROLE_ORDER[i % SCHEME_ROLE_ORDER.length]);
  }
  return roles;
}

function roleChroma(role: SchemeRole, baseC: number, style: SchemeStyle): number {
  if (role === '中性色') {
    return clamp(
      baseC * ROLE_CHROMA_SCALE['中性色'] * STYLE_FACTORS[style],
      NEUTRAL_CHROMA_RANGE[0] + CHROMA_QUANTIZE_MARGIN,
      NEUTRAL_CHROMA_RANGE[1] - CHROMA_QUANTIZE_MARGIN
    );
  }
  const effectiveBaseC = clamp(baseC, 0.09, 0.22);
  const target = effectiveBaseC * STYLE_FACTORS[style] * ROLE_CHROMA_SCALE[role];
  const floor = ROLE_CHROMA_FLOOR[role];
  return clamp(Math.max(target, floor > 0 ? floor + CHROMA_QUANTIZE_MARGIN : 0), 0, CHROMA_CEILING);
}

function normalizeExtracted(extracted: string[]): string[] {
  return extracted
    .map((hex) => {
      const rgb = typeof hex === 'string' ? hexToRgb(hex) : null;
      return rgb ? rgbToHex(rgb) : '';
    })
    .filter(Boolean);
}

function nearestExtracted(hex: string, extracted: string[]): string | null {
  if (!extracted.length) return null;
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  let best: { hex: string; distance: number } | null = null;
  for (const raw of extracted) {
    const candidate = hexToRgb(raw);
    if (!candidate) continue;
    const distance = deltaEOK(rgb, candidate);
    if (distance <= EXTRACTED_MAX_DISTANCE && (!best || distance < best.distance)) {
      best = { hex: rgbToHex(candidate), distance };
    }
  }
  return best ? best.hex : null;
}

function maxPairDelta(hexes: string[]): number {
  const rgbs = hexes.map((hex) => hexToRgb(hex)).filter((rgb): rgb is RGB => !!rgb);
  let max = 0;
  for (let i = 0; i < rgbs.length; i += 1) {
    for (let j = i + 1; j < rgbs.length; j += 1) {
      const distance = deltaEOK(rgbs[i], rgbs[j]);
      if (distance > max) max = distance;
    }
  }
  return max;
}

function minPairDelta(hexes: string[]): number {
  const rgbs = hexes.map((hex) => hexToRgb(hex)).filter((rgb): rgb is RGB => !!rgb);
  let min = Infinity;
  for (let i = 0; i < rgbs.length; i += 1) {
    for (let j = i + 1; j < rgbs.length; j += 1) {
      const distance = deltaEOK(rgbs[i], rgbs[j]);
      if (distance < min) min = distance;
    }
  }
  return Number.isFinite(min) ? min : 0;
}

function lchOfDraft(draft: { hex: string }): OKLCH {
  return rgbToOklch(hexToRgb(draft.hex) ?? hexToRgb(FALLBACK_HEX)!);
}

/**
 * 低彩度基准色容易生成明度接近的一批色。
 * 先把点缀色明度推离其余色（整体最大 ΔE 达 22），再在主用途四色过近时把过渡色推离主色。
 */
function applyDistinction(drafts: Array<{ hex: string; role: SchemeRole }>): void {
  const accent = drafts.find((draft) => draft.role === '点缀色');
  if (accent && drafts.length >= 2) {
    const others = drafts.filter((draft) => draft !== accent);
    const othersMeanL =
      others.reduce((sum, draft) => sum + lchOfDraft(draft).l, 0) / others.length;

    for (let attempt = 0; attempt < DISTINCTION_MAX_ATTEMPTS; attempt += 1) {
      if (maxPairDelta(drafts.map((draft) => draft.hex)) >= DISTINCTION_MIN_DELTA) break;
      const accentLch = lchOfDraft(accent);
      const direction = accentLch.l >= othersMeanL ? 1 : -1;
      accent.hex = oklchToHex({
        l: clamp(accentLch.l + direction * DISTINCTION_SHIFT, 0.05, 0.95),
        c: accentLch.c,
        h: accentLch.h
      });
    }
  }

  const primary = drafts.find((draft) => draft.role === '主色');
  const transition = drafts.find((draft) => draft.role === '过渡色');
  if (!primary || !transition) return;

  for (let attempt = 0; attempt < TRANSITION_MAX_ATTEMPTS; attempt += 1) {
    const mainHexes = drafts
      .filter((draft) => EXTRACTED_ROLES.includes(draft.role))
      .map((draft) => draft.hex);
    if (mainHexes.length < 2 || minPairDelta(mainHexes) >= MAIN_ROLE_MIN_DELTA) return;
    const transitionLch = lchOfDraft(transition);
    const direction = transitionLch.l >= lchOfDraft(primary).l ? 1 : -1;
    transition.hex = oklchToHex({
      l: clamp(transitionLch.l + direction * TRANSITION_SHIFT, 0.05, 0.95),
      c: transitionLch.c,
      h: transitionLch.h
    });
  }
}

function buildSlots(
  baseHex: string,
  relation: HarmonyType,
  lightness: SchemeLightness,
  count: number,
  extracted: string[] = [],
  style: SchemeStyle = 'balanced'
): Array<{ hex: string; role: SchemeRole }> {
  const baseRgb = hexToRgb(baseHex) ?? hexToRgb(FALLBACK_HEX)!;
  const baseLch = rgbToOklch(baseRgb);
  const offsets = ROLE_HUE_OFFSETS[relation] ?? ROLE_HUE_OFFSETS.analogous;
  const bandShift = BAND_SHIFT[lightness];

  const drafts = slotRoles(count).map((role) => {
    const hue = (baseLch.h + offsets[role] + 360) % 360;
    const lch: OKLCH = {
      l: clamp(ROLE_L[role] + bandShift, L_MIN, L_MAX),
      c: roleChroma(role, baseLch.c, style),
      h: hue
    };
    const generated = oklchToHex(lch);
    const corrected = extracted.length && EXTRACTED_ROLES.includes(role) ? nearestExtracted(generated, extracted) : null;
    return { hex: corrected ?? generated, role };
  });

  applyDistinction(drafts);
  return drafts;
}

function makeScheme(
  baseHex: string,
  relation: HarmonyType,
  lightness: SchemeLightness,
  count: number,
  extracted: string[] = [],
  style: SchemeStyle = 'balanced'
): Scheme {
  const slots = buildSlots(baseHex, relation, lightness, count, extracted, style);
  const now = Date.now();
  const colors: SchemeColor[] = slots.map((slot, index) => ({
    id: nextId('scheme-color'),
    hex: slot.hex,
    role: slot.role,
    name: `${slot.role} ${index + 1}`,
    locked: false
  }));
  return {
    id: nextId('scheme'),
    name: `${HARMONY_LABELS[relation]} · ${SCHEME_LIGHTNESS_LABELS[lightness]}`,
    baseHex,
    relation,
    colors,
    createdAt: now,
    updatedAt: now
  };
}

export function generateSchemes(baseHex: string, options: SchemeOptions = {}): Scheme[] {
  const base = normalizeBase(baseHex);
  const count = normalizeCount(options.count);
  const relation = normalizeRelation(options.relation);
  const extracted = normalizeExtracted(options.extracted ?? []);
  const style = normalizeStyle(options.style);
  const first = options.lightness ?? 'mid';
  const order = [first, ...LIGHTNESS_ORDER.filter((item) => item !== first)];
  return order.map((lightness) => makeScheme(base, relation, lightness, count, extracted, style));
}

/** 未锁定槽位在极端低彩度下可能与原值撞色，此时强制位移明度直到 hex 改变。 */
function differingHex(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const lch = rgbToOklch(rgb);
  for (const step of [0.08, -0.08, 0.16, -0.16]) {
    const candidate = oklchToHex({ l: clamp(lch.l + step, 0.03, 0.98), c: lch.c, h: lch.h });
    if (candidate !== hex) return candidate;
  }
  return oklchToHex({ l: lch.l, c: clamp(lch.c + 0.06, 0, 0.25), h: (lch.h + 45) % 360 });
}

/**
 * 换一批 = 未锁定色的整体旋转：色相 +15°、明度按索引奇偶 ±0.03。
 * 档位由当前色的明度自身承载，`lightness` 参数保留以兼容既有调用方。
 */
export function shuffleScheme(scheme: Scheme, _lightness?: SchemeLightness): Scheme {
  const unlockedIndexes = scheme.colors
    .map((color, index) => (color.locked ? -1 : index))
    .filter((index) => index >= 0);
  if (!unlockedIndexes.length) return scheme;

  const colors = scheme.colors.map((color, index) => {
    if (color.locked) return color;
    const rgb = hexToRgb(color.hex);
    if (!rgb) return color;
    const lch = rgbToOklch(rgb);
    return {
      ...color,
      hex: oklchToHex({
        l: clamp(lch.l + (index % 2 === 0 ? SHUFFLE_L_STEP : -SHUFFLE_L_STEP), L_MIN, L_MAX),
        c: lch.c,
        h: (lch.h + SHUFFLE_HUE_SHIFT) % 360
      })
    };
  });

  if (!colors.some((color, index) => !color.locked && color.hex !== scheme.colors[index].hex)) {
    const index = unlockedIndexes[0];
    colors[index] = { ...colors[index], hex: differingHex(scheme.colors[index].hex) };
  }

  return { ...scheme, colors, updatedAt: Date.now() };
}

export function makeSchemeVariants(scheme: Scheme): Scheme[] {
  const base = normalizeBase(scheme.baseHex);
  const count = scheme.colors.length;
  return LIGHTNESS_ORDER.map((lightness) => {
    const slots = buildSlots(base, scheme.relation, lightness, count);
    const now = Date.now();
    const colors: SchemeColor[] = scheme.colors.map((color, index) =>
      color.locked ? color : { ...color, hex: slots[index].hex }
    );
    return {
      ...scheme,
      id: nextId('scheme'),
      name: `${HARMONY_LABELS[scheme.relation]} · ${SCHEME_LIGHTNESS_LABELS[lightness]}`,
      colors,
      createdAt: now,
      updatedAt: now
    };
  });
}

export function schemePickList(scheme: Scheme): Array<{ hex: string; role: SchemeRole }> {
  return scheme.colors.map((color) => ({ hex: color.hex, role: color.role }));
}
export const SCHEME_TIME_LABELS: Record<SchemeTimeMood, string> = {
  morning: '晨',
  day: '昼',
  dusk: '暮',
  night: '夜'
};

const SCHEME_TIME_ORDER: SchemeTimeMood[] = ['morning', 'day', 'dusk', 'night'];

const TIME_SHIFT: Record<
  Exclude<SchemeTimeMood, 'day'>,
  { target: number; degrees: number; lightness: number; chroma: number }
> = {
  morning: { target: 200, degrees: 6, lightness: 0.04, chroma: 0.95 },
  dusk: { target: 40, degrees: 6, lightness: -0.04, chroma: 1.05 },
  night: { target: 230, degrees: 8, lightness: -0.12, chroma: 0.85 }
};

/** 沿最短角差方向朝目标色相移动固定度数。 */
function shiftHue(hue: number, target: number, degrees: number): number {
  const diff = ((target - hue + 540) % 360) - 180;
  const direction = diff < 0 ? -1 : 1;
  return ((hue + direction * degrees) % 360 + 360) % 360;
}

function shiftForTime(hex: string, mood: SchemeTimeMood): string {
  if (mood === 'day') return hex;
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const lch = rgbToOklch(rgb);
  const shift = TIME_SHIFT[mood];
  return oklchToHex({
    l: clamp(lch.l + shift.lightness, 0.05, 0.97),
    c: clamp(lch.c * shift.chroma, 0, 0.3),
    h: shiftHue(lch.h, shift.target, shift.degrees)
  });
}

export function makeTimeVariants(scheme: Scheme): Scheme[] {
  const baseHex = normalizeBase(scheme.baseHex);
  const now = Date.now();
  return SCHEME_TIME_ORDER.map((mood) => ({
    ...scheme,
    id: nextId('scheme'),
    name: `${HARMONY_LABELS[scheme.relation]} · ${SCHEME_TIME_LABELS[mood]}`,
    baseHex,
    colors: scheme.colors.map((color) =>
      color.locked ? color : { ...color, hex: shiftForTime(color.hex, mood) }
    ),
    createdAt: now,
    updatedAt: now
  }));
}