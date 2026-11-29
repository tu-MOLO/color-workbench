import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store';
import type { ExtractedColor, Palette } from '../lib/types';
import { PALETTE_ROLES } from '../lib/types';
import { compressImage, drawToCanvas, extractPaletteFromCanvas } from '../lib/extract';
import { listCalendar, removeImage, saveCalendarEntry, saveImage } from '../lib/storage';
import { buildRoles } from '../lib/harmony';
import { hexToRgb, rgbToHex, rgbToOklch } from '../lib/color';
import { contrastHex } from '../lib/contrast';
import ColorPad from './ColorPad';

const MAX_PICKS = 12;

const todayKey = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

interface PickPoint {
  id: string;
  hex: string;
  px: number;
  py: number;
  xPct: number;
  yPct: number;
}

interface HoverState {
  hex: string;
  px: number;
  py: number;
  left: number;
  top: number;
  loupeLeft: number;
  loupeTop: number;
}

const textColorOn = (hex: string) => (contrastHex(hex, '#000000') >= contrastHex(hex, '#FFFFFF') ? '#0A0A0A' : '#FFFFFF');

function buildCustomPalette(points: PickPoint[]): Palette {
  const colors = points.map((point) => point.hex);
  const unique = Array.from(new Set(colors));
  const primary = [...unique].sort(
    (a, b) => rgbToOklch(hexToRgb(b)!).c - rgbToOklch(hexToRgb(a)!).c
  )[0] ?? colors[0];
  const accent = unique.find((color) => color !== primary) ?? primary;
  const generated = buildRoles(primary, 'analogous', {
    lockedRoles: ['primary', 'accent'],
    previous: {
      background: '#FFFFFF',
      surface: '#F5F5F5',
      text: '#111111',
      primary,
      accent
    }
  });
  return {
    id: `custom-${Date.now()}`,
    name: `吸管色卡 · ${points.length} 色`,
    roles: generated.roles,
    harmony: 'custom',
    sourceColor: primary,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    meta: { manuallyEdited: true }
  };
}

function buildPaletteFromExtracted(colors: ExtractedColor[], baseHex?: string): Palette | null {
  if (!colors.length) return null;
  const primary = baseHex && colors.some((color) => color.hex === baseHex)
    ? baseHex
    : colors[0].hex;
  const accent = colors.find((color) => color.hex !== primary)?.hex ?? primary;
  const generated = buildRoles(primary, 'analogous', {
    lockedRoles: ['primary', 'accent'],
    previous: {
      background: '#FFFFFF',
      surface: '#F5F5F5',
      text: '#111111',
      primary,
      accent
    }
  });
  return {
    id: `extracted-${Date.now()}`,
    name: `图片主色 · ${colors.length} 色`,
    roles: generated.roles,
    harmony: 'custom',
    sourceColor: primary,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    meta: { manuallyEdited: true }
  };
}

