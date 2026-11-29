import type { Palette, PaletteRole } from './types';
import { PALETTE_ROLES, ROLE_LABELS } from './types';
import { contrastHex, evaluateContrast } from './contrast';
import { detectCvdRisks, simulateHex, CVD_SIMULATION_TYPES } from './cvd';
import { hexToRgb, rgbToHsl, rgbToCmyk, formatHsl, formatCmyk, formatRgb, rgbToOklch, formatOklch } from './color';
import { CVD_LABELS } from './types';

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadText(text: string, filename: string, mime = 'text/plain'): void {
  downloadBlob(new Blob([text], { type: `${mime};charset=utf-8` }), filename);
}

const foregroundFor = (hex: string): string => {
  return contrastHex(hex, '#FFFFFF') >= contrastHex(hex, '#000000') ? '#FFFFFF' : '#000000';
};

export function paletteToCss(palette: Palette): string {
  const lines = PALETTE_ROLES.map((role) => `  --color-${role}: ${palette.roles[role]};`);
  lines.push(`  --color-primary-contrast: ${foregroundFor(palette.roles.primary)};`);
  lines.push(`  --color-accent-contrast: ${foregroundFor(palette.roles.accent)};`);
  return `/* ${palette.name} · 配色工作台导出 · WCAG ${contrastSummaryLine(palette)} */\n:root {\n${lines.join('\n')}\n}`;
}

export function paletteToTailwind(palette: Palette): string {
  return `/** ${palette.name} · 配色工作台导出 */
/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      colors: {
        background: '${palette.roles.background}',
        surface: '${palette.roles.surface}',
        text: '${palette.roles.text}',
        primary: { DEFAULT: '${palette.roles.primary}', foreground: '${foregroundFor(palette.roles.primary)}' },
        accent: { DEFAULT: '${palette.roles.accent}', foreground: '${foregroundFor(palette.roles.accent)}' }
      }
    }
  }
};`;
}

export function paletteToJson(palette: Palette): string {
  const contrast: Record<string, number> = {};
  for (const fg of ['text', 'primary', 'accent'] as PaletteRole[]) {
    for (const bg of ['background', 'surface'] as PaletteRole[]) {
      contrast[`${fg}-on-${bg}`] = Math.round(contrastHex(palette.roles[fg], palette.roles[bg]) * 100) / 100;
    }
  }
  const colors: Record<string, unknown> = {};
  for (const role of PALETTE_ROLES) {
    const rgb = hexToRgb(palette.roles[role])!;
    colors[role] = {
      hex: palette.roles[role],
      rgb: formatRgb(rgb),
      hsl: formatHsl(rgbToHsl(rgb)),
      cmyk: formatCmyk(rgbToCmyk(rgb)),
      oklch: formatOklch(rgbToOklch(rgb))
    };
  }
  return JSON.stringify(
    {
      $schema: 'color-workbench/palette@1',
      name: palette.name,
      harmony: palette.harmony,
      sourceColor: palette.sourceColor,
      roles: palette.roles,
      colors,
      contrast,
      meta: palette.meta ?? {},
      wcag: '2.1',
      createdAt: new Date().toISOString()
    },
    null,
    2
  );
}

function contrastSummaryLine(palette: Palette): string {
  const results = [
    ['text/background', contrastHex(palette.roles.text, palette.roles.background)],
    ['text/surface', contrastHex(palette.roles.text, palette.roles.surface)],
    ['primary/background', contrastHex(palette.roles.primary, palette.roles.background)],
    ['accent/background', contrastHex(palette.roles.accent, palette.roles.background)]
  ] as const;
  const worst = Math.min(...results.map((r) => r[1]));
  return `最低对比度 ${worst.toFixed(2)}:1`;
}

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] ?? ch));

