import type { OKLCH, SchemeColor } from './types';
import { hexToRgb, oklchToHex, rgbToOklab, rgbToOklch } from './color';
import { CVD_SIMULATION_TYPES, oklabDistance, simulateRgb } from './cvd';

export interface SchemeColorFix {
  id: string;
  role: string;
  from: string;
  to: string;
  deltaE: number;
}

export interface SchemeRepairResult {
  colors: SchemeColor[];
  changes: SchemeColorFix[];
  before: number;
  after: number;
}

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
const LIGHTNESS_STEPS = [0.06, -0.06, 0.12, -0.12];
const HUE_STEPS = [10, -10, 20, -20];
const CHROMA_STEPS = [-0.04, -0.08];
const DEFAULT_MAX_STEPS = 6;

const clampLightness = (l: number) => Math.min(0.97, Math.max(0.05, l));
const round1 = (v: number) => Math.round(v * 10) / 10;

function deltaEOf(fromHex: string, toHex: string): number {
  const from = hexToRgb(fromHex);
  const to = hexToRgb(toHex);
  if (!from || !to) return 0;
  return round1(oklabDistance(from, to));
}

type Oklab = { l: number; a: number; b: number };

/** 风险组数：所有唯一 HEX 颜色对在四种色盲视角下难以区分的 (颜色对, 类型) 计数。 */
function riskScore(hexes: string[]): number {
  const unique = Array.from(new Set(hexes.filter((hex) => HEX_RE.test(hex))));
  if (unique.length < 2) return 0;

  const simulated = unique.map((hex) => {
    const rgb = hexToRgb(hex);
    if (!rgb) return null;
    return CVD_SIMULATION_TYPES.map<Oklab>((type) => rgbToOklab(simulateRgb(rgb, type)));
  });

  let count = 0;
  for (let i = 0; i < unique.length; i++) {
    const a = simulated[i];
    if (!a) continue;
    for (let j = i + 1; j < unique.length; j++) {
      const b = simulated[j];
      if (!b) continue;
      for (let k = 0; k < CVD_SIMULATION_TYPES.length; k++) {
        const labA = a[k];
        const labB = b[k];
        const distance = Math.hypot(labA.l - labB.l, labA.a - labB.a, labA.b - labB.b) * 100;
        if (distance < 18 || Math.abs(labA.l - labB.l) < 0.08) count += 1;
      }
    }
  }
  return count;
}

type Candidate = { hex: string; deltaE: number };

function buildCandidates(hex: string): Candidate[] {
  const rgb = hexToRgb(hex);
  if (!rgb) return [];
  const base = rgbToOklch(rgb);
  const variants: OKLCH[] = LIGHTNESS_STEPS.map((dl) => ({
    l: clampLightness(base.l + dl),
    c: base.c,
    h: base.h
  }));
  for (const dh of HUE_STEPS) {
    for (const dl of LIGHTNESS_STEPS) {
      variants.push({ l: clampLightness(base.l + dl), c: base.c, h: (base.h + dh + 360) % 360 });
    }
  }
  for (const dc of CHROMA_STEPS) {
    for (const dl of LIGHTNESS_STEPS) {
      variants.push({ l: clampLightness(base.l + dl), c: Math.max(0.02, base.c + dc), h: base.h });
    }
  }

  const seen = new Set<string>([hex.toUpperCase()]);
  const candidates: Candidate[] = [];
  for (const variant of variants) {
    const candidateHex = oklchToHex(variant);
    if (seen.has(candidateHex)) continue;
    seen.add(candidateHex);
    candidates.push({ hex: candidateHex, deltaE: deltaEOf(hex, candidateHex) });
  }
  return candidates;
}

export function repairCvdRisks(colors: SchemeColor[], options?: { maxSteps?: number }): SchemeRepairResult {
  const before = riskScore(colors.map((color) => color.hex));
  const maxSteps = Math.max(1, Math.floor(options?.maxSteps ?? DEFAULT_MAX_STEPS));

  const originalById = new Map<string, string>();
  const latestById = new Map<string, string>();
  let current = colors;
  let score = before;
  let spentDeltaE = 0;

  for (let step = 0; step < maxSteps; step++) {
    let best: { index: number; hex: string; score: number; total: number } | null = null;

    for (let index = 0; index < current.length; index++) {
      const color = current[index];
      if (color.locked || !HEX_RE.test(color.hex)) continue;
      for (const candidate of buildCandidates(color.hex)) {
        const trial = current.map((item, i) => (i === index ? { ...item, hex: candidate.hex } : item));
        const trialScore = riskScore(trial.map((item) => item.hex));
        const total = spentDeltaE + candidate.deltaE;
        if (!best || trialScore < best.score || (trialScore === best.score && total < best.total)) {
          best = { index, hex: candidate.hex, score: trialScore, total };
        }
      }
    }

    if (!best || best.score >= score) break;

    const target = current[best.index];
    if (!originalById.has(target.id)) originalById.set(target.id, target.hex);
    latestById.set(target.id, best.hex);
    current = current.map((item, i) => (i === best.index ? { ...item, hex: best.hex } : item));
    score = best.score;
    spentDeltaE = best.total;
  }

  if (!latestById.size) return { colors, changes: [], before, after: before };

  const changes: SchemeColorFix[] = [];
  const repairedColors = colors.map((color) => {
    const nextHex = latestById.get(color.id);
    if (!nextHex || nextHex === color.hex) return color;
    const from = originalById.get(color.id) ?? color.hex;
    changes.push({ id: color.id, role: color.role, from, to: nextHex, deltaE: deltaEOf(from, nextHex) });
    return { ...color, hex: nextHex };
  });

  if (!changes.length) return { colors, changes: [], before, after: before };
  return { colors: repairedColors, changes, before, after: score };
}