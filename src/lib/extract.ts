import type { ExtractedColor } from './types';
import { rgbToHex, rgbToOklab, deltaE00, rgbToLab, round } from './color';

export interface ExtractOptions {
  maxColors?: number;
  analysisSize?: number;
  boxes?: number;
}

interface Bucket {
  r: number;
  g: number;
  b: number;
  count: number;
}

export async function fileToBitmap(file: File): Promise<ImageBitmap> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    } catch {
      /* fall through */
    }
  }
  return await new Promise<ImageBitmap>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas 不可用'));
        return;
      }
      ctx.drawImage(img, 0, 0);
      createImageBitmap(canvas).then(resolve).catch(reject);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('图片解码失败'));
    };
    img.src = url;
  });
}

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  return canvas;
}

export function drawToCanvas(bitmap: ImageBitmap, maxEdge = 1280): HTMLCanvasElement {
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = makeCanvas(round(bitmap.width * scale), round(bitmap.height * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 不可用');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function medianCut(buckets: Bucket[], targetBoxes: number): Bucket[][] {
  if (!buckets.length) return [];
  const boxes: Bucket[][] = [buckets.slice()];
  while (boxes.length < targetBoxes) {
    let bestIndex = -1;
    let bestScore = -1;
    boxes.forEach((box, index) => {
      if (box.length < 2) return;
      const ranges = [0, 1, 2].map((ch) => {
        let min = Infinity;
        let max = -Infinity;
        for (const bucket of box) {
          const v = ch === 0 ? bucket.r : ch === 1 ? bucket.g : bucket.b;
          if (v < min) min = v;
          if (v > max) max = v;
        }
        return max - min;
      });
      const count = box.reduce((sum, b) => sum + b.count, 0);
      const score = Math.max(...ranges) * Math.sqrt(count);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    });
    if (bestIndex < 0) break;
    const box = boxes[bestIndex];
    const ranges = [0, 1, 2].map((ch) => {
      let min = Infinity;
      let max = -Infinity;
      for (const bucket of box) {
        const v = ch === 0 ? bucket.r : ch === 1 ? bucket.g : bucket.b;
        if (v < min) min = v;
        if (v > max) max = v;
      }
      return max - min;
    });
    const channel = ranges.indexOf(Math.max(...ranges));
    const sorted = box.slice().sort((a, b) => {
      const av = channel === 0 ? a.r : channel === 1 ? a.g : a.b;
      const bv = channel === 0 ? b.r : channel === 1 ? b.g : b.b;
      return av - bv;
    });
    const total = sorted.reduce((sum, b) => sum + b.count, 0);
    let acc = 0;
    let split = 1;
    for (let i = 0; i < sorted.length - 1; i++) {
      acc += sorted[i].count;
      if (acc >= total / 2) {
        split = i + 1;
        break;
      }
    }
    boxes.splice(bestIndex, 1, sorted.slice(0, split), sorted.slice(split));
  }
  return boxes.filter((box) => box.length > 0);
}

function averageColor(buckets: Bucket[]): Bucket {
  let r = 0, g = 0, b = 0, count = 0;
  for (const bucket of buckets) {
    r += bucket.r * bucket.count;
    g += bucket.g * bucket.count;
    b += bucket.b * bucket.count;
    count += bucket.count;
  }
  return { r: r / count, g: g / count, b: b / count, count };
}

function kMeans(buckets: Bucket[], boxes: number, iterations = 8): Bucket[] {
  if (buckets.length <= boxes) return buckets;
  const total = buckets.reduce((sum, b) => sum + b.count, 0);
  let step = Math.max(1, Math.floor(buckets.length / boxes));
  let centroids = buckets.filter((_, i) => i % step === 0).slice(0, boxes).map((b) => ({ ...b }));
  if (centroids.length < boxes) {
    centroids = buckets.slice(0, boxes).map((b) => ({ ...b }));
  }
  const sorted = buckets.slice().sort((a, b) => b.count - a.count);
  centroids = sorted.slice(0, boxes).map((b) => ({ ...b }));

  for (let iteration = 0; iteration < iterations; iteration++) {
    const groups: Bucket[][] = centroids.map(() => []);
    for (const bucket of buckets) {
      let best = 0;
      let bestDist = Infinity;
      const rgb = { r: bucket.r, g: bucket.g, b: bucket.b };
      const lab = rgbToOklab(rgb);
      for (let i = 0; i < centroids.length; i++) {
        const c = rgbToOklab({ r: centroids[i].r, g: centroids[i].g, b: centroids[i].b });
        const dist = Math.hypot(lab.l - c.l, lab.a - c.a, lab.b - c.b);
        if (dist < bestDist) {
          bestDist = dist;
          best = i;
        }
      }
      groups[best].push(bucket);
    }
    let changed = false;
    centroids = groups.map((group, index) => {
      if (!group.length) return centroids[index];
      const avg = averageColor(group);
      if (Math.abs(avg.r - centroids[index].r) > 0.5) changed = true;
      return avg;
    });
    if (!changed && iteration > 2) break;
  }
  return centroids;
}

export function extractPaletteFromCanvas(canvas: HTMLCanvasElement, options: ExtractOptions = {}): ExtractedColor[] {
  const maxColors = options.maxColors ?? 6;
  const boxCount = options.boxes ?? 12;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

  const map = new Map<number, Bucket>();
  let total = 0;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 8) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const entry = map.get(key);
    if (entry) {
      entry.r += r;
      entry.g += g;
      entry.b += b;
      entry.count += 1;
    } else {
      map.set(key, { r, g, b, count: 1 });
    }
    total += 1;
  }
  if (!total) return [];

  const buckets: Bucket[] = Array.from(map.values()).map((bucket) => ({
    r: bucket.r / bucket.count,
    g: bucket.g / bucket.count,
    b: bucket.b / bucket.count,
    count: bucket.count
  }));

  const boxes = medianCut(buckets, Math.min(boxCount, buckets.length));
  const refined = kMeans(boxes.map((box) => averageColor(box)), Math.min(boxCount, boxes.length));

  const merged: Bucket[] = [];
  for (const candidate of refined.sort((a, b) => b.count - a.count)) {
    let shouldMerge = false;
    for (const existing of merged) {
      const dist = deltaE00(
        rgbToLab({ r: candidate.r, g: candidate.g, b: candidate.b }),
        rgbToLab({ r: existing.r, g: existing.g, b: existing.b })
      );
      if (dist < 6) {
        const totalCount = existing.count + candidate.count;
        existing.r = (existing.r * existing.count + candidate.r * candidate.count) / totalCount;
        existing.g = (existing.g * existing.count + candidate.g * candidate.count) / totalCount;
        existing.b = (existing.b * existing.count + candidate.b * candidate.count) / totalCount;
        existing.count = totalCount;
        shouldMerge = true;
        break;
      }
    }
    if (!shouldMerge) merged.push({ ...candidate });
  }

  return merged
    .slice(0, maxColors)
    .map((bucket) => ({
      hex: rgbToHex({ r: round(bucket.r), g: round(bucket.g), b: round(bucket.b) }),
      count: bucket.count,
      ratio: Math.round((bucket.count / total) * 1000) / 10
    }));
}

