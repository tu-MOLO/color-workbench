import { useMemo, useRef, useState, type RefObject } from 'react';
import { useApp } from '../store';
import type { HarmonyType } from '../lib/types';
import { CVD_LABELS, HARMONY_LABELS, PALETTE_ROLES, ROLE_LABELS } from '../lib/types';
import { buildRoles, HARMONY_OFFSETS, HARMONY_ORDER } from '../lib/harmony';
import { detectCvdRisks } from '../lib/cvd';
import { downloadBlob, downloadText } from '../lib/export';
import { contrastHex } from '../lib/contrast';
import { hexToRgb, hslToRgb, oklchToHex, rgbToHex, rgbToHsl, rgbToOklch, clamp } from '../lib/color';

const COLORS = ['方案主色', '方案强调色', '方案文字色', '方案表面色'];

const SAMPLE_CSV = `月份,营收,成本,利润
一月,120,72,48
二月,158,88,70
三月,142,81,61
四月,196,104,92
五月,231,118,113
六月,268,136,132`;

interface ChartSeries {
  name: string;
  values: number[];
}

interface ChartData {
  labels: string[];
  series: ChartSeries[];
}

function normalizeJsonChart(value: unknown): ChartData | { error: string } {
  if (Array.isArray(value)) {
    if (!value.length) return { error: 'JSON 数组为空' };
    const rows = value as Array<{ label?: unknown; values?: unknown }>;
    if (!rows.every((row) => row && Array.isArray(row.values))) {
      return { error: 'JSON 数组项需为 { label, values: [..] }' };
    }
    const labels = rows.map((row, index) => String(row.label ?? `分类 ${index + 1}`));
    const seriesCount = Math.max(...rows.map((row) => (row.values as unknown[]).length));
    if (labels.length > 12) return { error: '分类最多 12 个' };
    if (seriesCount < 1 || seriesCount > 4) return { error: '系列数量需为 1–4' };
    return {
      labels,
      series: Array.from({ length: seriesCount }, (_, index) => ({
        name: `系列 ${index + 1}`,
        values: rows.map((row) => {
          const value = Number((row.values as unknown[])[index]);
          return Number.isFinite(value) ? Math.max(0, value) : 0;
        })
      }))
    };
  }
  if (value && typeof value === 'object') {
    const obj = value as { labels?: unknown; series?: unknown };
    if (Array.isArray(obj.labels) && Array.isArray(obj.series)) {
      const labels = obj.labels.map((label) => String(label));
      if (!labels.length || labels.length > 12) return { error: 'labels 需为 1–12 项' };
      if (!obj.series.length || obj.series.length > 4) return { error: 'series 需为 1–4 组' };
      const series = (obj.series as Array<{ name?: unknown; values?: unknown }>).map((item, index) => {
        const values = Array.isArray(item?.values) ? (item.values as unknown[]) : [];
        return {
          name: String(item?.name ?? `系列 ${index + 1}`),
          values: labels.map((_, valueIndex) => {
            const value = Number(values[valueIndex]);
            return Number.isFinite(value) ? Math.max(0, value) : 0;
          })
        };
      });
      if (series.some((item) => item.values.length !== labels.length)) {
        return { error: '每个系列的 values 长度需与 labels 一致' };
      }
      return { labels, series };
    }
  }
  return { error: 'JSON 需为 [{label, values}] 或 {labels, series}' };
}

function parseChartData(text: string): ChartData | { error: string } {
  const trimmed = text.trim();
  if (!trimmed) return { error: '请粘贴 CSV / TSV / JSON 数据' };
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      return normalizeJsonChart(JSON.parse(trimmed));
    } catch {
      return { error: 'JSON 解析失败，请检查格式' };
    }
  }
  const lines = trimmed.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return { error: '至少需要表头 + 1 行数据' };
  const header = lines[0].split(/[,\t]/).map((cell) => cell.trim());
  if (header.length < 2) return { error: '第一行需为「分类,系列1,系列2…」' };
  const rows = lines.slice(1).map((line) => line.split(/[,\t]/).map((cell) => cell.trim()));
  const labels = rows.map((row) => row[0] || '未命名');
  if (labels.length > 12) return { error: '分类最多 12 个' };
  const series = header.slice(1).map((name, index) => ({
    name: name || `系列 ${index + 1}`,
    values: rows.map((row) => {
      const value = Number(row[index + 1]);
      return Number.isFinite(value) ? Math.max(0, value) : 0;
    })
  }));
  if (series.length > 4) return { error: '系列最多 4 个' };
  return { labels, series };
}

