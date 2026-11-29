import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../store';
import { downloadBlob, downloadText } from '../lib/export';
import { hexToRgb, rgbToHex } from '../lib/color';
import type { Scheme } from '../lib/types';

type GradientKind = 'linear' | 'radial' | 'conic';

interface GradientStop {
  id: string;
  hex: string;
  locked: boolean;
  manual?: boolean;
}

const MAX_STOPS = 8;

const makeStopId = () => `stop-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

const stopsFromScheme = (scheme: Scheme): GradientStop[] =>
  scheme.colors.slice(0, MAX_STOPS).map((color) => ({
    id: color.id,
    hex: color.hex,
    locked: color.locked
  }));

const schemeSignature = (scheme: Scheme): string =>
  scheme.colors.map((color) => `${color.id}:${color.hex}`).join('|');

const isKeptStop = (stop: GradientStop | undefined): boolean =>
  Boolean(stop && (stop.locked || stop.manual));

const rebuildStops = (prev: GradientStop[], next: Scheme): GradientStop[] => {
  const incoming = stopsFromScheme(next);
  if (!prev.some((stop) => isKeptStop(stop))) return incoming;
  const slotCount = Math.min(MAX_STOPS, Math.max(incoming.length, prev.length));
  const pool = incoming.slice();
  const result: GradientStop[] = [];
  for (let index = 0; index < slotCount; index += 1) {
    const kept = prev[index];
    if (isKeptStop(kept)) {
      result.push({ ...kept });
      continue;
    }
    const nextColor = pool.shift();
    result.push(nextColor ?? { id: makeStopId(), hex: kept?.hex ?? next.baseHex, locked: false });
  }
  return result;
};

export interface SchemePreviewProps {
  scheme: Scheme | null;
  expanded?: boolean;
}

export default function SchemePreview(props: SchemePreviewProps): JSX.Element {
  const { scheme, expanded = false } = props;
  const { toast } = useApp();
  const [stops, setStops] = useState<GradientStop[]>(() => (scheme ? stopsFromScheme(scheme) : []));
  const [kind, setKind] = useState<GradientKind>('linear');
  const [angle, setAngle] = useState(135);
  const [newHex, setNewHex] = useState('#7A8B99');
  const [dragId, setDragId] = useState<string | null>(null);

  const signature = scheme ? schemeSignature(scheme) : null;

  useEffect(() => {
    setStops((prev) => (scheme ? rebuildStops(prev, scheme) : []));
    // 配色颜色变化即同步色标；锁定或手动改过的色标由 rebuildStops 保留
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  const gradientCss = useMemo(() => {
    if (!stops.length) return 'transparent';
    const text = stops
      .map((stop, index) => `${stop.hex} ${((index / Math.max(1, stops.length - 1)) * 100).toFixed(1)}%`)
      .join(', ');
    if (kind === 'linear') return `linear-gradient(${angle}deg, ${text})`;
    if (kind === 'radial') return `radial-gradient(circle at 50% 50%, ${text})`;
    return `conic-gradient(from ${angle}deg at 50% 50%, ${text})`;
  }, [stops, kind, angle]);

  const addStop = () => {
    if (stops.length >= MAX_STOPS) {
      toast(`最多 ${MAX_STOPS} 个色标，保持渐变可读`, 'info');
      return;
    }
    setStops((current) => [...current, { id: makeStopId(), hex: newHex.toUpperCase(), locked: false, manual: true }]);
  };

  const removeStop = (id: string) => {
    if (stops.length <= 1) {
      toast('至少保留 1 个色标，可重置为配色颜色', 'info');
      return;
    }
    setStops((current) => current.filter((stop) => stop.id !== id));
  };

  const toggleLock = (id: string) => {
    setStops((current) => current.map((stop) => (stop.id === id ? { ...stop, locked: !stop.locked } : stop)));
  };

  const updateStopHex = (id: string, hex: string) => {
    setStops((current) =>
      current.map((stop) => (stop.id === id ? { ...stop, hex: hex.toUpperCase(), manual: true } : stop))
    );
  };

  const reorder = (fromId: string, toId: string) => {
    setStops((current) => {
      const from = current.findIndex((stop) => stop.id === fromId);
      const to = current.findIndex((stop) => stop.id === toId);
      if (from < 0 || to < 0 || from === to) return current;
      const list = current.slice();
      const [moved] = list.splice(from, 1);
      list.splice(to, 0, moved);
      return list;
    });
  };

  const resetToScheme = () => {
    if (!scheme) {
      toast('先应用一个配色', 'info');
      return;
    }
    setStops(stopsFromScheme(scheme));
    toast('已重置为配色颜色', 'success');
  };

  const colorAt = (t: number): string => {
    const list = stops;
    if (!list.length) return '#000000';
    const scaled = t * Math.max(1, list.length - 1);
    const low = Math.min(list.length - 1, Math.floor(scaled));
    const high = Math.min(list.length - 1, low + 1);
    const local = scaled - low;
    const a = hexToRgb(list[low].hex) ?? { r: 0, g: 0, b: 0 };
    const b = hexToRgb(list[high].hex) ?? a;
    return rgbToHex({
      r: Math.round(a.r + (b.r - a.r) * local),
      g: Math.round(a.g + (b.g - a.g) * local),
      b: Math.round(a.b + (b.b - a.b) * local)
    });
  };

  const exportCss = () => {
    downloadText(
      `/* ${scheme?.name ?? '配色'} · 氛围预览 */\n.gradient {\n  background: ${gradientCss};\n}`,
      'scheme-mood.css',
      'text/css'
    );
    toast('CSS 渐变已导出', 'success');
  };

  const exportSvg = () => {
    const width = kind === 'conic' ? 800 : 1200;
    const height = kind === 'conic' ? 800 : 500;
    const stopTags = stops
      .map(
        (stop, index) =>
          `<stop offset="${((index / Math.max(1, stops.length - 1)) * 100).toFixed(1)}%" stop-color="${stop.hex}"/>`
      )
      .join('');
    let defs = '';
    let body = '';
    if (kind === 'linear') {
      const rad = (angle * Math.PI) / 180;
      const dx = Math.sin(rad);
      const dy = -Math.cos(rad);
      defs = `<linearGradient id="grad" x1="${(0.5 - dx / 2).toFixed(4)}" y1="${(0.5 - dy / 2).toFixed(4)}" x2="${(0.5 + dx / 2).toFixed(4)}" y2="${(0.5 + dy / 2).toFixed(4)}">${stopTags}</linearGradient>`;
      body = `<rect width="${width}" height="${height}" fill="url(#grad)"/>`;
    } else if (kind === 'radial') {
      defs = `<radialGradient id="grad" cx="50%" cy="50%" r="50%">${stopTags}</radialGradient>`;
      body = `<rect width="${width}" height="${height}" fill="url(#grad)"/>`;
    } else {
      const cx = width / 2;
      const cy = height / 2;
      const radius = Math.hypot(width, height);
      const paths: string[] = [];
      for (let i = 0; i < 180; i += 1) {
        const color = colorAt(i / 180);
        const start = (((i / 180) * 360 + angle - 90) * Math.PI) / 180;
        const end = ((((i + 1) / 180) * 360 + angle - 90) * Math.PI) / 180;
        const x1 = cx + radius * Math.cos(start);
        const y1 = cy + radius * Math.sin(start);
        const x2 = cx + radius * Math.cos(end);
        const y2 = cy + radius * Math.sin(end);
        paths.push(
          `<path d="M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z" fill="${color}"/>`
        );
      }
      body = paths.join('');
    }
    downloadText(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs>${defs}</defs>${body}</svg>`,
      `scheme-mood-${kind}.svg`,
      'image/svg+xml'
    );
    toast('SVG 渐变已导出', 'success');
  };

  const exportPng = async () => {
    const width = kind === 'conic' ? 800 : 1200;
    const height = kind === 'conic' ? 800 : 500;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      toast('当前浏览器不支持导出 PNG', 'error');
      return;
    }
    const rad = (angle * Math.PI) / 180;

    if (kind === 'linear') {
      const dx = Math.sin(rad);
      const dy = -Math.cos(rad);
      const length = Math.abs(width * dx) + Math.abs(height * dy);
      const gradient = ctx.createLinearGradient(
        width / 2 - (dx * length) / 2,
        height / 2 - (dy * length) / 2,
        width / 2 + (dx * length) / 2,
        height / 2 + (dy * length) / 2
      );
      stops.forEach((stop, index) => gradient.addColorStop(index / Math.max(1, stops.length - 1), stop.hex));
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    } else if (kind === 'radial') {
      const gradient = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.max(width, height) / 2);
      stops.forEach((stop, index) => gradient.addColorStop(index / Math.max(1, stops.length - 1), stop.hex));
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    } else {
      const cx = width / 2;
      const cy = height / 2;
      const radius = Math.hypot(width, height);
      for (let deg = 0; deg < 360; deg += 0.5) {
        const color = colorAt((deg / 360) % 1);
        const start = ((deg + angle - 90) * Math.PI) / 180;
        const end = ((deg + angle - 90 + 0.7) * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, start, end);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
      }
    }

    try {
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => (result ? resolve(result) : reject(new Error('PNG 编码失败'))), 'image/png');
      });
      downloadBlob(blob, `scheme-mood-${kind}.png`);
      toast('PNG 渐变已导出', 'success');
    } catch {
      toast('PNG 导出失败，请重试', 'error');
    }
  };

  const copyCss = () => {
    void navigator.clipboard.writeText(`background: ${gradientCss};`);
    toast('已复制 CSS', 'success');
  };

  const body =
    scheme === null ? (
      <p className={expanded ? 'tiny faint' : 'tiny faint mt-12'}>先应用一个配色</p>
    ) : (
      <div className={expanded ? undefined : 'mt-12'}>
          <div className="gradient-preview" style={{ background: gradientCss }} />
          <div className="gradient-stops mt-12">
            {stops.map((stop, index) => (
              <i key={`${stop.id}-${index}`} style={{ background: stop.hex }} title={stop.hex} />
            ))}
          </div>
          <div className="flex between wrap mt-12">
            <span className="mono tiny faint">{stops.map((stop) => stop.hex).join(' → ')}</span>
            <span className="tiny faint">
              {stops.length} 个色标 · {kind.toUpperCase()}
            </span>
          </div>

          <div className="flex between wrap mt-12">
            <div className="segmented">
              <button className={kind === 'linear' ? 'active' : ''} onClick={() => setKind('linear')}>
                线性
              </button>
              <button className={kind === 'radial' ? 'active' : ''} onClick={() => setKind('radial')}>
                径向
              </button>
              <button className={kind === 'conic' ? 'active' : ''} onClick={() => setKind('conic')}>
                圆锥
              </button>
            </div>
            <div className="flex wrap">
              <button className="btn btn-sm" onClick={exportCss}>
                导出 CSS
              </button>
              <button className="btn btn-sm" onClick={exportSvg}>
                导出 SVG
              </button>
              <button className="btn btn-sm btn-primary" onClick={() => void exportPng()}>
                导出 PNG
              </button>
            </div>
          </div>

          <div className="field mt-12">
            <label className="field-label" htmlFor="scheme-preview-angle">
              角度 / 起始角 {angle}°
            </label>
            <input
              id="scheme-preview-angle"
              className="range"
              type="range"
              min={0}
              max={360}
              value={angle}
              onChange={(event) => setAngle(Number(event.target.value))}
            />
          </div>

          <div className="hairline" />

          <div className="flex between wrap mt-12">
            <h3 className="card-title">色标</h3>
            <span className="badge">{stops.filter((stop) => stop.locked).length} 锁定</span>
          </div>
          <div className="gradient-stop-list mt-12">
            {stops.map((stop, index) => (
              <div
                className={`gradient-stop-row ${stop.locked ? 'locked' : ''}`}
                key={stop.id}
                draggable
                onDragStart={() => setDragId(stop.id)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragId) reorder(dragId, stop.id);
                  setDragId(null);
                }}
                onDragEnd={() => setDragId(null)}
              >
                <span className="drag-handle" title="拖拽排序">
                  ⋮⋮
                </span>
                <span className="gradient-stop-dot" style={{ background: stop.hex }} />
                <input
                  type="color"
                  value={stop.hex}
                  onChange={(event) => updateStopHex(stop.id, event.target.value)}
                  aria-label={`色标 ${index + 1} 颜色`}
                  style={{ width: 34, height: 28, border: '1px solid var(--line)', borderRadius: 6, background: 'transparent', padding: 2 }}
                />
                <span className="mono tiny">{stop.hex}</span>
                <span className="tiny faint">
                  {((index / Math.max(1, stops.length - 1)) * 100).toFixed(0)}%
                </span>
                <button
                  className={`btn btn-sm ${stop.locked ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => toggleLock(stop.id)}
                >
                  {stop.locked ? '已锁定' : '锁定'}
                </button>
                <button className="icon-btn" onClick={() => removeStop(stop.id)} aria-label={`移除色标 ${stop.hex}`}>
                  ×
                </button>
              </div>
            ))}
          </div>

          <div className="flex wrap mt-12">
            <input
              type="color"
              value={newHex}
              onChange={(event) => setNewHex(event.target.value.toUpperCase())}
              aria-label="新色标颜色"
              style={{ width: 36, height: 30, border: '1px solid var(--line)', borderRadius: 7, background: 'transparent', padding: 2 }}
            />
            <button className="btn btn-sm" onClick={addStop}>
              添加色标
            </button>
            <button className="btn btn-sm" onClick={resetToScheme}>
              重置为方案颜色
            </button>
            <button
              className="btn btn-sm btn-ghost"
              onClick={() => setStops((current) => current.map((stop) => ({ ...stop, locked: false })))}
            >
              全部解锁
            </button>
          </div>

          <div className="hairline" />

          <div className="card-head">
            <h3 className="card-title">CSS</h3>
            <button className="btn btn-sm btn-ghost" onClick={copyCss}>
              复制
            </button>
          </div>
          <pre className="code-block">{`background: ${gradientCss};`}</pre>
          <p className="tiny faint mt-8">
            预览只读取当前配色颜色，不会写回色板；配色颜色变化时色标同步更新，锁定或手动改过的色标保持不变。
          </p>
        </div>
    );

  if (expanded) {
    return <section className="card scheme-preview is-expanded">{body}</section>;
  }

  return (
    <details className="card scheme-preview">
      <summary className="scheme-check-summary">氛围预览</summary>
      {body}
    </details>
  );
}
