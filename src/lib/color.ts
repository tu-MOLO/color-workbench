import type { RGB, HSL, CMYK, OKLCH, Lab } from './types';

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
export const round = (v: number) => Math.round(v);

export function rgbToHex(rgb: RGB): string {
  const h = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${h(rgb.r)}${h(rgb.g)}${h(rgb.b)}`.toUpperCase();
}

export function hexToRgb(input: string): RGB | null {
  let hex = input.trim().replace(/^#/, '');
  if (!/^([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(hex)) return null;
  if (hex.length === 3 || hex.length === 4) {
    hex = hex.slice(0, 3).split('').map((c) => c + c).join('');
  } else if (hex.length === 8) {
    hex = hex.slice(0, 6);
  }
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16)
  };
}

export function normalizeHex(input: string): string | null {
  const rgb = hexToRgb(input);
  return rgb ? rgbToHex(rgb) : null;
}

export type ParsedColor = { rgb: RGB; format: 'hex' | 'rgb' | 'hsl' | 'cmyk' };

const nums = (s: string) => s.split(/[\s,;/]+/).map((x) => x.trim()).filter(Boolean);

export function parseColorInput(raw: string): ParsedColor | null {
  const input = raw.trim();
  if (!input) return null;

  const hexMatch = input.match(/^#?([0-9a-fA-F]{3,8})$/);
  if (hexMatch) {
    const rgb = hexToRgb(hexMatch[1]);
    return rgb ? { rgb, format: 'hex' } : null;
  }

  const lower = input.toLowerCase();
  if (lower.startsWith('rgb')) {
    const body = input.replace(/^rgba?\(/i, '').replace(/\)$/, '');
    const parts = nums(body);
    if (parts.length >= 3) {
      const r = Number(parts[0]);
      const g = Number(parts[1]);
      const b = Number(parts[2]);
      if ([r, g, b].every((n) => Number.isFinite(n) && n >= 0 && n <= 255)) {
        return { rgb: { r: round(r), g: round(g), b: round(b) }, format: 'rgb' };
      }
    }
    return null;
  }

  if (lower.startsWith('hsl')) {
    const body = input.replace(/^hsla?\(/i, '').replace(/\)$/, '');
    const parts = nums(body.replace(/%/g, ''));
    if (parts.length >= 3) {
      const h = Number(parts[0]);
      const s = Number(parts[1]);
      const l = Number(parts[2]);
      if ([h, s, l].every(Number.isFinite) && s >= 0 && s <= 100 && l >= 0 && l <= 100) {
        return { rgb: hslToRgb({ h: ((h % 360) + 360) % 360, s, l }), format: 'hsl' };
      }
    }
    return null;
  }

  if (lower.startsWith('cmyk')) {
    const body = input.replace(/^cmyk\(/i, '').replace(/\)$/, '');
    const parts = nums(body.replace(/%/g, ''));
    if (parts.length === 4) {
      const [c, m, y, k] = parts.map(Number);
      if ([c, m, y, k].every((n) => Number.isFinite(n) && n >= 0 && n <= 100)) {
        return { rgb: cmykToRgb({ c, m, y, k }), format: 'cmyk' };
      }
    }
    return null;
  }

  const bare = nums(input.replace(/%/g, ''));
  if (bare.length === 3 && bare.every((n) => Number.isFinite(Number(n)))) {
    const [a, b, c] = bare.map(Number);
    if (a <= 255 && b <= 255 && c <= 255 && a >= 0 && b >= 0 && c >= 0) {
      return { rgb: { r: round(a), g: round(b), b: round(c) }, format: 'rgb' };
    }
  }
  if (bare.length === 4 && bare.every((n) => Number.isFinite(Number(n)))) {
    const [c, m, y, k] = bare.map(Number);
    if ([c, m, y, k].every((n) => n >= 0 && n <= 100)) {
      return { rgb: cmykToRgb({ c, m, y, k }), format: 'cmyk' };
    }
  }
  return null;
}

export function describeColorError(raw: string): string {
  const input = raw.trim();
  if (!input) return '请输入颜色值';
  if (/^#/.test(input) || /^[0-9a-fA-F]+$/.test(input)) {
    const len = input.replace(/^#/, '').length;
    if (![3, 4, 6, 8].includes(len)) return `HEX 长度应为 3/6/8 位，当前 ${len} 位`;
    if (/[^0-9a-fA-F#]/.test(input)) return 'HEX 只允许 0-9 与 A-F 字符';
  }
  if (/[g-zG-Z]/.test(input) && !/^(rgb|hsl|cmyk)/i.test(input)) return '包含非法字符';
  return '无法识别的颜色格式，支持 HEX / RGB / HSL / CMYK';
}

export function hslToRgb(hsl: HSL): RGB {
  const h = ((hsl.h % 360) + 360) % 360 / 360;
  const s = clamp(hsl.s, 0, 100) / 100;
  const l = clamp(hsl.l, 0, 100) / 100;
  if (s === 0) {
    const v = round(l * 255);
    return { r: v, g: v, b: v };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return { r: round(hue(h + 1 / 3) * 255), g: round(hue(h) * 255), b: round(hue(h - 1 / 3) * 255) };
}

export function rgbToHsl(rgb: RGB): HSL {
  const r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      default: h = (r - g) / d + 4;
    }
    h /= 6;
  }
  return { h: round(h * 3600) / 10, s: round(s * 1000) / 10, l: round(l * 1000) / 10 };
}

export function rgbToCmyk(rgb: RGB): CMYK {
  const r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
  const k = 1 - Math.max(r, g, b);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
  const c = (1 - r - k) / (1 - k);
  const m = (1 - g - k) / (1 - k);
  const y = (1 - b - k) / (1 - k);
  return { c: round(c * 100), m: round(m * 100), y: round(y * 100), k: round(k * 100) };
}

export function cmykToRgb(cmyk: CMYK): RGB {
  const c = clamp(cmyk.c, 0, 100) / 100;
  const m = clamp(cmyk.m, 0, 100) / 100;
  const y = clamp(cmyk.y, 0, 100) / 100;
  const k = clamp(cmyk.k, 0, 100) / 100;
  return {
    r: round(255 * (1 - c) * (1 - k)),
    g: round(255 * (1 - m) * (1 - k)),
    b: round(255 * (1 - y) * (1 - k))
  };
}

export function srgbToLinear(v: number): number {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(v: number): number {
  const c = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return clamp(round(c * 255), 0, 255);
}

export function rgbToLinear(rgb: RGB): [number, number, number] {
  return [srgbToLinear(rgb.r), srgbToLinear(rgb.g), srgbToLinear(rgb.b)];
}

export function linearToRgb(linear: [number, number, number]): RGB {
  return {
    r: linearToSrgb(linear[0]),
    g: linearToSrgb(linear[1]),
    b: linearToSrgb(linear[2])
  };
}

export function rgbToXyz(rgb: RGB): [number, number, number] {
  const [r, g, b] = rgbToLinear(rgb);
  return [
    0.4124564 * r + 0.3575761 * g + 0.1804375 * b,
    0.2126729 * r + 0.7151522 * g + 0.0721750 * b,
    0.0193339 * r + 0.1191920 * g + 0.9503041 * b
  ];
}

export function xyzToRgb(xyz: [number, number, number]): RGB {
  const [x, y, z] = xyz;
  const r = 3.2404542 * x - 1.5371385 * y - 0.4985314 * z;
  const g = -0.9692660 * x + 1.8760108 * y + 0.0415560 * z;
  const b = 0.0556434 * x - 0.2040259 * y + 1.0572252 * z;
  return linearToRgb([r, g, b]);
}

export function rgbToLab(rgb: RGB): Lab {
  const [x, y, z] = rgbToXyz(rgb);
  const xn = 0.95047, yn = 1, zn = 1.08883;
  const eps = 216 / 24389;
  const kappa = 24389 / 27;
  const f = (t: number) => (t > eps ? Math.cbrt(t) : (kappa * t + 16) / 116);
  const fx = f(x / xn), fy = f(y / yn), fz = f(z / zn);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

export function rgbToOklab(rgb: RGB): { l: number; a: number; b: number } {
  const [r, g, b] = rgbToLinear(rgb);
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
  const l_ = Math.cbrt(l), m_ = Math.cbrt(m), s_ = Math.cbrt(s);
  return {
    l: 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_
  };
}

export function oklabToRgb(lab: { l: number; a: number; b: number }): RGB {
  const l_ = lab.l + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.l - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.l - 0.0894841775 * lab.a - 1.2914855480 * lab.b;
  const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
  return linearToRgb([r, g, b]);
}

export function rgbToOklch(rgb: RGB): OKLCH {
  const lab = rgbToOklab(rgb);
  const c = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
  let h = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l: round(lab.l * 1000) / 1000, c: round(c * 1000) / 1000, h: round(h * 10) / 10 };
}

export function oklchToRgb(lch: OKLCH): RGB {
  const h = (lch.h * Math.PI) / 180;
  return oklabToRgb({ l: lch.l, a: lch.c * Math.cos(h), b: lch.c * Math.sin(h) });
}

export function oklchToHex(lch: OKLCH): string {
  return rgbToHex(oklchToRgb(lch));
}

export function relativeLuminance(rgb: RGB): number {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(rgb.r) + 0.7152 * f(rgb.g) + 0.0722 * f(rgb.b);
}

export function luminanceFromHex(hex: string): number {
  const rgb = hexToRgb(hex);
  return rgb ? relativeLuminance(rgb) : 0;
}

export function formatRgb(rgb: RGB): string {
  return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
}

export function formatHsl(hsl: HSL): string {
  return `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
}

