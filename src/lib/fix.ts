import type { PaletteRole, OKLCH, Lab } from './types';
import { hexToRgb, rgbToHex, rgbToOklch, oklchToHex, deltaE00, deltaE00Hex, rgbToLab, hueShift, clamp } from './color';
import { contrastHex } from './contrast';
import { oklabDistance, simulateRgb } from './cvd';

export interface FixResult {
  before: string;
  after: string;
  bg: string;
  beforeRatio: number;
  afterRatio: number;
  deltaE: number;
  hueShift: number;
  solvable: boolean;
  suggestion?: string;
}

export interface FixTarget {
  id: string;
  role: PaletteRole;
  fg: string;
  bg: string;
  bgHexes: string[];
  target: number;
  label: string;
  weight: number;
}

const round2 = (value: number) => Math.round(value * 100) / 100;
const round1 = (value: number) => Math.round(value * 10) / 10;

interface Candidate {
  hex: string;
  ratio: number;
  deltaE: number;
  hueShift: number;
}

function evaluateCandidate(
  candidate: OKLCH,
  originalHex: string,
  bgHexes: string[],
  target: number,
  originalLab: Lab
): Candidate | null {
  const hex = oklchToHex(candidate);
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const ratios = bgHexes.map((bg) => contrastHex(hex, bg));
  if (ratios.some((ratio) => ratio < target)) return null;
  const shift = round1(hueShift(hex, originalHex));
  if (shift > 3) return null;
  return {
    hex,
    ratio: round2(Math.min(...ratios)),
    deltaE: round1(deltaE00(originalLab, rgbToLab(rgb))),
    hueShift: shift
  };
}

export function suggestRoleFix(fgHex: string, bgHexes: string[], target = 4.5): FixResult {
  const fgRgb = hexToRgb(fgHex);
  const bgRgbs = bgHexes.map((bg) => ({ bg, rgb: hexToRgb(bg) }));
  const validBgs = bgRgbs.filter((item) => item.rgb).map((item) => item.bg);
  const ratios = validBgs.map((bg) => contrastHex(fgHex, bg));
  const baseResult: FixResult = {
    before: fgHex,
    after: fgHex,
    bg: validBgs[0] ?? bgHexes[0],
    beforeRatio: round2(ratios[0] ?? 1),
    afterRatio: round2(ratios.length ? Math.min(...ratios) : 1),
    deltaE: 0,
    hueShift: 0,
    solvable: true
  };
  if (!fgRgb || !validBgs.length) {
    return { ...baseResult, solvable: false, suggestion: '颜色值无效' };
  }
  if (Math.min(...ratios) >= target) return baseResult;

  const base = rgbToOklch(fgRgb);
  const originalLab = rgbToLab(fgRgb);
  const candidates: Candidate[] = [];

  for (const scale of [1, 0.8, 0.6, 0.4]) {
    for (let step = 1; step <= 94; step++) {
      for (const dir of [-1, 1]) {
        const l = base.l + dir * step * 0.01;
        if (l < 0.05 || l > 0.98) continue;
        const candidate = evaluateCandidate(
          { l, c: base.c * scale, h: base.h },
          fgHex,
          validBgs,
          target,
          originalLab
        );
        if (candidate) candidates.push(candidate);
      }
    }
    if (candidates.length) break;
  }

  if (candidates.length) {
    candidates.sort((a, b) => a.deltaE - b.deltaE);
    const best = candidates[0];
    return {
      before: fgHex,
      after: best.hex,
      bg: validBgs[0],
      beforeRatio: baseResult.beforeRatio,
      afterRatio: best.ratio,
      deltaE: best.deltaE,
      hueShift: best.hueShift,
      solvable: true
    };
  }

  const blackRatio = Math.min(...validBgs.map((bg) => contrastHex('#000000', bg)));
  const whiteRatio = Math.min(...validBgs.map((bg) => contrastHex('#FFFFFF', bg)));
  if (blackRatio >= target || whiteRatio >= target) {
    const after = blackRatio >= whiteRatio ? '#000000' : '#FFFFFF';
    return {
      ...baseResult,
      after,
      afterRatio: round2(Math.max(blackRatio, whiteRatio)),
      deltaE: round1(deltaE00(originalLab, rgbToLab(hexToRgb(after)!))),
      hueShift: round1(hueShift(after, fgHex)),
      solvable: true,
      suggestion: '已改用纯黑/纯白，色相已改变，请确认是否符合品牌要求'
    };
  }

  return {
    ...baseResult,
    solvable: false,
    suggestion: '该组合在当前色相下无解，建议更换背景色或重新生成方案'
  };
}

export function suggestFix(fgHex: string, bgHex: string, target = 4.5): FixResult {
  return suggestRoleFix(fgHex, [bgHex], target);
}

