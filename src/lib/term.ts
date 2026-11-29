import type { AppMode } from './types';

export interface ModeTerms {
  mode: AppMode;
  appSub: string;
  workbench: string;
  palette: string;
  paletteDescription: string;
  colorUnit: string;
  emptyPalette: string;
  roleBased: boolean;
}

export const MODE_TERMS: Record<AppMode, ModeTerms> = {
  design: {
    mode: 'design',
    appSub: 'Color Workbench',
    workbench: '工作台',
    palette: '当前方案',
    paletteDescription: '背景 / 表面 / 文字 / 主色 / 强调',
    colorUnit: '色方案',
    emptyPalette: '还没有配色方案',
    roleBased: true
  },
  painting: {
    mode: 'painting',
    appSub: 'Painting Studio',
    workbench: '取色',
    palette: '当前色板',
    paletteDescription: '用途 / 名称 / 锁定 / 分组',
    colorUnit: '个颜色',
    emptyPalette: '色板还没有颜色',
    roleBased: false
  }
};

export function termsFor(mode: AppMode): ModeTerms {
  return MODE_TERMS[mode];
}

export const PAINTING_PAGE_TITLES: Record<string, string> = {
  scheme: '配色',
  pick: '取色',
  palette: '色板',
  library: '我的',
  settings: '设置与数据'
};

export const DESIGN_PAGE_TITLES: Record<string, string> = {
  workbench: '配色工作台',
  charts: '数据图表试色',
  gradient: '渐变工坊',
  wheel: '规则配色器',
  favorites: '配色收藏夹',
  calendar: '色彩日历',
  settings: '设置与数据'
};

export function pageTitleOf(mode: AppMode, tab: string): string {
  return (mode === 'painting' ? PAINTING_PAGE_TITLES[tab] : DESIGN_PAGE_TITLES[tab]) ?? '';
}