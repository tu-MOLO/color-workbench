import type { PaintingBoard } from './types';
import { aggregateBoard, boardFingerprint } from './board';
import { contrastHex } from './contrast';
import { hexToRgb, rgbToCmyk, rgbToHsl, rgbToOklch } from './color';

export type BoardCardTemplate = 'grid' | 'single' | 'photo';

export const BOARD_CARD_LABELS: Record<BoardCardTemplate, string> = {
  grid: '网格 · 带名称与标签',
  single: '单列 · 色卡清单',
  photo: '带参考图 · 左侧原图'
};

const FONT = '"Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
const MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';
const PAPER = '#F6F3EE';
const INK = '#1D1B18';
const MUTED_INK = '#746D63';

const foregroundFor = (hex: string): string =>
  contrastHex(hex, '#FFFFFF') >= contrastHex(hex, '#000000') ? '#FFFFFF' : '#111111';

export function boardToJson(board: PaintingBoard): string {
  return JSON.stringify(
    {
      $schema: 'color-workbench/board@2',
      name: board.name,
      fingerprint: boardFingerprint(board),
      moodNote: board.moodNote,
      aggregate: aggregateBoard(board),
      colors: board.colors.map((color) => {
        const rgb = hexToRgb(color.hex)!;
        return {
          hex: color.hex,
          name: color.name,
          tags: color.tags,
          note: color.note ?? '',
          locked: !!color.locked,
          groupIds: board.groups.filter((group) => group.colorIds.includes(color.id)).map((group) => group.id),
          source: color.source ?? null,
          rgb,
          hsl: rgbToHsl(rgb),
          cmyk: rgbToCmyk(rgb),
          oklch: rgbToOklch(rgb)
        };
      }),
      groups: board.groups,
      createdAt: new Date(board.createdAt).toISOString(),
      updatedAt: new Date(board.updatedAt).toISOString(),
      exportedAt: new Date().toISOString()
    },
    null,
    2
  );
}

