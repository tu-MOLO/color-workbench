import type { OKLCH } from './types';
import { hexToRgb, rgbToOklch, clamp } from './color';

export interface EmotionResult {
  primary: string;
  secondary: string[];
  confidence: number;
  temperature: string;
  lightness: string;
  saturation: string;
  warmth: number;
  explain: string[];
  oklch: OKLCH;
}

const temperatureOf = (h: number): { label: string; range: string; warmth: number } => {
  if (h >= 20 && h < 75) return { label: '温暖', range: '20°–75°', warmth: 0.9 };
  if (h >= 75 && h < 160) return { label: '中性偏暖', range: '75°–160°', warmth: 0.4 };
  if (h >= 160 && h < 260) return { label: '清凉', range: '160°–260°', warmth: -0.8 };
  if (h >= 260 && h < 330) return { label: '冷静', range: '260°–330°', warmth: -0.5 };
  return { label: '暖红', range: '330°–360°/0°–20°', warmth: 0.75 };
};

const lightnessOf = (l: number): { label: string; range: string } => {
  if (l >= 0.85) return { label: '轻盈', range: 'OKLCH L ≥ 0.85' };
  if (l >= 0.7) return { label: '明亮', range: 'L 0.70–0.85' };
  if (l >= 0.55) return { label: '柔和', range: 'L 0.55–0.70' };
  if (l >= 0.4) return { label: '沉静', range: 'L 0.40–0.55' };
  if (l >= 0.25) return { label: '厚重', range: 'L 0.25–0.40' };
  return { label: '深邃', range: 'L < 0.25' };
};

const saturationOf = (c: number): { label: string; range: string } => {
  if (c < 0.04) return { label: '素雅', range: 'C < 0.04' };
  if (c < 0.09) return { label: '克制', range: 'C 0.04–0.09' };
  if (c < 0.16) return { label: '鲜活', range: 'C 0.09–0.16' };
  if (c < 0.24) return { label: '浓烈', range: 'C 0.16–0.24' };
  return { label: '张扬', range: 'C ≥ 0.24' };
};

const boundaryDistance = (value: number, edges: number[]): number => {
  if (!edges.length) return 1;
  return Math.min(...edges.map((e) => Math.abs(value - e)));
};

export function analyzeEmotion(hex: string): EmotionResult {
  const rgb = hexToRgb(hex) ?? { r: 0, g: 0, b: 0 };
  const oklch = rgbToOklch(rgb);
  const temp = temperatureOf(oklch.h);
  const light = lightnessOf(oklch.l);
  const sat = saturationOf(oklch.c);

  let primary = '中性';
  const secondary: string[] = [temp.label, light.label, sat.label];

  const hueWarm = oklch.h >= 20 && oklch.h < 75;
  const hueCool = oklch.h >= 160 && oklch.h < 260;

  if (hueWarm && oklch.l >= 0.7 && oklch.c >= 0.09) {
    primary = '活力';
    secondary.push('温暖', '鲜活');
  } else if (hueWarm && oklch.l >= 0.8 && oklch.c < 0.09) {
    primary = '治愈';
    secondary.push('温暖', '轻盈');
  } else if (hueWarm && oklch.c >= 0.09 && oklch.l < 0.7) {
    primary = '复古';
    secondary.push('温暖', '厚重');
  } else if ((oklch.h >= 330 || oklch.h < 20) && oklch.l >= 0.4 && oklch.l < 0.75) {
    primary = '甜蜜';
    secondary.push('暖红', '浓烈');
  } else if (hueCool && oklch.l < 0.55 && oklch.c < 0.09) {
    primary = '科技';
    secondary.push('清凉', '克制');
  } else if (hueCool && oklch.l >= 0.7 && oklch.c < 0.1) {
    primary = '静谧';
    secondary.push('清凉', '轻盈');
  } else if (oklch.h >= 75 && oklch.h < 160 && oklch.l >= 0.35 && oklch.l < 0.75) {
    primary = '自然';
    secondary.push('中性偏暖', '沉静');
  } else if (oklch.h >= 260 && oklch.h < 330 && oklch.l >= 0.3 && oklch.l < 0.6) {
    primary = '奢华';
    secondary.push('冷静', '浓烈');
  } else if (oklch.l < 0.22) {
    primary = '深邃';
    secondary.push('厚重', '克制');
  } else if (oklch.l >= 0.9 && oklch.c < 0.04) {
    primary = '轻盈';
    secondary.push('素雅', '明亮');
  } else if (oklch.l < 0.35) {
    primary = '沉稳';
  }

  const edgeFactor = Math.min(
    boundaryDistance(oklch.l, [0.25, 0.4, 0.55, 0.7, 0.85]) * 6,
    boundaryDistance(oklch.c, [0.04, 0.09, 0.16, 0.24]) * 12,
    boundaryDistance(oklch.h, [20, 75, 160, 260, 330]) / 30
  );
  const confidence = clamp(0.62 + Math.min(0.3, edgeFactor * 0.3), 0.55, 0.94);

  return {
    primary,
    secondary: Array.from(new Set(secondary)).slice(0, 4),
    confidence: Math.round(confidence * 100) / 100,
    temperature: temp.label,
    lightness: light.label,
    saturation: sat.label,
    warmth: Math.round(temp.warmth * 100) / 100,
    explain: [
      `色相 ${oklch.h.toFixed(1)}° 落在${temp.label}区（${temp.range}）`,
      `OKLCH 明度 ${oklch.l.toFixed(3)} → ${light.label}（${light.range}）`,
      `OKLCH 彩度 ${oklch.c.toFixed(3)} → ${sat.label}（${sat.range}）`,
      `综合规则命中「${primary}」，边界距离修正置信度`
    ],
    oklch
  };
}