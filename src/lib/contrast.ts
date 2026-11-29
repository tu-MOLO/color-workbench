import type { RGB } from './types';
import { hexToRgb, luminanceFromHex, rgbToLinear, round } from './color';

export type WcagLevel = 'AAA' | 'AA' | 'AA-Large' | 'Fail';

export interface ContrastResult {
  ratio: number;
  level: WcagLevel;
  label: string;
  isLarge: boolean;
  threshold: number;
}

export function contrastRatio(rgbA: RGB, rgbB: RGB): number {
  const la = luminanceFromHexRgb(rgbA);
  const lb = luminanceFromHexRgb(rgbB);
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return (light + 0.05) / (dark + 0.05);
}

function luminanceFromHexRgb(rgb: RGB): number {
  return 0.2126 * (rgb.r / 255 <= 0.03928 ? rgb.r / 255 / 12.92 : Math.pow((rgb.r / 255 + 0.055) / 1.055, 2.4))
    + 0.7152 * (rgb.g / 255 <= 0.03928 ? rgb.g / 255 / 12.92 : Math.pow((rgb.g / 255 + 0.055) / 1.055, 2.4))
    + 0.0722 * (rgb.b / 255 <= 0.03928 ? rgb.b / 255 / 12.92 : Math.pow((rgb.b / 255 + 0.055) / 1.055, 2.4));
}

export function contrastHex(hexA: string, hexB: string): number {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return 1;
  return contrastRatio(a, b);
}

export function evaluateContrast(hexFg: string, hexBg: string, isLarge = false): ContrastResult {
  const ratio = Math.round(contrastHex(hexFg, hexBg) * 100) / 100;
  const threshold = isLarge ? 3 : 4.5;
  let level: WcagLevel = 'Fail';
  let label = '不达标';
  if (ratio >= 7) {
    level = 'AAA';
    label = 'AAA';
  } else if (ratio >= 4.5) {
    level = 'AA';
    label = 'AA';
  } else if (isLarge && ratio >= 3) {
    level = 'AA-Large';
    label = 'AA（大字号）';
  } else if (ratio >= 3) {
    level = 'Fail';
    label = '正文不达标（大字可用）';
  }
  if (ratio < 3) {
    level = 'Fail';
    label = '不达标';
  }
  return { ratio, level, label, isLarge, threshold };
}

export function contrastLabel(ratio: number, isLarge = false): string {
  return evaluateContrast('#000000', '#FFFFFF', isLarge).label;
}

export interface MatrixCell {
  fg: string;
  bg: string;
  ratio: number;
  level: WcagLevel;
  label: string;
}

export function buildContrastMatrix(
  foregrounds: Array<{ key: string; hex: string }>,
  backgrounds: Array<{ key: string; hex: string }>
): MatrixCell[] {
  const cells: MatrixCell[] = [];
  for (const fg of foregrounds) {
    for (const bg of backgrounds) {
      const result = evaluateContrast(fg.hex, bg.hex, false);
      cells.push({ fg: fg.hex, bg: bg.hex, ...result });
    }
  }
  return cells;
}

/** APCA 0.1.9 近似参考值，仅用于提示，不作为合规判定。 */
export function apcaLc(hexText: string, hexBg: string): number {
  const t = hexToRgb(hexText);
  const b = hexToRgb(hexBg);
  if (!t || !b) return 0;
  const y = (rgb: RGB) => {
    const [r, g, bb] = rgbToLinear(rgb);
    return 0.2126729 * r + 0.7151522 * g + 0.0721750 * bb;
  };
  const blkThrs = 0.022;
  const blkClmp = 1.414;
  const soft = (v: number) => (v > blkThrs ? v : v + Math.pow(blkThrs - v, blkClmp));
  const Ytxt = soft(y(t));
  const Ybg = soft(y(b));
  const normBG = 0.56, normTXT = 0.57, revTXT = 0.62, revBG = 0.65;
  const scaleBoW = 1.14, scaleWoB = 1.14;
  const loBoWoffset = 0.027, loWoBoffset = 0.027, loClip = 0.1;
  let sapc = 0;
  if (Math.abs(Ybg - Ytxt) < 0.0005) return 0;
  if (Ybg > Ytxt) {
    sapc = (Math.pow(Ybg, normBG) - Math.pow(Ytxt, normTXT)) * scaleBoW;
    if (sapc < loClip) return 0;
    sapc -= loBoWoffset;
  } else {
    sapc = (Math.pow(Ybg, revBG) - Math.pow(Ytxt, revTXT)) * scaleWoB;
    if (sapc > -loClip) return 0;
    sapc += loWoBoffset;
  }
  return round(sapc * 1000) / 10;
}

export function relativeLuminanceOf(hex: string): number {
  return round(luminanceFromHex(hex) * 1000) / 1000;
}