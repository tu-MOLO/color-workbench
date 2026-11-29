import type { CvdType, RGB } from './types';
import { rgbToLinear, linearToRgb, rgbToHex, hexToRgb, rgbToOklab } from './color';

type Matrix3 = [number, number, number, number, number, number, number, number, number];

const IDENTITY: Matrix3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const PROTAN: Matrix3 = [
  0.152286, 1.052583, -0.204868,
  0.114503, 0.786281, 0.099216,
  -0.003882, -0.048116, 1.051998
];
const DEUTAN: Matrix3 = [
  0.367322, 0.860646, -0.227968,
  0.280085, 0.672501, 0.047413,
  -0.011820, 0.042940, 0.968881
];
const TRITAN: Matrix3 = [
  1.255528, -0.076749, -0.178779,
  -0.078411, 0.930809, 0.147602,
  0.004733, 0.691367, 0.303900
];

const matFor = (type: CvdType): { m: Matrix3; severity: number } => {
  switch (type) {
    case 'protanopia': return { m: PROTAN, severity: 1 };
    case 'deuteranopia': return { m: DEUTAN, severity: 1 };
    case 'tritanopia': return { m: TRITAN, severity: 1 };
    case 'protanomaly': return { m: PROTAN, severity: 0.5 };
    case 'deuteranomaly': return { m: DEUTAN, severity: 0.5 };
    default: return { m: IDENTITY, severity: 0 };
  }
};

const mixMatrix = (m: Matrix3, s: number): Matrix3 => m.map((v, i) => IDENTITY[i] * (1 - s) + v * s) as Matrix3;

const apply = (m: Matrix3, rgb: [number, number, number]): [number, number, number] => [
  m[0] * rgb[0] + m[1] * rgb[1] + m[2] * rgb[2],
  m[3] * rgb[0] + m[4] * rgb[1] + m[5] * rgb[2],
  m[6] * rgb[0] + m[7] * rgb[1] + m[8] * rgb[2]
];

export function simulateRgb(rgb: RGB, type: CvdType): RGB {
  if (type === 'achromatopsia') {
    const [r, g, b] = rgbToLinear(rgb);
    const y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b;
    return linearToRgb([y, y, y]);
  }
  const { m, severity } = matFor(type);
  const out = apply(mixMatrix(m, severity), rgbToLinear(rgb));
  return linearToRgb(out);
}

export function simulateHex(hex: string, type: CvdType): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  return rgbToHex(simulateRgb(rgb, type));
}

export const CVD_SIMULATION_TYPES: CvdType[] = ['protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia'];

export interface CvdRisk {
  a: string;
  b: string;
  type: CvdType;
  distance: number;
  level: 'high' | 'warn' | 'pass';
  note: string;
}

export function oklabDistance(rgbA: RGB, rgbB: RGB): number {
  const a = rgbToOklab(rgbA);
  const b = rgbToOklab(rgbB);
  return Math.hypot(a.l - b.l, a.a - b.a, a.b - b.b) * 100;
}

export function detectCvdRisks(colors: string[]): CvdRisk[] {
  const unique = Array.from(new Set(colors.filter((c) => /^#[0-9A-F]{6}$/i.test(c))));
  const risks: CvdRisk[] = [];
  for (let i = 0; i < unique.length; i++) {
    for (let j = i + 1; j < unique.length; j++) {
      const a = unique[i];
      const b = unique[j];
      const rgbA = hexToRgb(a);
      const rgbB = hexToRgb(b);
      if (!rgbA || !rgbB) continue;
      for (const type of CVD_SIMULATION_TYPES) {
        const sa = simulateRgb(rgbA, type);
        const sb = simulateRgb(rgbB, type);
        const distance = Math.round(oklabDistance(sa, sb) * 10) / 10;
        const oklchA = rgbToOklab(rgbA);
        const oklchB = rgbToOklab(rgbB);
        const lightGap = Math.abs(oklchA.l - oklchB.l);
        let level: CvdRisk['level'] = 'pass';
        let note = '可区分';
        if (distance < 10) {
          level = 'high';
          note = '几乎不可区分，建议调整明度或色相';
        } else if (distance < 18) {
          level = 'warn';
          note = '小面积或弱视条件下难区分';
        } else if (lightGap < 0.08) {
          level = 'warn';
          note = '明度接近，色相信息在该视角下可能丢失';
        }
        if (level !== 'pass') {
          risks.push({ a, b, type, distance, level, note });
        }
      }
    }
  }
  return risks.sort((x, y) => x.distance - y.distance).slice(0, 24);
}

export function simulatePalette(colors: string[], type: CvdType): string[] {
  return colors.map((c) => simulateHex(c, type));
}