export function buildFixTargets(
  roles: Record<PaletteRole, string>,
  customPairs: Array<{ fg: string; bg: string; label: string }> = []
): FixTarget[] {
  const backgrounds = [roles.background, roles.surface];
  const targets: FixTarget[] = [
    {
      id: 'text',
      role: 'text',
      fg: roles.text,
      bg: roles.background,
      bgHexes: backgrounds,
      target: 4.5,
      label: '文字 / 背景与表面',
      weight: 1
    },
    {
      id: 'primary',
      role: 'primary',
      fg: roles.primary,
      bg: roles.background,
      bgHexes: backgrounds,
      target: 3,
      label: '主色 / 背景与表面',
      weight: 0.9
    },
    {
      id: 'accent',
      role: 'accent',
      fg: roles.accent,
      bg: roles.background,
      bgHexes: backgrounds,
      target: 3,
      label: '强调 / 背景与表面',
      weight: 0.8
    }
  ];
  for (const pair of customPairs) {
    targets.push({
      id: `custom-${pair.fg}-${pair.bg}`,
      role: 'text',
      fg: pair.fg,
      bg: pair.bg,
      bgHexes: [pair.bg],
      target: 4.5,
      label: pair.label,
      weight: 0.6
    });
  }
  return targets.sort((a, b) => b.weight - a.weight);
}

export function fixAll(
  roles: Record<PaletteRole, string>,
  customPairs: Array<{ fg: string; bg: string; label: string }> = [],
  maxItems = 6
): Array<FixResult & { role: PaletteRole; id: string; label: string }> {
  const targets = buildFixTargets(roles, customPairs);
  const results: Array<FixResult & { role: PaletteRole; id: string; label: string }> = [];
  for (const target of targets) {
    if (results.length >= maxItems) break;
    const result = suggestRoleFix(target.fg, target.bgHexes, target.target);
    if (result.solvable && result.after !== target.fg) {
      results.push({ ...result, role: target.role, id: target.id, label: target.label });
    }
  }
  return results;
}

export function applyFixes(
  roles: Record<PaletteRole, string>,
  fixes: Array<{ role: PaletteRole; after: string }>
): Record<PaletteRole, string> {
  const next = { ...roles };
  for (const fix of fixes) {
    next[fix.role] = rgbToHex(hexToRgb(fix.after) ?? hexToRgb(next[fix.role])!);
  }
  return next;
}

export interface CvdAccentSuggestion {
  before: string;
  after: string;
  beforeScore: number;
  afterScore: number;
  hueShift: number;
  afterRatio: number;
  riskCountBefore: number;
  riskCountAfter: number;
}

const CVD_TYPES = ['protanopia', 'deuteranopia', 'tritanopia'] as const;

function distancesFor(hexA: string, hexB: string): number[] {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return [0];
  return CVD_TYPES.map((type) => {
    const sa = simulateRgb(a, type);
    const sb = simulateRgb(b, type);
    return oklabDistance(sa, sb);
  });
}

function scoreAgainst(hex: string, others: string[]): { min: number; risks: number } {
  const values = others.flatMap((other) => distancesFor(hex, other));
  return {
    min: Math.min(...values),
    risks: values.filter((value) => value < 18).length
  };
}

export interface CvdOptimizeResult {
  suggestion: CvdAccentSuggestion | null;
  reason: string;
  beforeRiskCount: number;
  afterRiskCount: number;
}