const csvCell = (value: string | number | boolean | undefined): string => {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function boardToCsv(board: PaintingBoard): string {
  const groupNameOf = (colorId: string) =>
    board.groups
      .filter((group) => group.colorIds.includes(colorId))
      .map((group) => group.name)
      .join(' / ');
  const header = ['序号', 'HEX', '名称', '标签', '备注', '锁定', '分组'];
  const rows = board.colors.map((color, index) => [
    index + 1,
    color.hex,
    color.name,
    color.tags.join(' / '),
    color.note ?? '',
    color.locked ? '是' : '否',
    groupNameOf(color.id)
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
}

function utf16be(text: string): Uint8Array {
  const codeUnits = Array.from(text);
  const buffer = new Uint8Array(codeUnits.length * 2);
  for (let index = 0; index < codeUnits.length; index++) {
    const code = codeUnits[index].charCodeAt(0);
    buffer[index * 2] = (code >> 8) & 0xff;
    buffer[index * 2 + 1] = code & 0xff;
  }
  return buffer;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const result = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function boardToAse(board: PaintingBoard): Blob {
  const entries = board.colors.map((color) => {
    const rgb = hexToRgb(color.hex) ?? { r: 0, g: 0, b: 0 };
    const name = (color.name || color.hex).slice(0, 60);
    const nameBytes = utf16be(`${name}\0`);
    const nameLength = nameBytes.length / 2;
    const contentLength = 2 + nameBytes.length + 4 + 12 + 2;
    const block = new Uint8Array(6 + contentLength);
    const view = new DataView(block.buffer);
    let offset = 0;
    view.setUint16(offset, 0x0001, false); offset += 2;
    view.setUint32(offset, contentLength, false); offset += 4;
    view.setUint16(offset, nameLength, false); offset += 2;
    block.set(nameBytes, offset); offset += nameBytes.length;
    block.set([0x52, 0x47, 0x42, 0x20], offset); offset += 4;
    view.setFloat32(offset, rgb.r / 255, false); offset += 4;
    view.setFloat32(offset, rgb.g / 255, false); offset += 4;
    view.setFloat32(offset, rgb.b / 255, false); offset += 4;
    view.setUint16(offset, 0, false);
    return block;
  });
  const header = new Uint8Array(12);
  const view = new DataView(header.buffer);
  header.set([0x41, 0x53, 0x45, 0x46], 0);
  view.setUint16(4, 1, false);
  view.setUint16(6, 0, false);
  view.setUint32(8, entries.length, false);
  return new Blob([toArrayBuffer(concatBytes([header, ...entries]))], { type: 'application/octet-stream' });
}

export function boardToProcreate(board: PaintingBoard): string {
  return JSON.stringify(
    [
      {
        name: board.name,
        colors: board.colors.map((color) => color.hex),
        // Procreate 只读取 name/colors；附带的 colorNames 保留用户命名，供其他工具与备份读取。
        colorNames: board.colors.map((color) => color.name)
      }
    ],
    null,
    2
  );
}

export function boardToAco(board: PaintingBoard): Blob {
  const count = board.colors.length;
  const colorParts: Uint8Array[] = [];
  for (const color of board.colors) {
    const rgb = hexToRgb(color.hex) ?? { r: 0, g: 0, b: 0 };
    const part = new Uint8Array(10);
    const view = new DataView(part.buffer);
    view.setUint16(0, 0, false);
    view.setUint16(2, Math.round((rgb.r / 255) * 65535), false);
    view.setUint16(4, Math.round((rgb.g / 255) * 65535), false);
    view.setUint16(6, Math.round((rgb.b / 255) * 65535), false);
    view.setUint16(8, 0, false);
    colorParts.push(part);
  }
  const nameParts: Uint8Array[] = [];
  for (const color of board.colors) {
    const name = (color.name || color.hex).slice(0, 60);
    const nameBytes = utf16be(`${name}\0`);
    const length = new Uint8Array(4);
    new DataView(length.buffer).setUint32(0, nameBytes.length / 2, false);
    nameParts.push(concatBytes([length, nameBytes]));
  }
  const header = new Uint8Array(4);
  const headerView = new DataView(header.buffer);
  headerView.setUint16(0, 2, false);
  headerView.setUint16(2, count, false);
  return new Blob([toArrayBuffer(concatBytes([header, ...colorParts, ...nameParts]))], {
    type: 'application/octet-stream'
  });
}

interface CardOptions {
  template: BoardCardTemplate;
  title?: string;
  showValues?: boolean;
  scale?: number;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
): void {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  bitmap: ImageBitmap,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const scale = Math.max(w / bitmap.width, h / bitmap.height);
  const dw = bitmap.width * scale;
  const dh = bitmap.height * scale;
  ctx.drawImage(bitmap, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  size: number,
  weight = '700',
  family = FONT
): number {
  let current = size;
  while (current > 10) {
    ctx.font = `${weight} ${current}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) return current;
    current -= 2;
  }
  return current;
}

function gridDims(board: PaintingBoard): { width: number; height: number; cols: number; rowHeight: number } {
  const count = Math.max(1, board.colors.length);
  const cols = count <= 4 ? 2 : count <= 9 ? 3 : 4;
  const rows = Math.ceil(count / cols);
  const rowHeight = 270;
  const width = 1600;
  const height = 200 + rows * rowHeight + 100;
  return { width, height, cols, rowHeight };
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  board: PaintingBoard,
  options: { width: number; height: number; cols: number; rowHeight: number; title: string; showValues: boolean }
): void {
  const { width, height, cols, rowHeight, title, showValues } = options;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = INK;
  ctx.textBaseline = 'top';
  const titleSize = fitFont(ctx, title, width - 160, 62);
  ctx.font = `700 ${titleSize}px ${FONT}`;
  ctx.fillText(title, 80, 66);

  ctx.font = `400 18px ${FONT}`;
  ctx.fillStyle = MUTED_INK;
  ctx.fillText(
    `${board.colors.length} 个颜色 · ${board.groups.length} 个色组 · ${new Date().toLocaleDateString('zh-CN')}`,
    80,
    66 + titleSize + 16
  );

  const pad = 80;
  const gap = 24;
  const cellWidth = (width - pad * 2 - gap * (cols - 1)) / cols;
  const top = 198;

  board.colors.forEach((color, index) => {
    const column = index % cols;
    const row = Math.floor(index / cols);
    const x = pad + column * (cellWidth + gap);
    const y = top + row * rowHeight;
    const ink = foregroundFor(color.hex);

    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    roundRect(ctx, x, y + 4, cellWidth, 176, 16);
    ctx.fill();

    ctx.fillStyle = color.hex;
    roundRect(ctx, x, y, cellWidth, 176, 16);
    ctx.fill();

    ctx.fillStyle = ink;
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText(String(index + 1).padStart(2, '0'), x + 16, y + 14);

    if (color.locked) {
      ctx.font = `700 12px ${FONT}`;
      const label = '已锁定';
      const labelWidth = ctx.measureText(label).width + 20;
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      roundRect(ctx, x + cellWidth - labelWidth - 14, y + 12, labelWidth, 24, 12);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(label, x + cellWidth - labelWidth - 4, y + 18);
    }

    ctx.fillStyle = INK;
    ctx.font = `600 20px ${FONT}`;
    const nameSize = fitFont(ctx, color.name, cellWidth - 12, 20, '600');
    ctx.font = `600 ${nameSize}px ${FONT}`;
    ctx.fillText(color.name, x, y + 194);

    if (showValues) {
      ctx.fillStyle = MUTED_INK;
      ctx.font = `400 15px ${MONO}`;
      ctx.fillText(color.hex, x, y + 222);
    }

    ctx.fillStyle = MUTED_INK;
    ctx.font = `400 13px ${FONT}`;
    const tags = color.tags.join(' · ') || board.groups
      .filter((group) => group.colorIds.includes(color.id))
      .map((group) => group.name)
      .join(' · ');
    if (tags) ctx.fillText(tags.length > 30 ? `${tags.slice(0, 30)}…` : tags, x, y + 246);
  });

  ctx.fillStyle = MUTED_INK;
  ctx.font = `400 14px ${FONT}`;
  ctx.fillText('配色工作台 · 绘画模式 · 本地生成 · 未上传任何图片', pad, height - 58);
}

function singleDims(board: PaintingBoard): { width: number; height: number; rowHeight: number } {
  const count = Math.max(1, board.colors.length);
  const rowHeight = 112;
  return { width: 1200, height: 180 + count * rowHeight + 110, rowHeight };
}

function drawSingle(
  ctx: CanvasRenderingContext2D,
  board: PaintingBoard,
  options: { width: number; height: number; rowHeight: number; title: string; showValues: boolean }
): void {
  const { width, height, rowHeight, title, showValues } = options;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = INK;
  ctx.textBaseline = 'top';
  const titleSize = fitFont(ctx, title, width - 160, 56);
  ctx.font = `700 ${titleSize}px ${FONT}`;
  ctx.fillText(title, 80, 62);

  ctx.fillStyle = MUTED_INK;
  ctx.font = `400 17px ${FONT}`;
  ctx.fillText(`${board.colors.length} 个颜色 · 色板卡 · ${new Date().toLocaleDateString('zh-CN')}`, 80, 62 + titleSize + 14);

  const top = 176;
  board.colors.forEach((color, index) => {
    const y = top + index * rowHeight;
    const groupName = board.groups
      .filter((group) => group.colorIds.includes(color.id))
      .map((group) => group.name)
      .join(' / ');

    ctx.fillStyle = color.hex;
    roundRect(ctx, 80, y, 112, rowHeight - 20, 14);
    ctx.fill();

    ctx.fillStyle = INK;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText(`${String(index + 1).padStart(2, '0')}  ${color.name}`, 220, y + 10);

    ctx.fillStyle = MUTED_INK;
    ctx.font = `400 15px ${MONO}`;
    if (showValues) ctx.fillText(color.hex, 220, y + 44);

    ctx.font = `400 13px ${FONT}`;
    const tags = [groupName, ...color.tags].filter(Boolean).join(' · ');
    if (tags) ctx.fillText(tags.length > 64 ? `${tags.slice(0, 64)}…` : tags, 220, y + 70);

    if (color.locked) {
      ctx.fillStyle = MUTED_INK;
      ctx.font = `600 13px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText('锁定', width - 80, y + 12);
      ctx.textAlign = 'left';
    }

    ctx.fillStyle = 'rgba(0,0,0,0.07)';
    ctx.fillRect(80, y + rowHeight - 12, width - 160, 1);
  });

  ctx.fillStyle = MUTED_INK;
  ctx.font = `400 14px ${FONT}`;
  ctx.fillText('配色工作台 · 绘画模式 · 保留用户命名与标签', 80, height - 54);
}

function photoDims(): { width: number; height: number } {
  return { width: 1600, height: 1200 };
}

function drawPhoto(
  ctx: CanvasRenderingContext2D,
  board: PaintingBoard,
  options: { width: number; height: number; title: string; showValues: boolean },
  bitmap?: ImageBitmap
): void {
  const { width, height, title, showValues } = options;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  const photoWidth = 760;
  if (bitmap) {
    drawCover(ctx, bitmap, 0, 0, photoWidth, height);
  } else {
    const fallback = board.colors.slice(0, 5).map((color) => color.hex);
    const gradient = ctx.createLinearGradient(0, 0, photoWidth, height);
    fallback.forEach((hex, index) => gradient.addColorStop(index / Math.max(1, fallback.length - 1), hex));
    ctx.fillStyle = fallback.length ? gradient : '#D9D2C6';
    ctx.fillRect(0, 0, photoWidth, height);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, 0, photoWidth, height);
  }

  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(0, height - 88, photoWidth, 88);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `400 14px ${FONT}`;
  ctx.textBaseline = 'top';
  ctx.fillText('参考图仅本地处理 · 不含 EXIF / GPS', 36, height - 54);

  const left = photoWidth + 56;
  const rightWidth = width - left - 64;
  ctx.fillStyle = INK;
  const titleSize = fitFont(ctx, title, rightWidth, 48);
  ctx.font = `700 ${titleSize}px ${FONT}`;
  ctx.fillText(title, left, 66);

  ctx.fillStyle = MUTED_INK;
  ctx.font = `400 16px ${FONT}`;
  ctx.fillText(`${board.colors.length} 个颜色 · ${board.groups.length} 个色组`, left, 66 + titleSize + 14);

  const count = Math.max(1, board.colors.length);
  const top = 186;
  const rowHeight = Math.min(96, (height - top - 90) / count);
  board.colors.forEach((color, index) => {
    const y = top + index * rowHeight;
    const swatch = Math.min(70, rowHeight - 12);
    ctx.fillStyle = color.hex;
    roundRect(ctx, left, y, swatch, swatch, 12);
    ctx.fill();

    ctx.fillStyle = INK;
    ctx.font = `600 19px ${FONT}`;
    const name = color.name.length > 18 ? `${color.name.slice(0, 18)}…` : color.name;
    ctx.fillText(name, left + swatch + 16, y + 2);

    ctx.fillStyle = MUTED_INK;
    ctx.font = `400 13px ${MONO}`;
    if (showValues) ctx.fillText(color.hex, left + swatch + 16, y + 28);

    ctx.font = `400 12px ${FONT}`;
    const tags = color.tags.join(' · ');
    if (tags) ctx.fillText(tags.length > 26 ? `${tags.slice(0, 26)}…` : tags, left + swatch + 16, y + 48);

    if (color.locked) {
      ctx.fillStyle = MUTED_INK;
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText('锁定', width - 64, y + 4);
      ctx.textAlign = 'left';
    }
  });
}

export async function renderBoardCard(
  board: PaintingBoard,
  options: CardOptions,
  bitmap?: ImageBitmap
): Promise<Blob> {
  const scale = options.scale ?? 2;
  const title = options.title?.trim() || board.name;
  const showValues = options.showValues ?? true;
  const template = options.template;

  let width = 0;
  let height = 0;
  if (template === 'grid') {
    const dims = gridDims(board);
    width = dims.width;
    height = dims.height;
  } else if (template === 'single') {
    const dims = singleDims(board);
    width = dims.width;
    height = dims.height;
  } else {
    const dims = photoDims();
    width = dims.width;
    height = dims.height;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 不可用');
  ctx.scale(scale, scale);

  if (template === 'grid') {
    const dims = gridDims(board);
    drawGrid(ctx, board, { ...dims, title, showValues });
  } else if (template === 'single') {
    const dims = singleDims(board);
    drawSingle(ctx, board, { ...dims, title, showValues });
  } else {
    const dims = photoDims();
    drawPhoto(ctx, board, { ...dims, title, showValues }, bitmap);
  }

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('PNG 编码失败'));
    }, 'image/png');
  });
}