export function paletteToHtmlReport(palette: Palette): string {
  const fgRoles: PaletteRole[] = ['text', 'primary', 'accent'];
  const bgRoles: PaletteRole[] = ['background', 'surface'];
  const rows: string[] = [];
  for (const fg of fgRoles) {
    for (const bg of bgRoles) {
      const result = evaluateContrast(palette.roles[fg], palette.roles[bg], fg === 'text' ? false : false);
      const icon = result.ratio >= 4.5 ? '✓' : result.ratio >= 3 ? '△' : '✕';
      rows.push(`<tr>
        <td><span class="chip" style="background:${palette.roles[fg]}"></span>${ROLE_LABELS[fg]} ${palette.roles[fg]}</td>
        <td><span class="chip" style="background:${palette.roles[bg]}"></span>${ROLE_LABELS[bg]} ${palette.roles[bg]}</td>
        <td class="${result.ratio >= 4.5 ? 'pass' : result.ratio >= 3 ? 'warn' : 'fail'}">${result.ratio.toFixed(2)}:1 ${icon} ${escapeHtml(result.label)}</td>
      </tr>`);
    }
  }

  const allColors = PALETTE_ROLES.map((role) => palette.roles[role]);
  const risks = detectCvdRisks(allColors);
  const riskRows = risks.slice(0, 8).map((risk) => `<tr>
      <td><span class="chip" style="background:${risk.a}"></span>${risk.a}</td>
      <td><span class="chip" style="background:${risk.b}"></span>${risk.b}</td>
      <td>${escapeHtml(CVD_LABELS[risk.type])}</td>
      <td class="${risk.level === 'high' ? 'fail' : 'warn'}">ΔE ${risk.distance}</td>
      <td>${escapeHtml(risk.note)}</td>
    </tr>`).join('');

  const swatches = PALETTE_ROLES.map((role) => {
    const rgb = hexToRgb(palette.roles[role])!;
    return `<figure class="swatch">
      <div class="block" style="background:${palette.roles[role]}"></div>
      <figcaption>
        <strong>${ROLE_LABELS[role]}</strong>
        <code>${palette.roles[role]}</code>
        <span>${formatRgb(rgb)}</span>
        <span>${formatHsl(rgbToHsl(rgb))}</span>
        <span>${formatOklch(rgbToOklch(rgb))}</span>
      </figcaption>
    </figure>`;
  }).join('');

  const cvdPreviews = CVD_SIMULATION_TYPES.map((type) => {
    const simulated = allColors.map((hex) => simulateHex(hex, type));
    return `<div class="cvd">
      <span>${CVD_LABELS[type]}</span>
      <div class="cvd-strip">${simulated.map((hex) => `<i style="background:${hex}"></i>`).join('')}</div>
    </div>`;
  }).join('');

  const worstContrast = Math.min(
    ...fgRoles.flatMap((fg) => bgRoles.map((bg) => contrastHex(palette.roles[fg], palette.roles[bg])))
  );
  const safeHex = (value: unknown): string => {
    const text = typeof value === 'string' ? value : '';
    return /^#[0-9A-Fa-f]{6}$/.test(text) ? text : '#000000';
  };
  const safeNumber = (value: unknown): number =>
    typeof value === 'number' && Number.isFinite(value) ? value : 0;
  const fixLog = (palette.meta?.fixLog ?? []).filter((entry) => entry && typeof entry === 'object');
  const verdict = worstContrast >= 4.5 ? '通过 WCAG AA（正文）' : worstContrast >= 3 ? '部分通过，需修复正文组合' : '存在不达标组合，建议修复';
  const fixRows = fixLog
    .slice()
    .reverse()
    .slice(0, 12)
    .map(
      (entry) => `<tr>
      <td>${new Date(safeNumber(entry.at)).toLocaleString('zh-CN')}</td>
      <td>${escapeHtml(ROLE_LABELS[entry.role] ?? '颜色')} · ${escapeHtml(String(entry.label ?? ''))}</td>
      <td><span class="chip" style="background:${safeHex(entry.before)}"></span>${escapeHtml(String(entry.before ?? ''))} → <span class="chip" style="background:${safeHex(entry.after)}"></span>${escapeHtml(String(entry.after ?? ''))}</td>
      <td>${safeNumber(entry.beforeRatio).toFixed(2)}:1 → <strong>${safeNumber(entry.afterRatio).toFixed(2)}:1</strong></td>
      <td>ΔE00 ${safeNumber(entry.deltaE).toFixed(1)}</td>
      <td>${safeNumber(entry.hueShift).toFixed(1)}°</td>
    </tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(palette.name)} · 配色审查报告</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 48px; font-family: system-ui, -apple-system, "Segoe UI", "PingFang SC", sans-serif; color: #171717; background: #fff; }
  h1 { font-size: 30px; margin: 0 0 6px; }
  h2 { font-size: 18px; margin: 36px 0 14px; padding-bottom: 8px; border-bottom: 1px solid #e5e5e5; }
  .meta { color: #666; font-size: 13px; }
  .verdict { margin-top: 20px; padding: 14px 18px; border-radius: 10px; background: ${worstContrast >= 4.5 ? '#EAF7EF' : '#FFF4E5'}; border: 1px solid ${worstContrast >= 4.5 ? '#B7E2C5' : '#F2D29A'}; }
  .swatches { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
  .swatch { margin: 0; border: 1px solid #e5e5e5; border-radius: 12px; overflow: hidden; }
  .block { height: 120px; }
  figcaption { display: flex; flex-direction: column; gap: 4px; padding: 10px; font-size: 11px; color: #555; }
  figcaption strong { color: #111; font-size: 13px; }
  code { font-family: ui-monospace, monospace; color: #111; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: left; padding: 9px 10px; border-bottom: 1px solid #eee; }
  th { background: #fafafa; font-weight: 600; }
  .chip { display: inline-block; width: 13px; height: 13px; border-radius: 4px; border: 1px solid rgba(0,0,0,.12); margin-right: 6px; vertical-align: -2px; }
  .pass { color: #0A7B3E; font-weight: 600; }
  .warn { color: #A15C00; font-weight: 600; }
  .fail { color: #C02626; font-weight: 600; }
  .cvd { margin-bottom: 10px; font-size: 12px; color: #555; }
  .cvd-strip { display: flex; height: 26px; border-radius: 6px; overflow: hidden; margin-top: 4px; }
  .cvd-strip i { flex: 1; }
  .note { font-size: 12px; color: #777; line-height: 1.7; }
  @media print { body { padding: 18mm; } .no-print { display: none; } h2 { page-break-after: avoid; } table, .swatches { page-break-inside: avoid; } }
</style>
</head>
<body>
  <h1>${escapeHtml(palette.name)}</h1>
  <div class="meta">配色工作台 · 设计审查报告 · 生成于 ${new Date().toLocaleString('zh-CN')} · 标准 WCAG 2.1（APCA 仅参考）</div>
  <div class="verdict"><strong>审核结论：</strong>${verdict}（最低正文对比度 ${worstContrast.toFixed(2)}:1）</div>

  <h2>语义色板</h2>
  <div class="swatches">${swatches}</div>

  <h2>对比度矩阵</h2>
  <table>
    <thead><tr><th>前景</th><th>背景</th><th>对比度 / 等级</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>
  <p class="note">公式：CR = (L1 + 0.05) / (L2 + 0.05)，L 为 WCAG 相对亮度。正文 AA ≥ 4.5:1、AAA ≥ 7:1；大文本 AA ≥ 3:1。</p>

  <h2>色盲视角预览</h2>
  ${cvdPreviews}

  <h2>色盲混淆预警</h2>
  ${riskRows ? `<table><thead><tr><th>颜色 A</th><th>颜色 B</th><th>视角</th><th>OKLab 距离</th><th>说明</th></tr></thead><tbody>${riskRows}</tbody></table>` : '<p class="note">未检测到高风险混淆组合。</p>'}

  <h2>修复记录</h2>
  ${fixRows
    ? `<table><thead><tr><th>时间</th><th>角色</th><th>色值变化</th><th>对比度</th><th>色差</th><th>色相偏移</th></tr></thead><tbody>${fixRows}</tbody></table>
       <p class="note">共 ${fixLog.length} 条修复记录，表格展示最近 12 条。修复以 OKLCH 明度搜索 + CIEDE2000 最小化为目标，色相漂移约束 ≤ 3°。</p>`
    : '<p class="note">本方案尚未应用自动修复。修复建议会优先保留色相，并以最小感知色差满足目标对比度。</p>'}

  <h2>说明与免责声明</h2>
  <p class="note">
    1. 对比度按 WCAG 2.1 计算，APCA 为参考值，不作为合规结论。<br>
    2. 色盲模拟采用 Machado et al. (2009) 矩阵，severity = 1.0，用于 UI 预览而非医学诊断。<br>
    3. CMYK 为设备无关近似值，印刷请以 ICC 打样为准。<br>
    4. 本报告由浏览器本地生成，未上传任何图片或配色数据。
  </p>
  <p class="no-print"><button onclick="window.print()">打印 / 导出 PDF</button></p>
</body>
</html>`;
}

export type TemplateId = 'classic' | 'vertical' | 'grid' | 'collage';

export const TEMPLATE_LABELS: Record<TemplateId, string> = {
  classic: '经典横向 1600×1000',
  vertical: '竖向色卡 1200×1500',
  grid: '极简网格 1080×1080',
  collage: '图片拼贴 1600×1200'
};

interface CardOptions {
  template: TemplateId;
  title?: string;
  subtitle?: string;
  showValues?: boolean;
  scale?: number;
}

const FONT = '"Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCover(ctx: CanvasRenderingContext2D, bitmap: ImageBitmap, x: number, y: number, w: number, h: number): void {
  const scale = Math.max(w / bitmap.width, h / bitmap.height);
  const dw = bitmap.width * scale;
  const dh = bitmap.height * scale;
  ctx.drawImage(bitmap, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, startSize: number, weight = '700'): number {
  let size = startSize;
  while (size > 12) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  }
  return size;
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  options: Required<Pick<CardOptions, 'template' | 'title' | 'subtitle' | 'showValues'>>,
  bitmap?: ImageBitmap
): { width: number; height: number } {
  const roles = PALETTE_ROLES.map((role) => ({ role, hex: palette.roles[role] }));
  const title = options.title || palette.name;
  const date = new Date().toLocaleDateString('zh-CN');
  const values = (role: PaletteRole) => options.showValues ? palette.roles[role] : '';

  if (options.template === 'classic') {
    const width = 1600, height = 1000;
    ctx.fillStyle = palette.roles.background;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = palette.roles.primary;
    ctx.fillRect(0, 0, 880, height);
    ctx.fillStyle = foregroundFor(palette.roles.primary);
    ctx.textBaseline = 'top';
    const size = fitText(ctx, title, 700, 76);
    ctx.fillText(title, 64, 64);
    ctx.font = `400 24px ${FONT}`;
    ctx.fillText('配色工作台 · 语义色板', 64, 64 + size + 18);
    ctx.textBaseline = 'alphabetic';
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText(palette.roles.primary, 64, height - 64);

    ctx.textBaseline = 'top';
    let y = 220;
    ctx.fillStyle = palette.roles.text;
    ctx.font = `700 34px ${FONT}`;
    ctx.fillText('COLOR ROLES', 960, 150);
    ctx.font = `400 18px ${FONT}`;
    ctx.fillText(date, 960, 196);
    for (const item of roles) {
      y += 104;
      ctx.fillStyle = palette.roles.surface;
      roundRect(ctx, 952, y - 54, 60, 60, 12);
      ctx.fill();
      ctx.fillStyle = item.hex;
      ctx.fillRect(952, y - 54, 60, 60);
      ctx.fillStyle = palette.roles.text;
      ctx.font = `600 22px ${FONT}`;
      ctx.fillText(ROLE_LABELS[item.role], 1036, y - 50);
      ctx.font = `400 18px ${FONT}`;
      ctx.fillStyle = palette.roles.text;
      ctx.fillText(`${item.hex}  ${values(item.role)}`, 1036, y - 22);
    }
    ctx.font = `400 16px ${FONT}`;
    ctx.fillStyle = palette.roles.text;
    ctx.globalAlpha = 0.65;
    ctx.fillText('本地生成 · 未上传任何图片 · WCAG 2.1 审查', 960, height - 70);
    ctx.globalAlpha = 1;
    return { width, height };
  }

  if (options.template === 'vertical') {
    const width = 1200, height = 1500;
    ctx.fillStyle = palette.roles.background;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = palette.roles.text;
    ctx.textBaseline = 'top';
    const size = fitText(ctx, title, width - 160, 64);
    ctx.fillText(title, 80, 74);
    ctx.font = `400 22px ${FONT}`;
    ctx.fillStyle = palette.roles.text;
    ctx.globalAlpha = 0.65;
    ctx.fillText(`配色工作台 · ${date}`, 80, 74 + size + 20);
    ctx.globalAlpha = 1;
    const top = 220;
    const bandHeight = (height - top - 160) / 5;
    roles.forEach((item, index) => {
      const y = top + index * bandHeight;
      ctx.fillStyle = item.hex;
      ctx.fillRect(80, y, width - 160, bandHeight - 10);
      const textColor = foregroundFor(item.hex);
      ctx.fillStyle = textColor;
      ctx.font = `600 22px ${FONT}`;
      ctx.textBaseline = 'middle';
      ctx.fillText(ROLE_LABELS[item.role], 116, y + bandHeight / 2 - 12);
      ctx.font = `600 20px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(item.hex, width - 116, y + bandHeight / 2 - 12);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
    });
    ctx.fillStyle = palette.roles.text;
    ctx.globalAlpha = 0.55;
    ctx.font = `400 16px ${FONT}`;
    ctx.fillText('LOCAL-FIRST COLOR WORKBENCH', 80, height - 90);
    ctx.globalAlpha = 1;
    return { width, height };
  }

  if (options.template === 'grid') {
    const width = 1080, height = 1080;
    ctx.fillStyle = palette.roles.background;
    ctx.fillRect(0, 0, width, height);
    const gap = 16;
    const cell = (width - gap * 6) / 5;
    roles.forEach((item, index) => {
      ctx.fillStyle = item.hex;
      ctx.fillRect(gap + index * (cell + gap), gap, cell, height - gap * 2);
    });
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(ctx, 80, height / 2 - 110, width - 160, 220, 24);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const size = fitText(ctx, title, width - 240, 58);
    ctx.fillText(title, width / 2, height / 2 - 28);
    ctx.font = `400 20px ${FONT}`;
    ctx.fillText(roles.map((r) => r.hex).join('   '), width / 2, height / 2 + 48);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    return { width, height };
  }

  const width = 1600, height = 1200;
  ctx.fillStyle = palette.roles.background;
  ctx.fillRect(0, 0, width, height);
  if (bitmap) {
    drawCover(ctx, bitmap, 0, 0, 880, height);
  } else {
    ctx.fillStyle = palette.roles.primary;
    ctx.fillRect(0, 0, 880, height);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText('未提供原始图片', 64, height - 64);
  }
  ctx.fillStyle = palette.roles.text;
  ctx.textBaseline = 'top';
  const size = fitText(ctx, title, 600, 58);
  ctx.fillText(title, 952, 86);
  ctx.font = `400 18px ${FONT}`;
  ctx.globalAlpha = 0.65;
  ctx.fillText('原图 + 色板艺术拼贴', 952, 86 + size + 16);
  ctx.globalAlpha = 1;
  let y = 300;
  roles.forEach((item, index) => {
    ctx.fillStyle = item.hex;
    roundRect(ctx, 952, y, 96, 96, 16);
    ctx.fill();
    ctx.fillStyle = palette.roles.text;
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText(`${String(index + 1).padStart(2, '0')}  ${ROLE_LABELS[item.role]}`, 1076, y + 8);
    ctx.font = `400 17px ${FONT}`;
    ctx.globalAlpha = 0.7;
    ctx.fillText(item.hex, 1076, y + 46);
    ctx.globalAlpha = 1;
    y += 140;
  });
  ctx.font = `400 15px ${FONT}`;
  ctx.globalAlpha = 0.55;
  ctx.fillText('配色工作台 · 图片仅本地处理 · 不含 EXIF', 952, height - 70);
  ctx.globalAlpha = 1;
  return { width, height };
}

export async function renderPaletteCard(
  palette: Palette,
  options: CardOptions,
  bitmap?: ImageBitmap
): Promise<Blob> {
  const scale = options.scale ?? 2;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 不可用');
  const probe = ctx;
  const dims = drawCard(probe, palette, {
    template: options.template,
    title: options.title ?? palette.name,
    subtitle: options.subtitle ?? '',
    showValues: options.showValues ?? true
  }, bitmap);
  canvas.width = dims.width * scale;
  canvas.height = dims.height * scale;
  const renderCtx = canvas.getContext('2d')!;
  renderCtx.scale(scale, scale);
  drawCard(renderCtx, palette, {
    template: options.template,
    title: options.title ?? palette.name,
    subtitle: options.subtitle ?? '',
    showValues: options.showValues ?? true
  }, bitmap);
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('导出失败'));
    }, 'image/png');
  });
}