export default function ImagePanel() {
  const { bitmap, imageUrl, imageName, palette, loadImageFile, clearImage, setPrimaryColor, applyPalette, toast } = useApp();
  const [extracted, setExtracted] = useState<ExtractedColor[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<PickPoint[]>([]);
  const [mode, setMode] = useState<'photo' | 'pad'>('photo');
  const [calendarDate, setCalendarDate] = useState(() => todayKey());
  const [selectedExtractedHex, setSelectedExtractedHex] = useState<string | null>(null);
  const [hover, setHover] = useState<HoverState | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageDataRef = useRef<ImageData | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const loupeRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const tempCanvas = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 11;
    canvas.height = 11;
    return canvas;
  }, []);

  useEffect(() => {
    if (!bitmap) {
      setExtracted([]);
      setPicked([]);
      setSelectedExtractedHex(null);
      canvasRef.current = null;
      imageDataRef.current = null;
      return;
    }
    setAnalyzing(true);
    setError(null);
    setSelectedExtractedHex(null);
    const timer = window.setTimeout(() => {
      try {
        const canvas = drawToCanvas(bitmap, 2400);
        canvasRef.current = canvas;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('无法读取图片像素');
        imageDataRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const analysisCanvas = drawToCanvas(bitmap, 1280);
        const colors = extractPaletteFromCanvas(analysisCanvas, { maxColors: 6, boxes: 14 });
        setExtracted(colors);
        if (!colors.length) setError('图片没有可见像素（可能为全透明），请更换图片');
      } catch (err) {
        setError(err instanceof Error ? err.message : '主色提取失败');
      } finally {
        setAnalyzing(false);
      }
    }, 40);
    return () => window.clearTimeout(timer);
  }, [bitmap]);

  const onFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setError(null);
      setPicking(false);
      try {
        await loadImageFile(file);
        toast('图片已载入，正在提取主色', 'success');
      } catch (err) {
        const message = err instanceof Error ? err.message : '图片载入失败';
        setError(message);
        toast(message, 'error');
      }
    },
    [loadImageFile, toast]
  );

  const resolvePixel = useCallback((clientX: number, clientY: number) => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    const data = imageDataRef.current;
    if (!img || !canvas || !data) return null;
    const rect = img.getBoundingClientRect();
    const xNorm = (clientX - rect.left) / rect.width;
    const yNorm = (clientY - rect.top) / rect.height;
    if (xNorm < 0 || xNorm > 1 || yNorm < 0 || yNorm > 1) return null;
    const px = Math.min(canvas.width - 1, Math.max(0, Math.floor(xNorm * canvas.width)));
    const py = Math.min(canvas.height - 1, Math.max(0, Math.floor(yNorm * canvas.height)));
    const index = (py * canvas.width + px) * 4;
    const hex = rgbToHex({ r: data.data[index], g: data.data[index + 1], b: data.data[index + 2] });
    return { px, py, hex, xPct: (px / canvas.width) * 100, yPct: (py / canvas.height) * 100 };
  }, []);

  const drawLoupe = useCallback(
    (px: number, py: number) => {
      const loupe = loupeRef.current;
      const canvas = canvasRef.current;
      const data = imageDataRef.current;
      if (!loupe || !canvas || !data) return;
      const size = 11;
      const ctx = tempCanvas.getContext('2d');
      if (!ctx) return;
      const sample = ctx.createImageData(size, size);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const sx = Math.min(canvas.width - 1, Math.max(0, px - 5 + x));
          const sy = Math.min(canvas.height - 1, Math.max(0, py - 5 + y));
          const source = (sy * canvas.width + sx) * 4;
          const target = (y * size + x) * 4;
          sample.data[target] = data.data[source];
          sample.data[target + 1] = data.data[source + 1];
          sample.data[target + 2] = data.data[source + 2];
          sample.data[target + 3] = 255;
        }
      }
      ctx.putImageData(sample, 0, 0);
      const loupeCtx = loupe.getContext('2d');
      if (!loupeCtx) return;
      loupeCtx.imageSmoothingEnabled = false;
      loupeCtx.clearRect(0, 0, loupe.width, loupe.height);
      loupeCtx.drawImage(tempCanvas, 0, 0, size, size, 0, 0, loupe.width, loupe.height);
      loupeCtx.strokeStyle = 'rgba(0,0,0,0.28)';
      loupeCtx.lineWidth = 1;
      for (let i = 1; i < size; i++) {
        const pos = (i / size) * loupe.width;
        loupeCtx.beginPath();
        loupeCtx.moveTo(pos, 0);
        loupeCtx.lineTo(pos, loupe.height);
        loupeCtx.stroke();
        loupeCtx.beginPath();
        loupeCtx.moveTo(0, pos);
        loupeCtx.lineTo(loupe.width, pos);
        loupeCtx.stroke();
      }
      loupeCtx.strokeStyle = '#FFFFFF';
      loupeCtx.lineWidth = 2;
      const center = (5 / size) * loupe.width;
      loupeCtx.strokeRect(center, center, loupe.width / size, loupe.height / size);
    },
    [tempCanvas]
  );

  const onPointerMove = useCallback(
    (event: React.PointerEvent) => {
      if (!canvasRef.current || !imageDataRef.current) return;
      const point = resolvePixel(event.clientX, event.clientY);
      if (!point) {
        setHover(null);
        return;
      }
      const stage = stageRef.current;
      let left = 0, top = 0, loupeLeft = 0, loupeTop = 0;
      if (stage) {
        const stageRect = stage.getBoundingClientRect();
        left = event.clientX - stageRect.left;
        top = event.clientY - stageRect.top;
        loupeLeft = Math.min(stageRect.width - 140, Math.max(6, left + 26));
        loupeTop = Math.min(stageRect.height - 140, Math.max(6, top + 26));
      }
      setHover({ hex: point.hex, px: point.px, py: point.py, left, top, loupeLeft, loupeTop });
      if (picking) drawLoupe(point.px, point.py);
    },
    [drawLoupe, picking, resolvePixel]
  );

  const onPointerDown = useCallback(
    (event: React.PointerEvent) => {
      if (!picking) return;
      const point = resolvePixel(event.clientX, event.clientY);
      if (!point) return;
      if (picked.length >= MAX_PICKS) {
        toast(`最多同时取 ${MAX_PICKS} 个点，请先删除部分色点`, 'info');
        return;
      }
      setPicked((list) => [
        ...list,
        { id: `pick-${Date.now()}-${list.length}`, hex: point.hex, px: point.px, py: point.py, xPct: point.xPct, yPct: point.yPct }
      ]);
      setPrimaryColor(point.hex);
      drawLoupe(point.px, point.py);
    },
    [drawLoupe, picked.length, picking, resolvePixel, setPrimaryColor, toast]
  );

  const generateCustom = () => {
    if (picked.length < 2) {
      toast('至少取 2 个色点才能生成自定义色卡', 'info');
      return;
    }
    applyPalette(buildCustomPalette(picked), 'image');
    toast(`已生成 ${picked.length} 色自定义色卡`, 'success');
  };

  const importToCalendar = async (date: string) => {
    if (!imageUrl) return;
    try {
      const sourceBlob = await (await fetch(imageUrl)).blob();
      const file = new File([sourceBlob], imageName ?? 'photo.png', {
        type: sourceBlob.type || 'image/png'
      });
      const compressed = await compressImage(file);
      const imageId = `img-${Date.now()}`;
      await saveImage({
        id: imageId,
        blob: compressed.blob,
        thumb: compressed.thumb,
        width: compressed.width,
        height: compressed.height,
        mime: compressed.mime,
        size: compressed.blob.size,
        createdAt: Date.now()
      });
      const entries = await listCalendar();
      const existing = entries.find((entry) => entry.date === date);
      if (existing?.imageId) await removeImage(existing.imageId);
      await saveCalendarEntry({
        id: existing?.id ?? `cal-${Date.now()}`,
        date,
        mood: existing?.mood ?? 3,
        moodNote: existing?.moodNote,
        title: existing?.title ?? '照片取色',
        colors: PALETTE_ROLES.map((role) => palette.roles[role]),
        imageId,
        createdAt: existing?.createdAt ?? Date.now(),
        updatedAt: Date.now()
      });
      toast(`已写入 ${date} 日历：图片 + 当前方案 5 色`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : '导入日历失败', 'error');
    }
  };

  const applyExtractedBase = () => {
    // click-to-apply is handled directly on each extracted swatch
  };

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h3 className="card-title">图像取色</h3>
          <p className="card-sub">照片取色 / 色盘取色 · 提取主色 · 吸管 · 导入日历</p>
        </div>
        <div className="flex wrap">
          <div className="segmented">
            <button className={mode === 'photo' ? 'active' : ''} onClick={() => setMode('photo')}>照片取色</button>
            <button className={mode === 'pad' ? 'active' : ''} onClick={() => setMode('pad')}>色盘取色</button>
          </div>
          <div className={`flex wrap ${mode === 'pad' ? 'hidden' : ''}`}>
            {imageUrl ? (
              <>
                <button className={`btn btn-sm ${picking ? 'btn-primary' : ''}`} onClick={() => setPicking((v) => !v)}>
                  {picking ? '吸管已开启' : '启用吸管'}
                </button>
                <button className="btn btn-sm btn-ghost" onClick={clearImage}>移除图片</button>
              </>
            ) : (
              <button className="btn btn-sm" onClick={() => fileInputRef.current?.click()}>选择图片</button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
              className="hidden"
              onChange={(event) => {
                void onFile(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </div>
        </div>
      </div>

      <div className={mode === 'photo' ? '' : 'hidden'}>
      {!imageUrl ? (
        <div
          className={`dropzone ${dragging ? 'dragging' : ''}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void onFile(event.dataTransfer.files?.[0]);
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') fileInputRef.current?.click();
          }}
        >
          <div className="dropzone-title">拖入图片，或点击选择</div>
          <div className="dropzone-hint">PNG / JPEG / WebP / GIF / AVIF · 单文件 ≤ 20MB · 全程本地处理</div>
        </div>
      ) : (
        <div
          ref={stageRef}
          className="image-stage"
          onPointerMove={onPointerMove}
          onPointerLeave={() => setHover(null)}
          onPointerDown={onPointerDown}
          style={{ cursor: picking ? 'crosshair' : 'default' }}
        >
          <div style={{ position: 'relative', display: 'inline-block', lineHeight: 0 }}>
            <img ref={imgRef} src={imageUrl} alt={imageName ?? '上传的图片'} draggable={false} />
            {picked.map((point, index) => (
              <span key={point.id} className="pin" style={{ left: `${point.xPct}%`, top: `${point.yPct}%` }}>
                {index + 1}
              </span>
            ))}
            {picking && hover ? (
              <span className="reticle" style={{ left: `${(hover.px / (canvasRef.current?.width ?? 1)) * 100}%`, top: `${(hover.py / (canvasRef.current?.height ?? 1)) * 100}%` }} />
            ) : null}
          </div>
          {picking && hover ? (
            <canvas
              ref={loupeRef}
              width={132}
              height={132}
              className="loupe"
              style={{ left: hover.loupeLeft, top: hover.loupeTop }}
            />
          ) : null}
          {picking && hover ? (
            <div
              style={{
                position: 'absolute',
                right: 10,
                bottom: 10,
                padding: '5px 9px',
                borderRadius: 7,
                background: 'rgba(8,9,10,0.82)',
                border: '1px solid rgba(255,255,255,0.18)',
                fontFamily: 'var(--mono)',
                fontSize: 11,
                display: 'flex',
                alignItems: 'center',
                gap: 7
              }}
            >
              <span style={{ width: 16, height: 16, borderRadius: 4, background: hover.hex, display: 'inline-block' }} />
              {hover.hex}
            </div>
          ) : null}
        </div>
      )}

      {error ? <p className="form-error mt-8">{error}</p> : null}

      {imageUrl ? (
        <div className="flex between wrap mt-12 tiny faint">
          <span>{imageName} · 分析画布 {canvasRef.current ? `${canvasRef.current.width}×${canvasRef.current.height}` : '—'}</span>
          <span>取色模式：{picking ? '点击图片落点，最多 12 个' : '启用吸管后可逐像素取色'}</span>
        </div>
      ) : null}

      {imageUrl ? (
        <div className="flex wrap mt-8">
          <span className="field-label">导入到色彩日历</span>
          <input
            type="date"
            className="input"
            value={calendarDate}
            onChange={(event) => setCalendarDate(event.target.value)}
            style={{ width: 150 }}
          />
          <button className="btn btn-sm btn-primary" onClick={() => { void importToCalendar(calendarDate); }}>
            图片 + 当前配色写入日历
          </button>
        </div>
      ) : null}

      {analyzing ? <p className="small muted mt-12">正在提取主色…</p> : null}

      {extracted.length > 0 && !analyzing ? (
        <>
          <div className="section-divider">自动提取 · {extracted.length} 色</div>
          <div className="swatch-grid">
            {extracted.map((color, index) => {
              const ink = textColorOn(color.hex);
              return (
                <button
                  key={`${color.hex}-${index}`}
                  className="swatch"
                  style={{ background: color.hex, color: ink, textShadow: 'none', boxShadow: selectedExtractedHex === color.hex ? '0 0 0 2px var(--accent)' : undefined }}
                  onClick={() => {
                    const next = buildPaletteFromExtracted(extracted, color.hex);
                    setSelectedExtractedHex(color.hex);
                    if (next) {
                      applyPalette(next, 'image');
                      toast(`已应用图片方案：主色 ${next.roles.primary} · 强调 ${next.roles.accent}`, 'success');
                    }
                  }}
                  title={`点击设为主色 · 占比 ${color.ratio}%`}
                >
                  <span className="name">主色 {index + 1}</span>
                  <span className="hex">{color.hex}</span>
                  <span className="ratio">占比 {color.ratio}%</span>
                </button>
              );
            })}
          </div>
          <p className="tiny faint mt-12">
            点击任一提取色即应用完整图片方案：该色为主色，另一提取色为强调色，并自动刷新候选与审查。
          </p>
        </>
      ) : null}

      {picked.length > 0 ? (
        <>
          <div className="section-divider">吸管取色 · {picked.length}/{MAX_PICKS}</div>
          <div className="picked-list">
            {picked.map((point, index) => (
              <span key={point.id} className="picked-item">
                <span className="dot" style={{ background: point.hex }} />
                {index + 1} · {point.hex}
                <button
                  type="button"
                  aria-label={`删除第 ${index + 1} 个取色点`}
                  onClick={() => setPicked((list) => list.filter((item) => item.id !== point.id))}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <div className="flex wrap mt-12">
            <button className="btn btn-sm btn-primary" onClick={generateCustom} disabled={picked.length < 2}>
              生成自定义色卡
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => setPicked([])}>清空色点</button>
            <CopyPickList picked={picked} />
          </div>
        </>
      ) : null}
      </div>

      {mode === 'pad' ? (
        <ColorPad
          value={palette.roles.primary}
          onChange={(hex, commit) => setPrimaryColor(hex, commit)}
        />
      ) : null}
    </section>
  );
}

function CopyPickList({ picked }: { picked: PickPoint[] }) {
  const { toast } = useApp();
  return (
    <button
      className="btn btn-sm btn-ghost"
      onClick={async () => {
        const text = picked.map((point, index) => `${index + 1}\t${point.hex}`).join('\n');
        try {
          await navigator.clipboard.writeText(text);
          toast('取色清单已复制', 'success');
        } catch {
          toast('复制失败', 'error');
        }
      }}
    >
      复制清单
    </button>
  );
}