export function formatCmyk(cmyk: CMYK): string {
  return `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`;
}

export function formatOklch(lch: OKLCH): string {
  return `oklch(${(lch.l * 100).toFixed(1)}% ${lch.c.toFixed(3)} ${lch.h.toFixed(1)})`;
}

export function deltaEOK(rgb1: RGB, rgb2: RGB): number {
  const a = rgbToOklab(rgb1);
  const b = rgbToOklab(rgb2);
  return Math.hypot(a.l - b.l, a.a - b.a, a.b - b.b) * 100;
}

export function deltaE00(lab1: Lab, lab2: Lab): number {
  const { L: L1, a: a1, b: b1 } = lab1;
  const { L: L2, a: a2, b: b2 } = lab2;
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cbar = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Math.pow(Cbar, 7) / (Math.pow(Cbar, 7) + Math.pow(25, 7))));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);
  const h1p = C1p === 0 ? 0 : ((Math.atan2(b1, a1p) / rad) + 360) % 360;
  const h2p = C2p === 0 ? 0 : ((Math.atan2(b2, a2p) / rad) + 360) % 360;
  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);
  const Lbar = (L1 + L2) / 2;
  const CbarP = (C1p + C2p) / 2;
  let hbarP = h1p + h2p;
  if (C1p * C2p === 0) {
    hbarP = h1p + h2p;
  } else if (Math.abs(h1p - h2p) <= 180) {
    hbarP = (h1p + h2p) / 2;
  } else if (h1p + h2p < 360) {
    hbarP = (h1p + h2p + 360) / 2;
  } else {
    hbarP = (h1p + h2p - 360) / 2;
  }
  const T = 1
    - 0.17 * Math.cos((hbarP - 30) * rad)
    + 0.24 * Math.cos(2 * hbarP * rad)
    + 0.32 * Math.cos((3 * hbarP + 6) * rad)
    - 0.20 * Math.cos((4 * hbarP - 63) * rad);
  const dTheta = 30 * Math.exp(-Math.pow((hbarP - 275) / 25, 2));
  const Rc = 2 * Math.sqrt(Math.pow(CbarP, 7) / (Math.pow(CbarP, 7) + Math.pow(25, 7)));
  const Sl = 1 + (0.015 * Math.pow(Lbar - 50, 2)) / Math.sqrt(20 + Math.pow(Lbar - 50, 2));
  const Sc = 1 + 0.045 * CbarP;
  const Sh = 1 + 0.015 * CbarP * T;
  const Rt = -Math.sin(2 * dTheta * rad) * Rc;
  const termL = dLp / Sl;
  const termC = dCp / Sc;
  const termH = dHp / Sh;
  const val = Math.sqrt(termL * termL + termC * termC + termH * termH + Rt * termC * termH);
  return Number.isFinite(val) ? val : Math.abs(dLp);
}

export function deltaE00Hex(hex1: string, hex2: string): number {
  const a = hexToRgb(hex1);
  const b = hexToRgb(hex2);
  if (!a || !b) return 0;
  return deltaE00(rgbToLab(a), rgbToLab(b));
}

export function hueShift(hexA: string, hexB: string): number {
  const a = rgbToOklch(hexToRgb(hexA) ?? { r: 0, g: 0, b: 0 });
  const b = rgbToOklch(hexToRgb(hexB) ?? { r: 0, g: 0, b: 0 });
  let d = Math.abs(a.h - b.h);
  if (d > 180) d = 360 - d;
  return d;
}