export function optimizeCvdAccent(roles: Record<PaletteRole, string>): CvdOptimizeResult {
  const accent = roles.accent;
  const accentRgb = hexToRgb(accent);
  const others = [roles.background, roles.surface, roles.text, roles.primary].filter(
    (color) => color !== accent
  );
  if (!accentRgb) {
    return { suggestion: null, reason: '强调色无效，无法优化', beforeRiskCount: 0, afterRiskCount: 0 };
  }
  const base = rgbToOklch(accentRgb);
  const beforeDistances = others.flatMap((other) => distancesFor(accent, other));
  const beforeRiskCount = beforeDistances.filter((distance) => distance < 18).length;
  const beforeMin = Math.min(...beforeDistances);

  if (beforeRiskCount === 0) {
    return {
      suggestion: null,
      reason:
        '当前色盲风险不涉及强调色，调整强调色不会改善。建议调整主色/文字色，或为图表增加线型、纹理、直接标注。',
      beforeRiskCount: 0,
      afterRiskCount: 0
    };
  }

  const lCandidates = [
    base.l,
    clamp(base.l - 0.08, 0.35, 0.82),
    clamp(base.l + 0.08, 0.35, 0.82),
    0.45,
    0.55,
    0.65,
    0.75
  ];
  const cCandidates = [base.c, Math.min(0.2, base.c * 1.1), Math.max(0.03, base.c * 0.7)];
  let best = { hex: accent, min: beforeMin, risks: beforeRiskCount };

  for (let delta = -180; delta <= 180; delta += 10) {
    for (const l of lCandidates) {
      for (const c of cCandidates) {
        const candidate = oklchToHex({ l: clamp(l, 0.3, 0.85), c, h: base.h + delta });
        if (contrastHex(candidate, roles.background) < 3) continue;
        if (contrastHex(candidate, roles.surface) < 3) continue;
        const distances = others.flatMap((other) => distancesFor(candidate, other));
        const risks = distances.filter((distance) => distance < 18).length;
        const min = Math.min(...distances);
        if (risks < best.risks || (risks === best.risks && min > best.min + 0.8)) {
          best = { hex: candidate, min, risks };
        }
      }
    }
  }

  if (best.hex === accent) {
    return {
      suggestion: null,
      reason: `强调色参与的 ${beforeRiskCount} 组风险在当前方案约束下无法通过改强调色消除；建议更换主色，或为图表增加线型/纹理/标签。`,
      beforeRiskCount,
      afterRiskCount: beforeRiskCount
    };
  }

  return {
    suggestion: {
      before: accent,
      after: best.hex,
      beforeScore: round1(beforeMin),
      afterScore: round1(best.min),
      hueShift: round1(hueShift(accent, best.hex)),
      afterRatio: round2(
        Math.min(contrastHex(best.hex, roles.background), contrastHex(best.hex, roles.surface))
      ),
      riskCountBefore: beforeRiskCount,
      riskCountAfter: best.risks
    },
    reason: '',
    beforeRiskCount,
    afterRiskCount: best.risks
  };
}
export interface CvdRoleChange {
  role: PaletteRole;
  before: string;
  after: string;
  deltaE: number;
  hueShift: number;
}

export interface CvdSchemeOptimizeResult {
  roles: Record<PaletteRole, string> | null;
  beforeRiskCount: number;
  afterRiskCount: number;
  beforeMin: number;
  afterMin: number;
  changes: CvdRoleChange[];
  suggestion: string;
}

const CVD_ROLE_KEYS: PaletteRole[] = ['background', 'surface', 'text', 'primary', 'accent'];

function pairMetrics(roles: Record<PaletteRole, string>): { riskCount: number; minDistance: number } {
  let riskCount = 0;
  let minDistance = Infinity;
  for (let i = 0; i < CVD_ROLE_KEYS.length; i++) {
    for (let j = i + 1; j < CVD_ROLE_KEYS.length; j++) {
      const values = distancesFor(roles[CVD_ROLE_KEYS[i]], roles[CVD_ROLE_KEYS[j]]);
      const min = Math.min(...values);
      if (min < minDistance) minDistance = min;
      if (min < 18) riskCount += 1;
    }
  }
  return { riskCount, minDistance: round1(minDistance) };
}

function lightnessCandidates(hex: string, steps: number[]): string[] {
  const rgb = hexToRgb(hex);
  if (!rgb) return [];
  const lch = rgbToOklch(rgb);
  const list = new Set<string>();
  for (const step of steps) {
    for (const direction of [-1, 1]) {
      list.add(oklchToHex({ l: clamp(lch.l + direction * step, 0.05, 0.98), c: lch.c, h: lch.h }));
    }
  }
  list.delete(hex.toUpperCase());
  return Array.from(list);
}

function accentCandidates(hex: string): string[] {
  const rgb = hexToRgb(hex);
  if (!rgb) return [];
  const lch = rgbToOklch(rgb);
  const list = new Set<string>();
  for (const delta of [-180, -150, -120, -90, -60, -40, -20, 20, 40, 60, 90, 120, 150, 180]) {
    for (const dl of [0, 0.08, -0.08]) {
      list.add(oklchToHex({ l: clamp(lch.l + dl, 0.32, 0.84), c: lch.c, h: lch.h + delta }));
    }
  }
  list.delete(hex.toUpperCase());
  return Array.from(list);
}

function contrastAllowed(role: PaletteRole, hex: string, roles: Record<PaletteRole, string>): boolean {
  if (role === 'background') {
    return contrastHex(roles.text, hex) >= 4.5 && contrastHex(roles.primary, hex) >= 3;
  }
  if (role === 'text') return contrastHex(hex, roles.background) >= 4.5;
  if (role === 'surface') return contrastHex(roles.text, hex) >= 4.5;
  if (role === 'primary') return contrastHex(hex, roles.background) >= 3;
  if (role === 'accent') return contrastHex(hex, roles.background) >= 3;
  return true;
}

