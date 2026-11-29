import { clamp, hexToRgb, normalizeHex, oklabToRgb, rgbToOklab } from './color';
import { extractPaletteFromCanvas } from './extract';

export interface TransferMapping {
  fromHex: string;
  toHex: string;
}

type OklabColor = { l: number; a: number; b: number };

// 只迁移 35% 的色度偏移，保留原图明暗与色彩层次的细微变化，避免整图被压成目标色的纯色块。
const CHROMA_SHIFT = 0.35;

const toOklab = (hex: string): OklabColor => rgbToOklab(hexToRgb(hex) ?? { r: 0, g: 0, b: 0 });

const normalizeList = (hexes: string[]): string[] => {
  const normalized: string[] = [];
  for (const hex of hexes) {
    const value = normalizeHex(hex);
    if (value) normalized.push(value);
  }
  return normalized;
};

const sortByLightness = (hexes: string[]): { hex: string; lab: OklabColor }[] =>
  hexes
    .map((hex) => ({ hex, lab: toOklab(hex) }))
    .sort((a, b) => a.lab.l - b.lab.l);

export function extractHexPalette(canvas: HTMLCanvasElement, maxColors = 6): string[] {
  return extractPaletteFromCanvas(canvas, { maxColors }).map((color) => color.hex);
}

export function buildPaletteMapping(sourceHexes: string[], targetHexes: string[]): TransferMapping[] {
  const sources = sortByLightness(normalizeList(sourceHexes));
  const targets = sortByLightness(normalizeList(targetHexes));
  if (!sources.length || !targets.length) return [];

  return sources.map((source, index) => {
    const targetIndex =
      sources.length === 1 ? 0 : Math.round((index * (targets.length - 1)) / (sources.length - 1));
    return { fromHex: source.hex, toHex: targets[targetIndex].hex };
  });
}

export function transferImageData(
  image: ImageData,
  sourceHexes: string[],
  targetHexes: string[]
): ImageData {
  const mapping = buildPaletteMapping(sourceHexes, targetHexes);
  if (!mapping.length) {
    return new ImageData(new Uint8ClampedArray(image.data), image.width, image.height);
  }

  const pairs = mapping.map((entry) => ({ source: toOklab(entry.fromHex), target: toOklab(entry.toHex) }));
  const output = new ImageData(new Uint8ClampedArray(image.data), image.width, image.height);
  const data = output.data;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;

    const pixel = rgbToOklab({ r: data[i], g: data[i + 1], b: data[i + 2] });
    let nearest = pairs[0];
    let nearestDistance = Infinity;
    for (const pair of pairs) {
      const distance = Math.hypot(
        pixel.l - pair.source.l,
        pixel.a - pair.source.a,
        pixel.b - pair.source.b
      );
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = pair;
      }
    }

    const mapped = oklabToRgb({
      l: clamp(nearest.target.l + (pixel.l - nearest.source.l), 0, 1),
      a: nearest.target.a + (pixel.a - nearest.source.a) * CHROMA_SHIFT,
      b: nearest.target.b + (pixel.b - nearest.source.b) * CHROMA_SHIFT
    });

    data[i] = mapped.r;
    data[i + 1] = mapped.g;
    data[i + 2] = mapped.b;
  }

  return output;
}