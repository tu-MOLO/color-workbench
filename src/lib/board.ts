import type {
  BoardColor,
  BoardColorSource,
  BoardVersion,
  ColorGroup,
  HarmonyType,
  PaintingBoard
} from './types';
import {
  clamp,
  hexToRgb,
  oklabToRgb,
  oklchToHex,
  rgbToHex,
  rgbToOklab,
  rgbToOklch,
  round
} from './color';
import { HARMONY_OFFSETS } from './harmony';

export const BOARD_DEFAULT_LIMIT = 24;
export const BOARD_SOFT_LIMIT = 36;

export const DEFAULT_BOARD_TAGS = [
  '环境',
  '中间调',
  '线稿',
  '焦点',
  '高光',
  '阴影',
  '点缀',
  '材质'
];

let seq = 0;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq}`;
}

export interface BoardColorInput {
  hex: string;
  name?: string;
  tags?: string[];
  note?: string;
  locked?: boolean;
  source?: BoardColorSource;
}

const normalizeHex = (hex: string): string => {
  const rgb = hexToRgb(hex);
  return rgb ? rgbToHex(rgb) : '#808080';
};

export function createBoardColor(input: BoardColorInput): BoardColor {
  const hex = normalizeHex(input.hex);
  return {
    id: uid('color'),
    hex,
    name: input.name?.trim() || hex,
    tags: Array.from(new Set(input.tags ?? [])).slice(0, 8),
    note: input.note,
    locked: input.locked ?? false,
    source: input.source,
    createdAt: Date.now()
  };
}

export function createBoard(name = '未命名色板', inputs: BoardColorInput[] = []): PaintingBoard {
  const now = Date.now();
  return {
    id: uid('board'),
    name: name.trim() || '未命名色板',
    colors: inputs.map(createBoardColor),
    groups: [],
    createdAt: now,
    updatedAt: now
  };
}

export function duplicateBoard(board: PaintingBoard, name?: string): PaintingBoard {
  const now = Date.now();
  return {
    ...board,
    id: uid('board'),
    name: (name ?? `${board.name} 副本`).trim() || '未命名色板',
    colors: board.colors.map((color) => ({ ...color, id: uid('color') })),
    groups: board.groups.map((group) => ({ ...group, id: uid('group'), colorIds: [] })),
    versions: [],
    createdAt: now,
    updatedAt: now
  };
}

export const BOARD_VERSION_LIMIT = 20;

export function createBoardVersion(board: PaintingBoard, name?: string): BoardVersion {
  return {
    id: uid('version'),
    name: name?.trim() || `${board.name} · ${new Date().toLocaleString('zh-CN')}`,
    colors: board.colors.map((color) => ({ ...color })),
    groups: board.groups.map((group) => ({ ...group, colorIds: [...group.colorIds] })),
    createdAt: Date.now()
  };
}

export function pushBoardVersion(board: PaintingBoard, name?: string): PaintingBoard {
  const version = createBoardVersion(board, name);
  return {
    ...board,
    versions: [version, ...(board.versions ?? [])].slice(0, BOARD_VERSION_LIMIT),
    updatedAt: Date.now()
  };
}

export function restoreBoardVersion(board: PaintingBoard, versionId: string): PaintingBoard {
  const version = (board.versions ?? []).find((item) => item.id === versionId);
  if (!version) return board;
  return {
    ...board,
    colors: version.colors.map((color) => ({ ...color })),
    groups: version.groups.map((group) => ({
      ...group,
      colorIds: group.colorIds.filter((id) => version.colors.some((color) => color.id === id))
    })),
    updatedAt: Date.now()
  };
}

export function removeBoardVersion(board: PaintingBoard, versionId: string): PaintingBoard {
  return {
    ...board,
    versions: (board.versions ?? []).filter((version) => version.id !== versionId),
    updatedAt: Date.now()
  };
}

export function renameBoard(board: PaintingBoard, name: string): PaintingBoard {
  return {
    ...board,
    name: name.trim() || '未命名色板',
    updatedAt: Date.now()
  };
}

export function addColors(
  board: PaintingBoard,
  inputs: BoardColorInput[],
  groupId?: string
): { board: PaintingBoard; ids: string[] } {
  const colors = inputs.map(createBoardColor);
  const ids = colors.map((color) => color.id);
  const groups = groupId
    ? board.groups.map((group) =>
        group.id === groupId
          ? { ...group, colorIds: Array.from(new Set([...group.colorIds, ...ids])) }
          : group
      )
    : board.groups;
  return {
    board: {
      ...board,
      colors: [...board.colors, ...colors],
      groups,
      updatedAt: Date.now()
    },
    ids
  };
}

export function updateBoardColor(
  board: PaintingBoard,
  id: string,
  patch: Partial<Omit<BoardColor, 'id' | 'createdAt'>>
): PaintingBoard {
  return {
    ...board,
    colors: board.colors.map((color) =>
      color.id === id
        ? {
            ...color,
            ...patch,
            hex: patch.hex ? normalizeHex(patch.hex) : color.hex,
            tags: patch.tags ? Array.from(new Set(patch.tags)).slice(0, 8) : color.tags
          }
        : color
    ),
    updatedAt: Date.now()
  };
}

export function removeColors(board: PaintingBoard, ids: string[]): PaintingBoard {
  const removed = new Set(ids);
  return {
    ...board,
    colors: board.colors.filter((color) => !removed.has(color.id)),
    groups: board.groups.map((group) => ({
      ...group,
      colorIds: group.colorIds.filter((id) => !removed.has(id))
    })),
    updatedAt: Date.now()
  };
}

export function reorderColors(board: PaintingBoard, fromId: string, toId: string): PaintingBoard {
  const from = board.colors.findIndex((color) => color.id === fromId);
  const to = board.colors.findIndex((color) => color.id === toId);
  if (from < 0 || to < 0 || from === to) return board;
  const colors = board.colors.slice();
  const [moved] = colors.splice(from, 1);
  colors.splice(to, 0, moved);
  return { ...board, colors, updatedAt: Date.now() };
}

export function moveColorToIndex(board: PaintingBoard, id: string, index: number): PaintingBoard {
  const from = board.colors.findIndex((color) => color.id === id);
  if (from < 0) return board;
  const colors = board.colors.slice();
  const [moved] = colors.splice(from, 1);
  colors.splice(clamp(index, 0, colors.length), 0, moved);
  return { ...board, colors, updatedAt: Date.now() };
}

export function setColorLocked(board: PaintingBoard, ids: string[], locked: boolean): PaintingBoard {
  const target = new Set(ids);
  return {
    ...board,
    colors: board.colors.map((color) =>
      target.has(color.id) ? { ...color, locked } : color
    ),
    updatedAt: Date.now()
  };
}

export function toggleColorLock(board: PaintingBoard, id: string): PaintingBoard {
  return {
    ...board,
    colors: board.colors.map((color) =>
      color.id === id ? { ...color, locked: !color.locked } : color
    ),
    updatedAt: Date.now()
  };
}

export function addGroup(
  board: PaintingBoard,
  name: string,
  colorIds: string[] = []
): { board: PaintingBoard; group: ColorGroup } {
  const group: ColorGroup = {
    id: uid('group'),
    name: name.trim() || '未命名色组',
    colorIds: Array.from(new Set(colorIds))
  };
  return {
    board: { ...board, groups: [...board.groups, group], updatedAt: Date.now() },
    group
  };
}

export function renameGroup(board: PaintingBoard, id: string, name: string): PaintingBoard {
  return {
    ...board,
    groups: board.groups.map((group) =>
      group.id === id ? { ...group, name: name.trim() || group.name } : group
    ),
    updatedAt: Date.now()
  };
}

export function removeGroup(board: PaintingBoard, id: string): PaintingBoard {
  return {
    ...board,
    groups: board.groups.filter((group) => group.id !== id),
    updatedAt: Date.now()
  };
}

export function toggleGroupMember(board: PaintingBoard, groupId: string, colorId: string): PaintingBoard {
  return {
    ...board,
    groups: board.groups.map((group) => {
      if (group.id !== groupId) return group;
      const exists = group.colorIds.includes(colorId);
      return {
        ...group,
        colorIds: exists
          ? group.colorIds.filter((id) => id !== colorId)
          : [...group.colorIds, colorId]
      };
    }),
    updatedAt: Date.now()
  };
}

export function groupMembershipOf(board: PaintingBoard, colorId: string): ColorGroup[] {
  return board.groups.filter((group) => group.colorIds.includes(colorId));
}

export type MixMode = 'oklab' | 'srgb' | 'pigment';

export interface MixModeMeta {
  id: MixMode;
  label: string;
  principle: string;
  fit: string;
  limit: string;
}

export const MIX_MODES: MixModeMeta[] = [
  {
    id: 'oklab',
    label: 'OKLab 线性混合',
    principle: '在感知均匀的 OKLab 空间按权重插值',
    fit: '数字绘画、光影过渡、屏幕色',
    limit: '不是真实颜料，混合结果不会出现颜料减色变暗'
  },
  {
    id: 'srgb',
    label: 'sRGB 线性混合',
    principle: '直接在 RGB 通道按权重插值',
    fit: '快速数码色、渐变色标',
    limit: '中间色容易发灰，不符合真实颜料直觉'
  },
  {
    id: 'pigment',
    label: '颜料近似（Kubelka-Munk 简化）',
    principle: '按单常数 K/S 估算减色混合',
    fit: '水彩、油画铺色参考',
    limit: '仅近似；真实还原需要颜料参数与 ICC 特性文件'
  }
];

const normalizeWeights = (count: number, weights: number[]): number[] => {
  const list = Array.from({ length: count }, (_, index) => Math.max(0, weights[index] ?? 1));
  const total = list.reduce((sum, value) => sum + value, 0);
  if (!total) return list.map(() => 1 / count);
  return list.map((value) => value / total);
};

function mixPigmentChannel(values: number[], weights: number[]): number {
  let ks = 0;
  for (let i = 0; i < values.length; i++) {
    const reflectance = clamp(values[i] / 255, 0.004, 0.996);
    const ratio = (1 - reflectance) * (1 - reflectance) / (2 * reflectance);
    ks += ratio * weights[i];
  }
  const reflectance = 1 + ks - Math.sqrt(ks * ks + 2 * ks);
  return clamp(round(reflectance * 255), 0, 255);
}

export function mixColors(colors: string[], weights: number[], mode: MixMode = 'oklab'): string {
  const rgbs = colors
    .map((color) => hexToRgb(color))
    .filter((rgb): rgb is NonNullable<typeof rgb> => !!rgb);
  if (!rgbs.length) return '#808080';
  const normalized = normalizeWeights(rgbs.length, weights);

  if (mode === 'oklab') {
    let l = 0, a = 0, b = 0;
    rgbs.forEach((rgb, index) => {
      const lab = rgbToOklab(rgb);
      l += lab.l * normalized[index];
      a += lab.a * normalized[index];
      b += lab.b * normalized[index];
    });
    return rgbToHex(oklabToRgb({ l, a, b }));
  }

  if (mode === 'pigment') {
    return rgbToHex({
      r: mixPigmentChannel(rgbs.map((rgb) => rgb.r), normalized),
      g: mixPigmentChannel(rgbs.map((rgb) => rgb.g), normalized),
      b: mixPigmentChannel(rgbs.map((rgb) => rgb.b), normalized)
    });
  }

  return rgbToHex({
    r: round(rgbs.reduce((sum, rgb, index) => sum + rgb.r * normalized[index], 0)),
    g: round(rgbs.reduce((sum, rgb, index) => sum + rgb.g * normalized[index], 0)),
    b: round(rgbs.reduce((sum, rgb, index) => sum + rgb.b * normalized[index], 0))
  });
}

export type LadderType = 'lightness' | 'saturation' | 'hue';

export interface LadderOptions {
  steps?: number;
  span?: number;
  lockEnds?: boolean;
}

export interface LadderStop {
  hex: string;
  locked: boolean;
  label: string;
}

export function buildShadeLadder(
  hex: string,
  type: LadderType,
  options: LadderOptions = {}
): LadderStop[] {
  const rgb = hexToRgb(hex);
  if (!rgb) return [];
  const lch = rgbToOklch(rgb);
  const steps = clamp(round(options.steps ?? 5), 3, 9);
  const span = options.span ?? (type === 'hue' ? 60 : type === 'saturation' ? 0.08 : 0.35);
  const values: string[] = [];

  for (let index = 0; index < steps; index++) {
    const t = steps === 1 ? 0 : index / (steps - 1);
    if (type === 'lightness') {
      const from = clamp(lch.l - span, 0.06, 0.98);
      const to = clamp(lch.l + span, 0.06, 0.98);
      values.push(oklchToHex({ l: from + (to - from) * t, c: lch.c, h: lch.h }));
    } else if (type === 'saturation') {
      const from = clamp(lch.c * 0.12, 0.006, 0.37);
      const to = clamp(lch.c * 1.55 + 0.03, 0.01, 0.37);
      values.push(oklchToHex({ l: lch.l, c: from + (to - from) * t, h: lch.h }));
    } else {
      const hue = lch.h + (t - 0.5) * span * 2;
      values.push(oklchToHex({ l: lch.l, c: lch.c, h: (hue + 360) % 360 }));
    }
  }

  return values.map((value, index) => ({
    hex: value,
    locked: options.lockEnds ? index === 0 || index === steps - 1 : false,
    label: `${index + 1}/${steps}`
  }));
}

export interface HarmonyPoint {
  hue: number;
  chroma: number;
  lightness: number;
  hex: string;
  label: string;
}

export function harmonyReferencePoints(baseHex: string, type: HarmonyType): HarmonyPoint[] {
  const rgb = hexToRgb(baseHex) ?? { r: 255, g: 107, b: 53 };
  const base = rgbToOklch(rgb);
  const offsets =
    type === 'custom'
      ? [-30, 0, 30]
      : HARMONY_OFFSETS[type as Exclude<HarmonyType, 'custom'>] ?? [0];
  return offsets.map((offset) => {
    const hue = ((base.h + offset) % 360 + 360) % 360;
    return {
      hue,
      chroma: base.c,
      lightness: base.l,
      hex: oklchToHex({ l: base.l, c: base.c, h: hue }),
      label: offset === 0 ? '基准' : `${offset > 0 ? '+' : ''}${offset}°`
    };
  });
}

export interface BoardAggregate {
  count: number;
  hueSpan: number;
  avgHue: number;
  avgLightness: number;
  avgChroma: number;
  warmRatio: number;
  coolRatio: number;
  neutralRatio: number;
  hueBands: Array<{ label: string; count: number; ratio: number }>;
  dominantBand: string;
  lightnessBuckets: Array<{ label: string; count: number; ratio: number }>;
  moodText: string;
}

const HUE_BANDS = [
  '红', '橙', '黄', '黄绿', '绿', '青绿',
  '青', '蓝', '蓝紫', '紫', '洋红', '玫红'
];

const LIGHTNESS_BUCKETS = [
  { label: '深邃', min: 0, max: 0.25 },
  { label: '厚重', min: 0.25, max: 0.4 },
  { label: '沉静', min: 0.4, max: 0.55 },
  { label: '柔和', min: 0.55, max: 0.7 },
  { label: '明亮', min: 0.7, max: 1.01 }
];

export function aggregateBoard(board: PaintingBoard): BoardAggregate {
  const colors = board.colors
    .map((color) => hexToRgb(color.hex))
    .filter((rgb): rgb is NonNullable<typeof rgb> => !!rgb);
  if (!colors.length) {
    return {
      count: 0,
      hueSpan: 0,
      avgHue: 0,
      avgLightness: 0,
      avgChroma: 0,
      warmRatio: 0,
      coolRatio: 0,
      neutralRatio: 0,
      hueBands: HUE_BANDS.map((label) => ({ label, count: 0, ratio: 0 })),
      dominantBand: '中性',
      lightnessBuckets: LIGHTNESS_BUCKETS.map((bucket) => ({ label: bucket.label, count: 0, ratio: 0 })),
      moodText: '色板还没有颜色，先取色或混色。'
    };
  }

  const lchs = colors.map((rgb) => rgbToOklch(rgb));
  let warm = 0, cool = 0, neutral = 0;
  let sinSum = 0, cosSum = 0;
  let lSum = 0, cSum = 0;
  const hueBands = HUE_BANDS.map((label) => ({ label, count: 0, ratio: 0 }));
  const lightnessBuckets = LIGHTNESS_BUCKETS.map((bucket) => ({ label: bucket.label, count: 0, ratio: 0 }));

  for (const lch of lchs) {
    lSum += lch.l;
    cSum += lch.c;
    if (lch.c < 0.03) neutral += 1;
    else if (lch.h >= 330 || lch.h < 75) warm += 1;
    else if (lch.h >= 160 && lch.h < 330) cool += 1;
    else neutral += 1;

    if (lch.c >= 0.02) {
      sinSum += Math.sin((lch.h * Math.PI) / 180);
      cosSum += Math.cos((lch.h * Math.PI) / 180);
      const bandIndex = clamp(Math.floor(lch.h / 30), 0, 11);
      hueBands[bandIndex].count += 1;
    }

    const bucketIndex = LIGHTNESS_BUCKETS.findIndex(
      (bucket) => lch.l >= bucket.min && lch.l < bucket.max
    );
    lightnessBuckets[bucketIndex < 0 ? lightnessBuckets.length - 1 : bucketIndex].count += 1;
  }

  const total = lchs.length;
  const chromatic = hueBands.reduce((sum, band) => sum + band.count, 0);
  const hues = lchs.filter((lch) => lch.c >= 0.02).map((lch) => lch.h).sort((a, b) => a - b);
  let maxGap = 0;
  if (hues.length > 1) {
    for (let index = 0; index < hues.length; index++) {
      const next = index === hues.length - 1 ? hues[0] + 360 : hues[index + 1];
      maxGap = Math.max(maxGap, next - hues[index]);
    }
  } else if (hues.length === 1) {
    maxGap = 360;
  }
  const hueSpan = hues.length > 1 ? 360 - maxGap : 0;
  const avgHue = chromatic
    ? ((Math.atan2(sinSum, cosSum) * 180) / Math.PI + 360) % 360
    : 0;
  const avgLightness = lSum / total;
  const avgChroma = cSum / total;
  const dominant = hueBands.reduce((best, band) => (band.count > best.count ? band : best), hueBands[0]);
  const warmRatio = warm / total;
  const coolRatio = cool / total;
  const neutralRatio = neutral / total;

  hueBands.forEach((band) => {
    band.ratio = total ? band.count / total : 0;
  });
  lightnessBuckets.forEach((bucket) => {
    bucket.ratio = total ? bucket.count / total : 0;
  });

  const saturationWord = avgChroma < 0.05 ? '低饱和' : avgChroma < 0.12 ? '中等饱和' : '高饱和';
  const toneWord = warmRatio >= 0.55 ? '暖' : coolRatio >= 0.55 ? '冷' : '冷暖混合';
  const grayWord = neutralRatio >= 0.35 ? '灰' : '';
  const lightnessWord = avgLightness < 0.35 ? '暗调' : avgLightness > 0.7 ? '亮调' : '中间调';
  const accentWord =
    warmRatio >= 0.18 && coolRatio >= 0.18
      ? `，局部${warmRatio >= coolRatio ? '暖' : '冷'}色点缀`
      : '';
  const moodText = `${saturationWord}${toneWord}${grayWord}${lightnessWord}为主${accentWord}`;

  return {
    count: total,
    hueSpan: Math.round(hueSpan * 10) / 10,
    avgHue: Math.round(avgHue * 10) / 10,
    avgLightness: Math.round(avgLightness * 1000) / 1000,
    avgChroma: Math.round(avgChroma * 1000) / 1000,
    warmRatio: Math.round(warmRatio * 1000) / 1000,
    coolRatio: Math.round(coolRatio * 1000) / 1000,
    neutralRatio: Math.round(neutralRatio * 1000) / 1000,
    hueBands,
    dominantBand: dominant.count ? dominant.label : '中性',
    lightnessBuckets,
    moodText
  };
}

export function boardFingerprint(board: PaintingBoard): string {
  const text = board.colors.map((color) => color.hex.toUpperCase()).join('|');
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function boardColorOrDefault(board: PaintingBoard, index = 0): string {
  return board.colors[index]?.hex ?? '#FF6B35';
}