export async function extractPalette(file: File, options: ExtractOptions = {}): Promise<ExtractedColor[]> {
  const bitmap = await fileToBitmap(file);
  const canvas = drawToCanvas(bitmap, options.analysisSize ?? 1280);
  return extractPaletteFromCanvas(canvas, options);
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('图片编码失败'));
    }, type, quality);
  });
}

export interface CompressedImage {
  blob: Blob;
  thumb: Blob;
  width: number;
  height: number;
  mime: string;
}

export async function compressImage(file: File, maxEdge = 1600, quality = 0.82): Promise<CompressedImage> {
  const bitmap = await fileToBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, round(bitmap.width * scale));
  const height = Math.max(1, round(bitmap.height * scale));
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 不可用');
  ctx.drawImage(bitmap, 0, 0, width, height);

  let blob: Blob;
  let mime = 'image/webp';
  try {
    blob = await canvasToBlob(canvas, 'image/webp', quality);
    if (blob.type !== 'image/webp') throw new Error('WebP 不支持');
  } catch {
    mime = 'image/jpeg';
    blob = await canvasToBlob(canvas, 'image/jpeg', 0.85);
  }

  const thumbScale = Math.min(1, 320 / Math.max(width, height));
  const thumbCanvas = makeCanvas(Math.max(1, round(width * thumbScale)), Math.max(1, round(height * thumbScale)));
  const thumbCtx = thumbCanvas.getContext('2d');
  if (!thumbCtx) throw new Error('Canvas 不可用');
  thumbCtx.drawImage(bitmap, 0, 0, thumbCanvas.width, thumbCanvas.height);
  let thumb: Blob;
  try {
    thumb = await canvasToBlob(thumbCanvas, 'image/webp', 0.72);
  } catch {
    thumb = await canvasToBlob(thumbCanvas, 'image/jpeg', 0.75);
  }

  return { blob, thumb, width, height, mime };
}
export async function makeThumbnail(
  blob: Blob,
  maxEdge = 320
): Promise<{ thumb: Blob; width: number; height: number }> {
  const file = blob instanceof File
    ? blob
    : new File([blob], 'imported-image', { type: blob.type || 'image/png' });
  const bitmap = await fileToBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const thumbCanvas = makeCanvas(
    Math.max(1, round(bitmap.width * scale)),
    Math.max(1, round(bitmap.height * scale))
  );
  const ctx = thumbCanvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 不可用');
  ctx.drawImage(bitmap, 0, 0, thumbCanvas.width, thumbCanvas.height);
  let thumb: Blob;
  try {
    thumb = await canvasToBlob(thumbCanvas, 'image/webp', 0.72);
  } catch {
    thumb = await canvasToBlob(thumbCanvas, 'image/jpeg', 0.75);
  }
  return { thumb, width: bitmap.width, height: bitmap.height };
}