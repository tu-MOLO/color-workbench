export type RGB = { r: number; g: number; b: number };
export type HSL = { h: number; s: number; l: number };
export type CMYK = { c: number; m: number; y: number; k: number };
export type OKLCH = { l: number; c: number; h: number };
export type Lab = { L: number; a: number; b: number };

export type PaletteRole = 'background' | 'surface' | 'text' | 'primary' | 'accent';

export type HarmonyType =
  | 'monochrome'
  | 'analogous'
  | 'complementary'
  | 'split'
  | 'triadic'
  | 'tetradic'
  | 'custom';

export type CvdType =
  | 'protanopia'
  | 'deuteranopia'
  | 'tritanopia'
  | 'achromatopsia'
  | 'protanomaly'
  | 'deuteranomaly';

export type ThemeMode = 'light' | 'dark' | 'system';

export type AppMode = 'design' | 'painting';

export type PaletteSource =
  | 'default'
  | 'image'
  | 'favorite'
  | 'calendar'
  | 'wheel'
  | 'candidate'
  | 'manual';

export interface ColorRoleMap {
  background: string;
  surface: string;
  text: string;
  primary: string;
  accent: string;
}

export interface FixLogEntry {
  at: number;
  role: PaletteRole;
  label: string;
  before: string;
  after: string;
  beforeRatio: number;
  afterRatio: number;
  deltaE: number;
  hueShift: number;
}

export interface Palette {
  id: string;
  name: string;
  roles: ColorRoleMap;
  harmony: HarmonyType;
  sourceColor: string;
  createdAt: number;
  updatedAt: number;
  meta?: {
    lockedRoles?: PaletteRole[];
    manuallyEdited?: boolean;
    note?: string;
    tags?: string[];
    fixLog?: FixLogEntry[];
    source?: PaletteSource;
  };
}

export interface BoardColorSource {
  imageId?: string;
  imageName?: string;
  x?: number;
  y?: number;
  region?: { x: number; y: number; w: number; h: number };
  ratio?: number;
  kind?: 'point' | 'rect' | 'grid' | 'pad' | 'mix' | 'ladder' | 'manual';
}

export interface BoardColor {
  id: string;
  hex: string;
  name: string;
  tags: string[];
  note?: string;
  locked?: boolean;
  source?: BoardColorSource;
  createdAt: number;
}

export interface ColorGroup {
  id: string;
  name: string;
  colorIds: string[];
}

export interface BoardVersion {
  id: string;
  name: string;
  colors: BoardColor[];
  groups: ColorGroup[];
  createdAt: number;
}

export interface PaintingBoard {
  id: string;
  name: string;
  colors: BoardColor[];
  groups: ColorGroup[];
  versions?: BoardVersion[];
  moodNote?: string;
  createdAt: number;
  updatedAt: number;
}

/** 取色结果先进入参考暂存区，由用户决定是否加入色板。 */
export interface StagingColor {
  id: string;
  hex: string;
  name: string;
  tags: string[];
  locked?: boolean;
  source?: BoardColorSource;
  createdAt: number;
}

export interface FavoriteItem {
  id: string;
  name: string;
  colors: string[];
  roles?: ColorRoleMap;
  fingerprint: string;
  pinned: boolean;
  tags: string[];
  kind?: 'palette' | 'board';
  boardColors?: BoardColor[];
  boardGroups?: ColorGroup[];
  createdAt: number;
  updatedAt: number;
}

export interface CalendarEntry {
  id: string;
  date: string;
  mood: 1 | 2 | 3 | 4 | 5;
  moodNote?: string;
  title?: string;
  colors: string[];
  boardColors?: BoardColor[];
  imageId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface StoredImage {
  id: string;
  blob: Blob;
  thumb: Blob;
  width: number;
  height: number;
  mime: string;
  size: number;
  createdAt: number;
}

export interface AppSettings {
  theme: ThemeMode;
  lastTab: string;
  lastPaintingTab: string;
  appMode: AppMode;
  exportTemplate: string;
  schemaVersion: number;
  sidebarCollapsed?: boolean;
  lastLibraryTab?: string;
}

export type SchemeRole = '主色' | '辅助色' | '过渡色' | '点缀色' | '中性色' | '高光' | '阴影';

export type SchemeLightness = 'light' | 'mid' | 'dark';

export type SchemeTimeMood = 'morning' | 'day' | 'dusk' | 'night';

export interface SchemeColor {
  id: string;
  hex: string;
  role: SchemeRole;
  name: string;
  locked: boolean;
  source?: BoardColorSource;
}

export interface Scheme {
  id: string;
  name: string;
  baseHex: string;
  relation: HarmonyType;
  colors: SchemeColor[];
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export const PALETTE_SOURCE_LABELS: Record<PaletteSource, string> = {
  default: '默认方案',
  image: '图片来源',
  favorite: '收藏载入',
  calendar: '日历载入',
  wheel: '色环生成',
  candidate: '候选方案',
  manual: '手动调整'
};

export interface BackupFile {
  app: 'color-workbench';
  version: 1 | 2;
  exportedAt: string;
  data: {
    palettes: Palette[];
    favorites: FavoriteItem[];
    calendar: CalendarEntry[];
    settings: AppSettings;
    boards?: PaintingBoard[];
  };
  images?: Array<{ id: string; mime: string; dataUrl: string }>;
}

export interface ExtractedColor {
  hex: string;
  ratio: number;
  count: number;
}

export const PALETTE_ROLES: PaletteRole[] = ['background', 'surface', 'text', 'primary', 'accent'];

export const ROLE_LABELS: Record<PaletteRole, string> = {
  background: '背景',
  surface: '表面',
  text: '文字',
  primary: '主色',
  accent: '强调'
};

export const HARMONY_LABELS: Record<HarmonyType, string> = {
  monochrome: '单色',
  analogous: '类似色',
  complementary: '互补色',
  split: '分裂互补',
  triadic: '三角色',
  tetradic: '矩形',
  custom: '自定义'
};

export const CVD_LABELS: Record<CvdType, string> = {
  protanopia: '红色盲',
  deuteranopia: '绿色盲',
  tritanopia: '蓝色盲',
  achromatopsia: '全色盲',
  protanomaly: '红色弱',
  deuteranomaly: '绿色弱'
};