export function optimizeCvdScheme(roles: Record<PaletteRole, string>): CvdSchemeOptimizeResult {
  const beforeMetrics = pairMetrics(roles);
  if (beforeMetrics.riskCount === 0) {
    return {
      roles: null,
      beforeRiskCount: 0,
      afterRiskCount: 0,
      beforeMin: beforeMetrics.minDistance,
      afterMin: beforeMetrics.minDistance,
      changes: [],
      suggestion: '当前方案在红色盲/绿色盲/蓝色盲视角下均可区分，无需优化。'
    };
  }

  let current = { ...roles };
  let currentMetrics = beforeMetrics;

  const accentOptions = [current.accent, ...accentCandidates(current.accent)];
  for (const accent of accentOptions) {
    if (accent !== current.accent && !contrastAllowed('accent', accent, current)) continue;
    const metrics = pairMetrics({ ...current, accent });
    if (
      metrics.riskCount < currentMetrics.riskCount ||
      (metrics.riskCount === currentMetrics.riskCount &&
        metrics.minDistance > currentMetrics.minDistance + 1.5)
    ) {
      current = { ...current, accent };
      currentMetrics = metrics;
    }
  }

  const surfaceOptions = [current.surface];
  const surfaceRgb = hexToRgb(current.surface);
  if (surfaceRgb) {
    const surfaceLch = rgbToOklch(surfaceRgb);
    for (const dl of [-0.08, -0.16, -0.24, -0.32, 0.03]) {
      for (const dh of [0, 15, -15, 30, -30]) {
        surfaceOptions.push(
          oklchToHex({
            l: clamp(surfaceLch.l + dl, 0.45, 0.98),
            c: clamp(Math.max(surfaceLch.c, 0.03), 0, 0.06),
            h: surfaceLch.h + dh
          })
        );
      }
    }
  }
  const primaryOptions = [current.primary, ...lightnessCandidates(current.primary, [0.1, 0.2, 0.3])];
  const backgroundOptions = [
    current.background,
    ...lightnessCandidates(current.background, [0.02, 0.04, 0.06])
  ];

  let best = { roles: current, metrics: currentMetrics };
  for (const surface of surfaceOptions) {
    for (const primary of primaryOptions) {
      for (const background of backgroundOptions) {
        const candidate = { ...current, surface, primary, background };
        if (!contrastAllowed('surface', surface, candidate)) continue;
        if (!contrastAllowed('primary', primary, candidate)) continue;
        if (!contrastAllowed('background', background, candidate)) continue;
        const metrics = pairMetrics(candidate);
        if (
          metrics.riskCount < best.metrics.riskCount ||
          (metrics.riskCount === best.metrics.riskCount &&
            metrics.minDistance > best.metrics.minDistance + 1)
        ) {
          best = { roles: candidate, metrics };
        }
      }
    }
  }
  current = best.roles;
  currentMetrics = best.metrics;

  for (const accent of [current.accent, ...accentCandidates(current.accent)]) {
    if (accent !== current.accent && !contrastAllowed('accent', accent, current)) continue;
    const metrics = pairMetrics({ ...current, accent });
    if (
      metrics.riskCount < currentMetrics.riskCount ||
      (metrics.riskCount === currentMetrics.riskCount &&
        metrics.minDistance > currentMetrics.minDistance + 0.5)
    ) {
      current = { ...current, accent };
      currentMetrics = metrics;
    }
  }

  const changes: CvdRoleChange[] = [];
  for (const role of CVD_ROLE_KEYS) {
    if (current[role].toUpperCase() === roles[role].toUpperCase()) continue;
    changes.push({
      role,
      before: roles[role],
      after: current[role],
      deltaE: round1(deltaE00Hex(roles[role], current[role])),
      hueShift: round1(hueShift(roles[role], current[role]))
    });
  }

  const improved =
    currentMetrics.riskCount < beforeMetrics.riskCount ||
    (currentMetrics.riskCount === beforeMetrics.riskCount &&
      currentMetrics.minDistance > beforeMetrics.minDistance + 6);

  if (!changes.length || !improved) {
    return {
      roles: null,
      beforeRiskCount: beforeMetrics.riskCount,
      afterRiskCount: beforeMetrics.riskCount,
      beforeMin: beforeMetrics.minDistance,
      afterMin: beforeMetrics.minDistance,
      changes: [],
      suggestion:
        '当前风险主要来自背景/表面/主色明度过近，自动调整未能进一步降低风险；建议手动拉开明度差，或重新生成方案并使用图案/标签辅助区分。'
    };
  }

  return {
    roles: current,
    beforeRiskCount: beforeMetrics.riskCount,
    afterRiskCount: currentMetrics.riskCount,
    beforeMin: beforeMetrics.minDistance,
    afterMin: currentMetrics.minDistance,
    changes,
    suggestion: ''
  };
}