function ChartSvg({
  data,
  type,
  colors,
  pieColors,
  svgRef,
  background,
  ink
}: {
  data: ChartData;
  type: 'line' | 'bar' | 'pie';
  colors: string[];
  pieColors: string[];
  svgRef: RefObject<SVGSVGElement>;
  background: string;
  ink: string;
}) {
  const W = 820, H = 400;
  const pad = { left: 52, right: 22, top: 26, bottom: 52 };
  const chartW = W - pad.left - pad.right;
  const chartH = H - pad.top - pad.bottom;
  const maxValue = Math.max(1, ...data.series.flatMap((series) => series.values));
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const font = 'system-ui, -apple-system, "Segoe UI", "PingFang SC", sans-serif';
  const textColor = ink;

  if (type === 'pie') {
    const series = data.series[0];
    const pool = pieColors.length ? pieColors : colors;
    const total = series.values.reduce((sum, value) => sum + value, 0) || 1;
    const cx = 260, cy = 205, radius = 132;
    let angle = -Math.PI / 2;
    const slices = series.values.map((value, index) => {
      const sweep = (value / total) * Math.PI * 2;
      const start = angle;
      const end = angle + sweep;
      angle = end;
      const x1 = cx + radius * Math.cos(start), y1 = cy + radius * Math.sin(start);
      const x2 = cx + radius * Math.cos(end), y2 = cy + radius * Math.sin(end);
      const large = sweep > Math.PI ? 1 : 0;
      return {
        d: `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${large} 1 ${x2} ${y2} Z`,
        color: pool[index % pool.length],
        value,
        label: data.labels[index],
        percent: Math.round((value / total) * 1000) / 10
      };
    });
    return (
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} xmlns="http://www.w3.org/2000/svg" role="img" aria-label="饼图">
        <rect width={W} height={H} fill={background} />
        {slices.map((slice, index) => (
          <path key={index} d={slice.d} fill={slice.color} stroke={background} strokeWidth={2} />
        ))}
        <text x={470} y={66} fill={ink} fontSize={12} fontWeight={600} fontFamily={font}>总计 {total}</text>
        {slices.map((slice, index) => (
          <g key={index} transform={`translate(${470}, ${92 + index * 44})`}>
            <rect width={12} height={12} rx={3} fill={slice.color} />
            <text x={20} y={11} fill={ink} fontSize={12} fontFamily={font}>{slice.label} · {slice.value}（{slice.percent}%）</text>
          </g>
        ))}
      </svg>
    );
  }

  const y = (value: number) => pad.top + chartH - (value / maxValue) * chartH;
  const groupWidth = chartW / data.labels.length;
  const dashPatterns = ['', '6 4', '2 4', '10 4 2 4'];

  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} xmlns="http://www.w3.org/2000/svg" role="img" aria-label="数据图表">
      <rect width={W} height={H} fill={background} />
      {ticks.map((tick) => {
        const value = maxValue * tick;
        const yPos = y(value);
        return (
          <g key={tick}>
            <line x1={pad.left} x2={W - pad.right} y1={yPos} y2={yPos} stroke={ink} strokeOpacity={0.18} strokeWidth={1} />
            <text x={pad.left - 10} y={yPos + 4} textAnchor="end" fill={textColor} fontSize={10} fontFamily={font}>{Math.round(value)}</text>
          </g>
        );
      })}
      {data.labels.map((label, index) => (
        <text
          key={`${label}-${index}`}
          x={pad.left + groupWidth * index + groupWidth / 2}
          y={H - 22}
          textAnchor="middle"
          fill={textColor}
          fontSize={11}
          fontFamily={font}
        >
          {label}
        </text>
      ))}
      {type === 'bar'
        ? data.series.map((series, seriesIndex) =>
            series.values.map((value, index) => {
              const barWidth = (groupWidth * 0.62) / data.series.length;
              const x = pad.left + groupWidth * index + groupWidth * 0.19 + seriesIndex * barWidth;
              const height = Math.max(1, (value / maxValue) * chartH);
              return (
                <g key={`${seriesIndex}-${index}`}>
                  <rect
                    x={x}
                    y={pad.top + chartH - height}
                    width={barWidth - 3}
                    height={height}
                    rx={3}
                    fill={colors[seriesIndex % colors.length]}
                    stroke={ink}
                    strokeOpacity={0.25}
                  />
                  {value > 0 ? (
                    <text x={x + (barWidth - 3) / 2} y={pad.top + chartH - height - 5} textAnchor="middle" fill={textColor} fontSize={9} fontFamily={font}>{value}</text>
                  ) : null}
                </g>
              );
            })
          )
        : data.series.map((series, seriesIndex) => {
            const points = series.values
              .map((value, index) => `${pad.left + groupWidth * index + groupWidth / 2},${y(value)}`)
              .join(' ');
            return (
              <g key={seriesIndex}>
                <polyline
                  points={points}
                  fill="none"
                  stroke={colors[seriesIndex % colors.length]}
                  strokeWidth={2.5}
                  strokeDasharray={dashPatterns[seriesIndex % dashPatterns.length]}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {series.values.map((value, index) => (
                  <circle
                    key={index}
                    cx={pad.left + groupWidth * index + groupWidth / 2}
                    cy={y(value)}
                    r={4}
                    fill={colors[seriesIndex % colors.length]}
                    stroke="#0F1114"
                    strokeWidth={1.5}
                  />
                ))}
              </g>
            );
          })}
      {data.series.map((series, index) => (
        <g key={`legend-${index}`} transform={`translate(${pad.left + index * 150}, ${H - 6})`}>
          <rect width={10} height={3} rx={1.5} y={-3} fill={colors[index % colors.length]} />
          <text x={16} y={0} fill={textColor} fontSize={10} fontFamily={font}>{series.name}</text>
        </g>
      ))}
    </svg>
  );
}

