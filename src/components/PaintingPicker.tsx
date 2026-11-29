import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store';
import type { ExtractedColor } from '../lib/types';
import { drawToCanvas, extractPaletteFromCanvas } from '../lib/extract';
import { rgbToHex } from '../lib/color';
import { contrastHex } from '../lib/contrast';
import ColorPad from './ColorPad';

interface RectPx {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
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

const textColorOn = (hex: string) =>
  contrastHex(hex, '#000000') >= contrastHex(hex, '#FFFFFF') ? '#0A0A0A' : '#FFFFFF';

interface PaintingPickerProps {
  /** 嵌入抽屉时隐藏页面级标题，并且不跳页、不直接生成方案。 */
  embedded?: boolean;
  onPicked?: (colors: string[]) => void;
}

export default function PaintingPicker({ embedded = false, onPicked }: PaintingPickerProps) {
  const { imageUrl, imageName, staging, bitmap, loadImageFile, clearImage, addStaging, startSchemeFromColors, toast } =
    useApp();
  const [mode, setMode] = useState<'photo' | 'pad'>('photo');
  const [padColor, setPadColor] = useState('#FF6B35');
  const [pickMode, setPickMode] = useState<'point' | 'rect'>('point');
  const [picking, setPicking] = useState(false);
  const [extracted, setExtracted] = useState<ExtractedColor[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [hover, setHover] = useState<HoverState | null>(null);
  const [rect, setRect] = useState<RectPx | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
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
      setRect(null);
      canvasRef.current = null;
      imageDataRef.current = null;
      return;
    }
    setAnalyzing(true);
    setError(null);
    setRect(null);
    const timer = window.setTimeout(() => {
      try {
        const canvas = drawToCanvas(bitmap, 2400);
        canvasRef.current = canvas;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('无法读取图片像素');
        imageDataRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const analysisCanvas = drawToCanvas(bitmap, 1280);
        const colors = extractPaletteFromCanvas(analysisCanvas, { maxColors: 8, boxes: 16 });
        setExtracted(colors);
        if (!colors.length) setError('图片没有可见像素（可能为全透明），请更换图片');
      } catch (err) {
        setError(err instanceof Error ? err.message : '自动提取失败');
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
        toast('图片已载入，可吸管或框选取色', 'success');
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
    const bounds = img.getBoundingClientRect();
    const xNorm = (clientX - bounds.left) / bounds.width;
    const yNorm = (clientY - bounds.top) / bounds.height;
    if (xNorm < 0 || xNorm > 1 || yNorm < 0 || yNorm > 1) return null;
    const px = Math.min(canvas.width - 1, Math.max(0, Math.floor(xNorm * canvas.width)));
    const py = Math.min(canvas.height - 1, Math.max(0, Math.floor(yNorm * canvas.height)));
    const index = (py * canvas.width + px) * 4;
    const hex = rgbToHex({ r: data.data[index], g: data.data[index + 1], b: data.data[index + 2] });
    return {
      px,
      py,
      hex,
      xPct: (px / canvas.width) * 100,
      yPct: (py / canvas.height) * 100
    };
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

  const addPoint = useCallback(
    (hex: string, xPct: number, yPct: number) => {
      addStaging([
        {
          hex,
          name: `像素取色 ${staging.length + 1}`,
          tags: [],
          source: {
            imageName: imageName ?? undefined,
            kind: 'point',
            x: Math.round(xPct * 10) / 10,
            y: Math.round(yPct * 10) / 10
          }
        }
      ]);
    },
    [addStaging, imageName, staging.length]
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
      if (picking && pickMode === 'point') drawLoupe(point.px, point.py);
      if (dragStart) {
        setRect({ x0: dragStart.x, y0: dragStart.y, x1: point.px, y1: point.py });
      }
    },
    [dragStart, drawLoupe, pickMode, picking, resolvePixel]
  );

  const onPointerDown = useCallback(
    (event: React.PointerEvent) => {
      if (!picking) return;
      const point = resolvePixel(event.clientX, event.clientY);
      if (!point) return;
      if (pickMode === 'rect') {
        event.currentTarget.setPointerCapture(event.pointerId);
        setDragStart({ x: point.px, y: point.py });
        setRect({ x0: point.px, y0: point.py, x1: point.px, y1: point.py });
        return;
      }
      addPoint(point.hex, point.xPct, point.yPct);
      drawLoupe(point.px, point.py);
    },
    [addPoint, drawLoupe, pickMode, picking, resolvePixel]
  );

  const onPointerUp = useCallback(
    (event: React.PointerEvent) => {
      if (pickMode !== 'rect' || !dragStart || !canvasRef.current) {
        setDragStart(null);
        return;
      }
      const point = resolvePixel(event.clientX, event.clientY) ?? {
        px: dragStart.x,
        py: dragStart.y,
        xPct: 0,
        yPct: 0
      };
      const x0 = Math.min(dragStart.x, point.px);
      const y0 = Math.min(dragStart.y, point.py);
      const x1 = Math.max(dragStart.x, point.px);
      const y1 = Math.max(dragStart.y, point.py);
      setDragStart(null);
      setRect(null);

      const canvas = canvasRef.current;
      const width = x1 - x0;
      const height = y1 - y0;
      if (width < 4 || height < 4) {
        toast('框选范围太小，请拖出更大的区域', 'info');
        return;
      }
      try {
        const region = document.createElement('canvas');
        region.width = Math.max(1, width);
        region.height = Math.max(1, height);
        const ctx = region.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('Canvas 不可用');
        ctx.drawImage(canvas, x0, y0, width, height, 0, 0, region.width, region.height);
        const colors = extractPaletteFromCanvas(region, { maxColors: 3, boxes: 8 });
        if (!colors.length) {
          toast('框选区域没有可见像素', 'info');
          return;
        }
        addStaging(
          colors.map((color, index) => ({
            hex: color.hex,
            name:
              index === 0
                ? `区域主色 · 占比 ${color.ratio}%`
                : `区域辅色 ${index} · ${color.ratio}%`,
            tags: index === 0 ? ['环境'] : [],
            source: {
              imageName: imageName ?? undefined,
              kind: 'rect' as const,
              region: {
                x: Math.round((x0 / canvas.width) * 1000) / 10,
                y: Math.round((y0 / canvas.height) * 1000) / 10,
                w: Math.round((width / canvas.width) * 1000) / 10,
                h: Math.round((height / canvas.height) * 1000) / 10
              },
              ratio: color.ratio
            }
          }))
        );
        toast(`框选完成：主色 ${colors[0].hex}，占比 ${colors[0].ratio}%`, 'success');
      } catch (err) {
        toast(err instanceof Error ? err.message : '框选取色失败', 'error');
      }
    },
    [addStaging, dragStart, imageName, pickMode, resolvePixel, toast]
  );

  const pinned = staging.filter(
    (item) =>
      item.source?.kind === 'pad' ||
      ((item.source?.kind === 'point' || item.source?.kind === 'rect') &&
        (!imageName || !item.source?.imageName || item.source.imageName === imageName))
  );

  const sendPickedToScheme = () => {
    if (!pinned.length) return;
    startSchemeFromColors(pinned.map((item) => item.hex), `参考取色 · ${pinned.length} 色`);
  };

  const pickedSignature = pinned.map((item) => item.hex).join(',');
  const onPickedRef = useRef(onPicked);
  onPickedRef.current = onPicked;

  useEffect(() => {
    if (!embedded) return;
    onPickedRef.current?.(pickedSignature ? pickedSignature.split(',') : []);
  }, [embedded, pickedSignature]);

  const pickedBlock = (
    <div className="picked-colors">
      <div className="section-divider">已取颜色 · {pinned.length}</div>
      {pinned.length ? (
        <>
          <div className="flex wrap">
            {pinned.map((item) => (
              <span className="chip" key={item.id} title={`${item.name} ${item.hex}`}>
                <span className="dot" style={{ background: item.hex }} />
                {item.hex}
              </span>
            ))}
          </div>
          <div className="flex wrap mt-8" style={{ alignItems: 'center' }}>
            {embedded ? (
              <span className="tiny faint">取好的颜色会带到底部「生成一套」</span>
            ) : (
              <>
                <button className="btn btn-sm btn-primary" onClick={sendPickedToScheme}>
                  用这些颜色生成方案
                </button>
                <span className="tiny faint">带到「方案」页生成方案，不写入色板</span>
              </>
            )}
          </div>
        </>
      ) : (
        <p className="tiny faint">还没有取到颜色；在照片上吸管 / 框选，或在色盘上点选。</p>
      )}
    </div>
  );

  return (
    <section className={embedded ? 'painting-picker' : 'card painting-picker'}>
      <div className="card-head">
        {embedded ? null : (
          <div>
            <h3 className="card-title">参考取色</h3>
            <p className="card-sub">照片：像素吸管 / 矩形框选 · 色盘：方形色盘取色 · 取到的颜色记在「已取颜色」里</p>
          </div>
        )}
        <div className="flex wrap">
          <div className="segmented">
            <button className={mode === 'photo' ? 'active' : ''} onClick={() => setMode('photo')}>照片取色</button>
            <button className={mode === 'pad' ? 'active' : ''} onClick={() => setMode('pad')}>色盘取色</button>
          </div>
          {mode === 'photo' ? (
            imageUrl ? (
              <>
                <button className={`btn btn-sm ${picking ? 'btn-primary' : ''}`} onClick={() => setPicking((value) => !value)}>
                  {picking ? '取色已开启' : '开启取色'}
                </button>
                <button className="btn btn-sm btn-ghost" onClick={() => { setPicking(false); clearImage(); }}>移除图片</button>
              </>
            ) : (
              <button className="btn btn-sm" onClick={() => fileInputRef.current?.click()}>选择图片</button>
            )
          ) : null}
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

      {mode === 'photo' ? (
        <>
      <div className="flex wrap mt-8" style={{ marginBottom: 10 }}>
        <span className="field-label">取色方式</span>
        <div className="segmented">
          <button className={pickMode === 'point' ? 'active' : ''} onClick={() => setPickMode('point')}>像素吸管</button>
          <button className={pickMode === 'rect' ? 'active' : ''} onClick={() => setPickMode('rect')}>矩形框选</button>
        </div>
      </div>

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
          <div className="dropzone-title">拖入参考图，或点击选择</div>
          <div className="dropzone-hint">PNG / JPEG / WebP / GIF / AVIF · 单文件 ≤ 20MB · 全程本地处理</div>
        </div>
      ) : (
        <div
          ref={stageRef}
          className="image-stage"
          onPointerMove={onPointerMove}
          onPointerLeave={() => setHover(null)}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          style={{ cursor: picking ? 'crosshair' : 'default' }}
        >
          <div className="image-relative">
            <img ref={imgRef} src={imageUrl} alt={imageName ?? '参考图'} draggable={false} />
            {rect ? (
              <span
                className="rect-overlay"
                style={{
                  left: `${(Math.min(rect.x0, rect.x1) / (canvasRef.current?.width ?? 1)) * 100}%`,
                  top: `${(Math.min(rect.y0, rect.y1) / (canvasRef.current?.height ?? 1)) * 100}%`,
                  width: `${(Math.abs(rect.x1 - rect.x0) / (canvasRef.current?.width ?? 1)) * 100}%`,
                  height: `${(Math.abs(rect.y1 - rect.y0) / (canvasRef.current?.height ?? 1)) * 100}%`
                }}
              />
            ) : null}
            {pinned.map((item) => (
              <span
                key={item.id}
                className="pick-dot"
                style={{
                  left: `${item.source?.x ?? 0}%`,
                  top: `${item.source?.y ?? 0}%`,
                  background: item.hex
                }}
                title={`${item.name} ${item.hex}`}
              />
            ))}
            {picking && pickMode === 'point' && hover ? (
              <span
                className="reticle"
                style={{
                  left: `${(hover.px / (canvasRef.current?.width ?? 1)) * 100}%`,
                  top: `${(hover.py / (canvasRef.current?.height ?? 1)) * 100}%`
                }}
              />
            ) : null}
          </div>
          {picking && pickMode === 'point' && hover ? (
            <canvas
              ref={loupeRef}
              width={132}
              height={132}
              className="loupe"
              style={{ left: hover.loupeLeft, top: hover.loupeTop }}
            />
          ) : null}
          {picking && hover ? (
            <div className="hover-readout">
              <span style={{ background: hover.hex }} />
              {hover.hex}
            </div>
          ) : null}
        </div>
      )}

      {pickedBlock}

      {error ? <p className="form-error mt-8">{error}</p> : null}

      {imageUrl ? (
        <div className="flex between wrap mt-12 tiny faint">
          <span>{imageName} · 分析画布 {canvasRef.current ? `${canvasRef.current.width}×${canvasRef.current.height}` : '—'}</span>
          <span>
            {!picking
              ? '开启取色后操作'
              : pickMode === 'point'
                ? '单击图片落点，颜色记入已取颜色'
                : '拖拽框选区域，统计主色与占比'}
          </span>
        </div>
      ) : null}

      {analyzing ? <p className="small muted mt-12">正在提取参考主色…</p> : null}

      {extracted.length && !analyzing ? (
        <>
          <div className="section-divider">自动提取 · 仅建议 · 点击加入已取颜色</div>
          <div className="swatch-grid extracted-grid">
            {extracted.map((color, index) => {
              const ink = textColorOn(color.hex);
              return (
                <button
                  key={`${color.hex}-${index}`}
                  className="swatch"
                  style={{ background: color.hex, color: ink, boxShadow: 'none' }}
                  onClick={() => {
                    addStaging([
                      {
                        hex: color.hex,
                        name: `提取主色 ${index + 1} · ${color.ratio}%`,
                        tags: ['环境'],
                        source: { imageName: imageName ?? undefined, kind: 'rect', ratio: color.ratio }
                      }
                    ]);
                    toast(`已加入已取颜色`, 'success');
                  }}
                  title={`加入已取颜色 · 占比 ${color.ratio}%`}
                >
                  <span className="name">提取 {index + 1}</span>
                  <span className="hex">{color.hex}</span>
                  <span className="ratio">占比 {color.ratio}%</span>
                </button>
              );
            })}
          </div>

        </>
      ) : null}
        </>
      ) : (
        <div className="pad-picker">
          <ColorPad
            value={padColor}
            onChange={(hex, commit) => {
              setPadColor(hex);
              if (!commit) return;
              addStaging([
                {
                  hex,
                  name: `色盘取色 ${staging.length + 1}`,
                  tags: [],
                  source: { kind: 'pad' }
                }
              ]);
              toast(`已加入已取颜色`, 'success');
            }}
          />
          {pickedBlock}
          <p className="tiny faint mt-8">
            方盘横向为饱和度、纵向为明度；点按或拖动选色，松手即记入已取颜色，不会自动覆盖现有色板。
          </p>
        </div>
      )}

      </section>
  );
}