export function ChartPage() {
  const { palette, toast } = useApp();
  const [raw, setRaw] = useState(SAMPLE_CSV);
  const [type, setType] = useState<'line' | 'bar' | 'pie'>('bar');
  const svgRef = useRef<SVGSVGElement>(null);

  const parsed = useMemo(() => parseChartData(raw), [raw]);
  const parseError = 'error' in parsed ? parsed.error : null;
  const data = 'error' in parsed ? null : parsed;

  const colors = useMemo(() => {
    if (!data) return [];
    const roleColors = [palette.roles.primary, palette.roles.accent, palette.roles.text, palette.roles.surface]
      .filter((color, index, list) => list.indexOf(color) === index);
    return data.series.map((_, index) => roleColors[index % roleColors.length] ?? palette.roles.primary);
  }, [data, palette.roles]);

  const pieColors = useMemo(() => {
    if (!data) return [];
    const base = [palette.roles.primary, palette.roles.accent, palette.roles.text, palette.roles.surface]
      .filter((color, index, list) => list.indexOf(color) === index);
    if (!base.length) return [];
    const result: string[] = [];
    for (let index = 0; index < data.labels.length; index++) {
      if (index < base.length) {
        result.push(base[index]);
        continue;
      }
      const rgb = hexToRgb(base[index % base.length]);
      if (!rgb) {
        result.push(base[index % base.length]);
        continue;
      }
      const lch = rgbToOklch(rgb);
      const shift = Math.floor(index / base.length) * 0.12;
      result.push(oklchToHex({ l: clamp(lch.l - shift, 0.12, 0.96), c: lch.c, h: lch.h }));
    }
    return result;
  }, [data, palette.roles]);

  const seriesContrasts = useMemo(
    () => colors.map((color) => Math.round(contrastHex(color, palette.roles.background) * 100) / 100),
    [colors, palette.roles.background]
  );

  const risks = useMemo(() => detectCvdRisks(colors), [colors]);

  const exportSvg = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    downloadText(`<?xml version="1.0" encoding="UTF-8"?>\n${xml}`, 'chart.svg', 'image/svg+xml');
    toast('SVG 图表已导出', 'success');
  };

  const exportPng = async () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([xml], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('SVG 渲染失败'));
        image.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = 1640;
      canvas.height = 800;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 不可用');
      ctx.fillStyle = palette.roles.background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const png = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => result ? resolve(result) : reject(new Error('PNG 编码失败')), 'image/png');
      });
      downloadBlob(png, 'chart.png');
      toast('PNG 图表已导出', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'PNG 导出失败', 'error');
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const exportCsv = () => {
    if (!data) return;
    const header = ['分类', ...data.series.map((series) => series.name)].join(',');
    const lines = data.labels.map((label, index) => [label, ...data.series.map((series) => series.values[index])].join(','));
    downloadText([header, ...lines].join('\n'), 'chart-data.csv', 'text/csv');
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">数据图表试色</h1>
          <p className="page-desc">图表背景、文字与系列色直接使用当前方案（主色/强调色/文字色/表面色），并检测色盲可区分性。支持折线、柱状、饼图，导出 SVG / PNG / CSV。</p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={() => setRaw(SAMPLE_CSV)}>载入示例</button>
          <button className="btn" onClick={exportSvg}>导出 SVG</button>
          <button className="btn" onClick={exportPng}>导出 PNG</button>
          <button className="btn" onClick={exportCsv}>导出 CSV</button>
        </div>
      </div>

      <div className="workbench-grid">
        <div className="workbench-main">
          <section className="card">
            <div className="card-head">
              <h3 className="card-title">图表预览</h3>
              <div className="segmented">
                <button className={type === 'line' ? 'active' : ''} onClick={() => setType('line')}>折线</button>
                <button className={type === 'bar' ? 'active' : ''} onClick={() => setType('bar')}>柱状</button>
                <button className={type === 'pie' ? 'active' : ''} onClick={() => setType('pie')}>饼图</button>
              </div>
            </div>
            {data ? (
              <div className="chart-area" style={{ background: palette.roles.background }}>
                <ChartSvg
                  data={data}
                  type={type}
                  colors={colors}
                  pieColors={pieColors}
                  svgRef={svgRef}
                  background={palette.roles.background}
                  ink={palette.roles.text}
                />
              </div>
            ) : (
              <div className="empty-state">{parseError}</div>
            )}
            {type === 'pie' && data && data.series.length > 1 ? (
              <p className="tiny" style={{ color: 'var(--warn)', marginTop: 8 }}>
                饼图仅绘制第一个系列「{data.series[0].name}」，其余 {data.series.length - 1} 个系列未参与；可切换到折线 / 柱状查看全部系列。
              </p>
            ) : null}
            <p className="tiny faint mt-8">
              非颜色编码：折线使用不同虚线样式、柱状直接标注数值、饼图附文字图例。图表背景、坐标文字与系列色都直接使用当前方案，改色后实时重算。
            </p>
          </section>

          <section className="card">
            <div className="card-head">
              <h3 className="card-title">数据源</h3>
              <span className="tiny faint">CSV / TSV / JSON · 首列表头为分类</span>
            </div>
            <textarea className="textarea mono" style={{ minHeight: 160 }} value={raw} onChange={(event) => setRaw(event.target.value)} spellCheck={false} />
            <p className="tiny faint mt-8">
              限制：≤12 个分类、≤4 个系列；空值按 0 处理。当前 {data ? `${data.labels.length} 分类 / ${data.series.length} 系列` : '解析失败'}。
              JSON 支持数组形式（label + values）与 labels/series 对象形式。
            </p>
          </section>
        </div>

        <div className="workbench-side">
          <section className="card">
            <div className="card-head">
              <h3 className="card-title">{type === 'pie' ? '分类配色' : '系列配色'}</h3>
              <span className="badge">{type === 'pie' ? `${pieColors.length} 分类` : `${colors.length} 系列`}</span>
            </div>
            {type === 'pie' ? (
              <div className="col">
                {data?.labels.map((label, index) => {
                  const color = pieColors[index % Math.max(1, pieColors.length)] ?? palette.roles.primary;
                  const ratio = Math.round(contrastHex(color, palette.roles.background) * 100) / 100;
                  return (
                    <div key={`${label}-${index}`} className="flex between" style={{ padding: '7px 9px', border: '1px solid var(--line)', borderRadius: 8, background: 'var(--bg-soft)' }}>
                      <span className="flex small">
                        <span style={{ width: 14, height: 14, borderRadius: 4, background: color }} />
                        <span>{label}</span>
                      </span>
                      <span className={`mono tiny ${ratio < 3 ? 'chart-contrast-warn' : ''}`}>
                        {color} · {ratio.toFixed(2)}:1
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="col">
                {data?.series.map((series, index) => (
                  <div key={series.name} className="flex between" style={{ padding: '7px 9px', border: '1px solid var(--line)', borderRadius: 8, background: 'var(--bg-soft)' }}>
                    <span className="flex small">
                      <span style={{ width: 14, height: 14, borderRadius: 4, background: colors[index % colors.length] }} />
                      <span>{series.name} <span className="tiny faint">· {COLORS[index % COLORS.length]}</span></span>
                    </span>
                    <span className={`mono tiny ${seriesContrasts[index] < 3 ? 'chart-contrast-warn' : ''}`}>
                      {colors[index % colors.length]} · {seriesContrasts[index].toFixed(2)}:1
                    </span>
                  </div>
                ))}
              </div>
            )}
            <p className="tiny faint mt-12">
              {type === 'pie'
                ? '饼图按分类上色：颜色依次取方案主色、强调色、文字色、表面色，分类超过 4 个时自动生成同色相明度变体；仅绘制第一个系列的数据。'
                : `来源：当前方案「${palette.name}」。系列色依次取主色、强调色、文字色、表面色，图表背景与坐标文字也使用方案颜色；若系列色与背景对比 <3:1，图例会标红，建议先在工作台修复。`}
            </p>
          </section>

          <section className="card">
            <div className="card-head">
              <h3 className="card-title">色盲可区分性</h3>
              <span className={`badge ${risks.length ? 'warn' : 'ok'}`}>{risks.length ? `${risks.length} 组风险` : '通过'}</span>
            </div>
            {risks.length ? (
              <div className="risk-list">
                {risks.slice(0, 5).map((risk, index) => (
                  <div className="risk-item" key={`${risk.a}-${risk.b}-${risk.type}-${index}`}>
                    <div className="risk-pair">
                      <span className="dot" style={{ background: risk.a }} />
                      <span className="dot" style={{ background: risk.b }} />
                    </div>
                    <div className="risk-text">
                      <strong>{CVD_LABELS[risk.type]}</strong>
                      <div className="tiny faint">{risk.note}</div>
                    </div>
                    <span className={`badge ${risk.level === 'high' ? 'bad' : 'warn'}`}>ΔE {risk.distance}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="tiny faint">当前系列色在红色盲 / 绿色盲 / 蓝色盲视角下均保持 ΔE ≥ 18。</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

type GradientKind = 'linear' | 'radial' | 'conic';

const interpolate = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpHue = (a: number, b: number, t: number) => {
  let delta = b - a;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return (a + delta * t + 360) % 360;
};

export function GradientPage() {
  const { palette, toast } = useApp();
  const [kind, setKind] = useState<GradientKind>('linear');
  const [angle, setAngle] = useState(135);
  const [mode, setMode] = useState<'dual' | 'shades'>('dual');
  const [steps, setSteps] = useState(5);
  const [sourceMode, setSourceMode] = useState<'palette' | 'custom'>('palette');
  const [customStart, setCustomStart] = useState(palette.roles.primary);
  const [customEnd, setCustomEnd] = useState(palette.roles.accent);

  const base = sourceMode === 'custom'
    ? rgbToOklch(hexToRgb(customStart) ?? { r: 255, g: 107, b: 53 })
    : rgbToOklch(hexToRgb(palette.roles.primary)!);
  const accent = sourceMode === 'custom'
    ? rgbToOklch(hexToRgb(customEnd) ?? { r: 220, g: 85, b: 33 })
    : rgbToOklch(hexToRgb(palette.roles.accent)!);
  const hueDelta = Math.abs(((base.h - accent.h + 540) % 360) - 180);
  const stops = useMemo(() => {
    const list: string[] = [];
    for (let i = 0; i < steps; i++) {
      const t = steps === 1 ? 0 : i / (steps - 1);
      const h = mode === 'dual' ? lerpHue(base.h, accent.h, t) : base.h;
      const l = mode === 'dual' ? interpolate(base.l, accent.l, t) : interpolate(Math.max(0.18, base.l - 0.22), Math.min(0.95, base.l + 0.22), t);
      const c = mode === 'dual' ? interpolate(base.c, accent.c, t) : base.c;
      list.push(oklchToHex({ l, c, h }));
    }
    return list;
  }, [steps, mode, base.h, base.l, base.c, accent.h, accent.l, accent.c]);

  const gradientCss = useMemo(() => {
    const stopText = stops.map((color, index) => `${color} ${((index / Math.max(1, stops.length - 1)) * 100).toFixed(1)}%`).join(', ');
    if (kind === 'linear') return `linear-gradient(${angle}deg, ${stopText})`;
    if (kind === 'radial') return `radial-gradient(circle at 50% 50%, ${stopText})`;
    return `conic-gradient(from ${angle}deg at 50% 50%, ${stopText})`;
  }, [kind, angle, stops]);

  const exportCss = () => {
    const css = `/* 配色工作台 · 渐变导出 */\n.gradient {\n  background: ${gradientCss};\n}\n\n/* 回退（不支持 OKLCH 的浏览器）已使用 HEX 色标，可直接使用 */`;
    downloadText(css, 'gradient.css', 'text/css');
    toast('CSS 渐变已导出', 'success');
  };

  const colorAt = (t: number): string => {
    const scaled = t * Math.max(1, stops.length - 1);
    const low = Math.min(stops.length - 1, Math.floor(scaled));
    const high = Math.min(stops.length - 1, low + 1);
    const local = scaled - low;
    const a = hexToRgb(stops[low])!;
    const b = hexToRgb(stops[high])!;
    return rgbToHex({
      r: Math.round(a.r + (b.r - a.r) * local),
      g: Math.round(a.g + (b.g - a.g) * local),
      b: Math.round(a.b + (b.b - a.b) * local)
    });
  };

  const exportSvg = () => {
    const width = kind === 'conic' ? 800 : 1200;
    const height = kind === 'conic' ? 800 : 400;
    const stopTags = stops
      .map(
        (color, index) =>
          `<stop offset="${((index / Math.max(1, stops.length - 1)) * 100).toFixed(1)}%" stop-color="${color}"/>`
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
      const sectors = 180;
      const paths: string[] = [];
      for (let i = 0; i < sectors; i++) {
        const color = colorAt(i / sectors);
        const start = (((i / sectors) * 360 + angle - 90) * Math.PI) / 180;
        const end = ((((i + 1) / sectors) * 360 + angle - 90) * Math.PI) / 180;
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
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs>${defs}</defs>${body}</svg>`;
    downloadText(svg, `gradient-${kind}.svg`, 'image/svg+xml');
    toast('SVG 渐变已导出', 'success');
  };

  const exportPng = async () => {
    const width = kind === 'conic' ? 800 : 1200;
    const height = kind === 'conic' ? 800 : 400;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rad = (angle * Math.PI) / 180;
    if (kind === 'linear') {
      const dx = Math.sin(rad), dy = -Math.cos(rad);
      const len = Math.abs(width * dx) + Math.abs(height * dy);
      const gradient = ctx.createLinearGradient(
        width / 2 - (dx * len) / 2,
        height / 2 - (dy * len) / 2,
        width / 2 + (dx * len) / 2,
        height / 2 + (dy * len) / 2
      );
      stops.forEach((color, index) => gradient.addColorStop(index / Math.max(1, stops.length - 1), color));
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    } else if (kind === 'radial') {
      const gradient = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.max(width, height) / 2);
      stops.forEach((color, index) => gradient.addColorStop(index / Math.max(1, stops.length - 1), color));
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    } else {
      const cx = width / 2, cy = height / 2;
      const radius = Math.hypot(width, height);
      for (let deg = 0; deg < 360; deg += 0.5) {
        const t = (deg / 360) % 1;
        const scaled = t * (stops.length - 1);
        const low = Math.floor(scaled);
        const high = Math.min(stops.length - 1, low + 1);
        const localT = scaled - low;
        const c1 = hexToRgb(stops[low])!;
        const c2 = hexToRgb(stops[high])!;
        const color = rgbToHex({
          r: Math.round(interpolate(c1.r, c2.r, localT)),
          g: Math.round(interpolate(c1.g, c2.g, localT)),
          b: Math.round(interpolate(c1.b, c2.b, localT))
        });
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
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error('PNG 编码失败')), 'image/png');
    });
    downloadBlob(blob, `gradient-${kind}.png`);
    toast('渐变 PNG 已导出', 'success');
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">渐变工坊</h1>
          <p className="page-desc">默认映射当前方案（主色 → 强调色），也可切到「自定义探索」自由选择两端颜色；OKLCH 插值，支持线性、径向、圆锥，导出 CSS / SVG / PNG。</p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={exportCss}>导出 CSS</button>
          <button className="btn" onClick={exportSvg}>导出 SVG</button>
          <button className="btn btn-primary" onClick={exportPng}>导出 PNG</button>
        </div>
      </div>

      <div className="workbench-grid">
        <div className="workbench-main">
          <section className="card">
            <div className="gradient-preview" style={{ background: gradientCss }} />
            <div className="gradient-stops mt-12">
              {stops.map((color, index) => <i key={`${color}-${index}`} style={{ background: color }} title={color} />)}
            </div>
            <div className="flex between wrap mt-12">
              <span className="mono tiny faint">{stops.join(' → ')}</span>
              <span className="tiny faint">{steps} 个色标 · OKLCH 插值 · {kind.toUpperCase()}</span>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h3 className="card-title">CSS</h3>
              <button className="btn btn-sm btn-ghost" onClick={() => { void navigator.clipboard.writeText(`background: ${gradientCss};`); toast('已复制 CSS', 'success'); }}>复制</button>
            </div>
            <pre className="code-block">{`background: ${gradientCss};`}</pre>
          </section>
        </div>

        <div className="workbench-side">
          <section className="card">
            <div className="card-head">
              <h3 className="card-title">渐变配置</h3>
            </div>
            <div className="field">
              <label className="field-label">颜色来源</label>
              <div className="segmented">
                <button className={sourceMode === 'palette' ? 'active' : ''} onClick={() => setSourceMode('palette')}>方案映射</button>
                <button className={sourceMode === 'custom' ? 'active' : ''} onClick={() => setSourceMode('custom')}>自定义探索</button>
              </div>
            </div>
            {sourceMode === 'custom' ? (
              <div className="field mt-12">
                <label className="field-label">自定义两端</label>
                <div className="flex wrap">
                  <label className="flex tiny muted">
                    起点
                    <input
                      type="color"
                      value={customStart}
                      onChange={(event) => setCustomStart(event.target.value.toUpperCase())}
                      style={{ width: 36, height: 28, border: '1px solid var(--line)', borderRadius: 6, background: 'transparent', padding: 2 }}
                    />
                  </label>
                  <label className="flex tiny muted">
                    终点
                    <input
                      type="color"
                      value={customEnd}
                      onChange={(event) => setCustomEnd(event.target.value.toUpperCase())}
                      style={{ width: 36, height: 28, border: '1px solid var(--line)', borderRadius: 6, background: 'transparent', padding: 2 }}
                    />
                  </label>
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() => {
                      setCustomStart(palette.roles.primary);
                      setCustomEnd(palette.roles.accent);
                    }}
                  >
                    载入方案两端
                  </button>
                </div>
                <span className="tiny mono faint">{customStart} → {customEnd}</span>
              </div>
            ) : null}
            <div className="field mt-12">
              <label className="field-label">类型</label>
              <div className="segmented">
                <button className={kind === 'linear' ? 'active' : ''} onClick={() => setKind('linear')}>线性</button>
                <button className={kind === 'radial' ? 'active' : ''} onClick={() => setKind('radial')}>径向</button>
                <button className={kind === 'conic' ? 'active' : ''} onClick={() => setKind('conic')}>圆锥</button>
              </div>
            </div>
            <div className="field mt-12">
              <label className="field-label">插值模式</label>
              <div className="segmented">
                <button className={mode === 'dual' ? 'active' : ''} onClick={() => setMode('dual')}>
                  {sourceMode === 'palette' ? '方案主色 → 强调色' : '起点 → 终点'}
                </button>
                <button className={mode === 'shades' ? 'active' : ''} onClick={() => setMode('shades')}>同色明度变化</button>
              </div>
            </div>
            <div className="field mt-12">
              <label className="field-label" htmlFor="grad-angle">角度 / 起始角 {angle}°</label>
              <input id="grad-angle" className="range" type="range" min={0} max={360} value={angle} onChange={(event) => setAngle(Number(event.target.value))} />
            </div>
            <div className="field mt-12">
              <label className="field-label" htmlFor="grad-steps">色标数量 {steps}</label>
              <input id="grad-steps" className="range" type="range" min={3} max={7} value={steps} onChange={(event) => setSteps(Number(event.target.value))} />
            </div>
            <div className="hairline" />
            <div className="tiny faint">
              {sourceMode === 'palette' ? (
                <>来源：当前方案「{palette.name}」的主色 <span className="mono">{palette.roles.primary}</span> → 强调色 <span className="mono">{palette.roles.accent}</span>。方案变化时渐变会实时重建。</>
              ) : (
                <>自定义探索：<span className="mono">{customStart}</span> → <span className="mono">{customEnd}</span>，使用 OKLCH 插值；方案变化不会覆盖自定义两端。</>
              )}
            </div>
            {mode === 'dual' && hueDelta < 30 ? (
              <p className="tiny" style={{ color: 'var(--warn)', marginTop: 8 }}>
                {sourceMode === 'palette' ? '主色与强调色' : '起点与终点'}色相接近（ΔH {hueDelta.toFixed(0)}°），过渡接近单色。可切换到「同色明度变化」，或调整两端颜色。
              </p>
            ) : null}
          </section>

          <section className="card">
            <div className="card-head">
              <h3 className="card-title">色标</h3>
            </div>
            <div className="col">
              {stops.map((color, index) => (
                <div className="flex between" key={`${color}-${index}`}>
                  <span className="flex mono tiny">
                    <span style={{ width: 14, height: 14, borderRadius: 4, background: color }} />
                    {color}
                  </span>
                  <span className="tiny faint">{((index / Math.max(1, stops.length - 1)) * 100).toFixed(0)}%</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export function WheelPage() {
  const { palette, applyPalette, setPrimaryColor, toast } = useApp();
  const initialHsl = rgbToHsl(hexToRgb(palette.roles.primary) ?? { r: 255, g: 107, b: 53 });
  const [hue, setHue] = useState(() => initialHsl.h);
  const [saturation, setSaturation] = useState(() => Math.max(10, Math.round(initialHsl.s)));
  const [lightness, setLightness] = useState(() => Math.round(initialHsl.l));
  const [harmony, setHarmony] = useState<HarmonyType>('triadic');
  const wheelRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const baseColor = rgbToHex(hslToRgb({ h: hue, s: saturation, l: lightness }));
  const derivedHues = useMemo(() => {
    const offsets = HARMONY_OFFSETS[harmony as keyof typeof HARMONY_OFFSETS] ?? [0];
    return offsets.map((offset) => ((hue + offset) % 360 + 360) % 360);
  }, [hue, harmony]);
  const generated = useMemo(() => buildRoles(baseColor, harmony), [baseColor, harmony]);

  const offsetOf = (h: number) => Math.round(((h - hue + 540) % 360) - 180);
  const commitPrimary = (nextHue: number, nextSaturation: number, nextLightness = lightness) => {
    setPrimaryColor(rgbToHex(hslToRgb({ h: nextHue, s: nextSaturation, l: nextLightness })), false);
  };

  const updateFromPointer = (clientX: number, clientY: number) => {
    const wheel = wheelRef.current;
    if (!wheel) return;
    const rect = wheel.getBoundingClientRect();
    const x = clientX - rect.left - rect.width / 2;
    const y = clientY - rect.top - rect.height / 2;
    const distance = Math.hypot(x, y);
    if (distance > rect.width / 2 + 4) return;
    const radius = Math.min(1, distance / (rect.width / 2));
    const deg = (Math.atan2(x, -y) * 180) / Math.PI;
    const normalized = (deg + 360) % 360;
    const nextSaturation = Math.max(6, Math.min(100, Math.round(radius * 100)));
    setHue(normalized);
    setSaturation(nextSaturation);
    commitPrimary(normalized, nextSaturation);
  };

  const marker = (h: number, index: number) => {
    const rad = (h * Math.PI) / 180;
    const radius = 6 + (saturation / 100) * 40;
    const color = index === 0 ? baseColor : rgbToHex(hslToRgb({ h, s: saturation, l: lightness }));
    return (
      <span
        key={`${h}-${index}`}
        className="wheel-marker"
        style={{
          left: `${50 + radius * Math.sin(rad)}%`,
          top: `${50 - radius * Math.cos(rad)}%`,
          background: color,
          width: index === 0 ? 20 : 14,
          height: index === 0 ? 20 : 14
        }}
        title={`色相 ${h.toFixed(0)}° · 饱和度 ${saturation}% · 明度 ${lightness}%`}
      />
    );
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">规则配色器</h1>
          <p className="page-desc">在色盘上自由拖动选色：角度改色相、半径改饱和度。按互补、类似、三角、矩形等关系实时派生预览，确认后再写入当前方案。</p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={() => {
            const hsl = rgbToHsl(hexToRgb(palette.roles.primary) ?? { r: 255, g: 107, b: 53 });
            setHue(hsl.h);
            setSaturation(Math.max(6, Math.round(hsl.s)));
            setLightness(Math.round(hsl.l));
          }}>回到方案主色</button>
          <button
            className="btn btn-primary"
            onClick={() => {
              applyPalette({
                ...palette,
                roles: generated.roles,
                harmony,
                sourceColor: baseColor,
                name: `${HARMONY_LABELS[harmony]} · 色环`,
                updatedAt: Date.now(),
                meta: { ...palette.meta, manuallyEdited: true }
              }, 'wheel');
              toast('色环结果已应用为当前方案', 'success');
            }}
          >
            应用为当前方案
          </button>
        </div>
      </div>

      <div className="card">
        <div className="wheel-wrap">
          <div>
            <div
              ref={wheelRef}
              className="wheel"
              style={{
                background: `radial-gradient(circle at 50% 50%, rgba(255,255,255,0.98) 0%, rgba(255,255,255,0.9) 7%, rgba(255,255,255,0) 60%), conic-gradient(from 0deg, ${Array.from({ length: 37 }, (_, index) => `hsl(${index * 10}, 85%, 55%)`).join(', ')})`
              }}
              onPointerDown={(event) => {
                dragging.current = true;
                event.currentTarget.setPointerCapture(event.pointerId);
                updateFromPointer(event.clientX, event.clientY);
              }}
              onPointerMove={(event) => {
                if (dragging.current) updateFromPointer(event.clientX, event.clientY);
              }}
              onPointerUp={() => { dragging.current = false; }}
              onPointerCancel={() => { dragging.current = false; }}
              role="application"
              aria-label="色相与饱和度色盘"
              tabIndex={0}
              onKeyDown={(event) => {
                const step = event.shiftKey ? 10 : 1;
                if (event.key === 'ArrowLeft') {
                  const next = (hue - step + 360) % 360;
                  setHue(next);
                  commitPrimary(next, saturation);
                }
                if (event.key === 'ArrowRight') {
                  const next = (hue + step) % 360;
                  setHue(next);
                  commitPrimary(next, saturation);
                }
                if (event.key === 'ArrowUp') {
                  const next = Math.min(100, saturation + 2);
                  setSaturation(next);
                  commitPrimary(hue, next);
                }
                if (event.key === 'ArrowDown') {
                  const next = Math.max(6, saturation - 2);
                  setSaturation(next);
                  commitPrimary(hue, next);
                }
              }}
            >
              <svg className="wheel-line" viewBox="0 0 100 100" aria-hidden="true">
                {derivedHues.map((h, index) => {
                  const rad = (h * Math.PI) / 180;
                  const markerRadius = 6 + (saturation / 100) * 40;
                  return (
                    <line
                      key={`${h}-${index}`}
                      x1={50}
                      y1={50}
                      x2={50 + markerRadius * Math.sin(rad)}
                      y2={50 - markerRadius * Math.cos(rad)}
                      stroke="rgba(255,255,255,0.32)"
                      strokeWidth={0.35}
                      strokeDasharray="1.4 1.4"
                    />
                  );
                })}
              </svg>
              {derivedHues.map(marker)}
            </div>
            <div className="flex between mt-12" style={{ width: 300 }}>
              <span className="tiny faint">色相 {hue.toFixed(0)}° · 饱和度 {saturation}%</span>
              <span className="tiny mono faint">{baseColor}</span>
            </div>
            <p className="tiny faint" style={{ width: 300, marginTop: 4 }}>
              圆盘内任意位置可拖动：角度改色相，半径改饱和度；明度用下方滑块。
            </p>
            <div className="field mt-8" style={{ width: 300 }}>
              <label className="field-label" htmlFor="wheel-sat">饱和度 {saturation}%</label>
              <input
                id="wheel-sat"
                className="range"
                type="range"
                min={6}
                max={100}
                value={saturation}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setSaturation(next);
                  commitPrimary(hue, next);
                }}
              />
              <label className="field-label" htmlFor="wheel-light">明度 {lightness}%</label>
              <input
                id="wheel-light"
                className="range"
                type="range"
                min={12}
                max={92}
                value={lightness}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setLightness(next);
                  commitPrimary(hue, saturation, next);
                }}
              />
            </div>
          </div>

          <div>
            <div className="card-head">
              <h3 className="card-title">和谐类型</h3>
              <span className="badge">{HARMONY_LABELS[harmony]}</span>
            </div>
            <div className="segmented" style={{ flexWrap: 'wrap' }}>
              {HARMONY_ORDER.map((type) => (
                <button key={type} className={harmony === type ? 'active' : ''} onClick={() => setHarmony(type)}>
                  {HARMONY_LABELS[type]}
                </button>
              ))}
            </div>

            <div className="field mt-16">
              <label className="field-label">圈选色相 · {derivedHues.length} 个</label>
              <div className="swatch-grid" style={{ gridTemplateColumns: `repeat(${derivedHues.length}, minmax(0, 1fr))` }}>
                {derivedHues.map((h, index) => {
                  const hex = rgbToHex(hslToRgb({ h, s: saturation, l: lightness }));
                  const ink = contrastHex(hex, '#000000') >= contrastHex(hex, '#FFFFFF') ? '#0A0A0A' : '#FFFFFF';
                  return (
                    <button
                      key={`${h}-${index}`}
                      className="swatch"
                      style={{ background: hex, color: ink, minHeight: 64, textShadow: 'none' }}
                      onClick={() => {
                        setHue(h);
                        setPrimaryColor(hex, false);
                      }}
                      title="点击以此色相为主色"
                    >
                      <span className="name">{index === 0 ? '主色相' : `派生 ${index}`}</span>
                      <span className="hex">{hex}</span>
                      <span className="ratio">H {h.toFixed(0)}°</span>
                    </button>
                  );
                })}
              </div>
              <p className="tiny faint mt-8">
                这些是色盘上圈选的色相（同饱和度 {saturation}% / 明度 {lightness}%）。下方语义色卡会在此基础上自动生成背景、表面、文字与强调角色，因此色值不等同于圈选色。
              </p>
            </div>

            <div className="field mt-16">
              <label className="field-label">语义色卡 · 应用后写入当前方案</label>
              <div className="role-grid">
                {PALETTE_ROLES.map((role) => (
                  <div className="role-cell" key={role}>
                    <span className="role-color" style={{ background: generated.roles[role], display: 'block' }} />
                    <span className="role-body">
                      <span className="role-name">{ROLE_LABELS[role]}</span>
                      <span className="role-hex">{generated.roles[role]}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="stat-row mt-12">
              <div className="stat">
                <div className="stat-label">文字 / 背景</div>
                <div className="stat-value">{contrastHex(generated.roles.text, generated.roles.background).toFixed(2)}</div>
              </div>
              <div className="stat">
                <div className="stat-label">主色 / 背景</div>
                <div className="stat-value">{contrastHex(generated.roles.primary, generated.roles.background).toFixed(2)}</div>
              </div>
              <div className="stat">
                <div className="stat-label">派生色数</div>
                <div className="stat-value">{derivedHues.length}</div>
              </div>
            </div>

            <p className="tiny faint mt-12">
              相对主色色相偏移：{derivedHues.map((h) => `${offsetOf(h) > 0 ? '+' : ''}${offsetOf(h)}°`).join(' / ')}。
              预览使用与智能配色相同的角色分配与自动对比度微调，点击「应用为当前方案」后才会覆盖工作台。
            </p>
            {generated.notes.length ? <p className="tiny" style={{ color: 'var(--warn)' }}>{generated.notes.join('；')}</p> : null}
            {generated.needsReview ? <p className="tiny" style={{ color: 'var(--warn)' }}>该几何关系在当前明度下存在对比度风险，建议调整明度或改用其他类型。</p> : null}
          </div>
        </div>
      </div>
    </div>
  );
}