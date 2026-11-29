import { useMemo, useState } from 'react';
import { aggregateBoard, harmonyReferencePoints } from '../lib/board';
import type { HarmonyType, Scheme } from '../lib/types';
import { HARMONY_LABELS } from '../lib/types';
import { hexToRgb, rgbToOklch } from '../lib/color';
import { contrastHex } from '../lib/contrast';

export interface HueDistributionProps {
  scheme: Scheme | null;
}

const HARMONY_CHOICES: HarmonyType[] = [
  'analogous',
  'complementary',
  'triadic',
  'tetradic',
  'split',
  'monochrome'
];

export default function HueDistribution({ scheme }: HueDistributionProps) {
  const [showSuggestion, setShowSuggestion] = useState(false);
  const [harmony, setHarmony] = useState<HarmonyType>('analogous');
  const [baseId, setBaseId] = useState('');

  const colors = scheme?.colors ?? [];

  const aggregate = useMemo(
    () =>
      scheme
        ? aggregateBoard({
            id: scheme.id,
            name: scheme.name,
            colors: scheme.colors.map((color) => ({
              id: color.id,
              hex: color.hex,
              name: color.name,
              tags: [],
              locked: color.locked,
              source: color.source,
              createdAt: scheme.createdAt
            })),
            groups: [],
            createdAt: scheme.createdAt,
            updatedAt: scheme.updatedAt
          })
        : null,
    [scheme]
  );

  const points = useMemo(
    () =>
      colors
        .map((color) => {
          const rgb = hexToRgb(color.hex);
          if (!rgb) return null;
          const lch = rgbToOklch(rgb);
          const radius = Math.min(46, 4 + (lch.c / 0.37) * 42);
          const rad = (lch.h * Math.PI) / 180;
          return {
            id: color.id,
            hex: color.hex,
            name: color.role || color.name,
            lch,
            left: 50 + radius * Math.sin(rad),
            top: 50 - radius * Math.cos(rad),
            size: 8 + lch.l * 12,
            ink: contrastHex(color.hex, '#000000') >= contrastHex(color.hex, '#FFFFFF') ? '#111' : '#fff'
          };
        })
        .filter((point): point is NonNullable<typeof point> => !!point),
    [colors]
  );

  const baseColor = colors.find((color) => color.id === baseId) ?? colors[0];
  const references = useMemo(
    () => (baseColor ? harmonyReferencePoints(baseColor.hex, harmony) : []),
    [baseColor, harmony]
  );

  if (!scheme || !aggregate) {
    return (
      <div className="hue-distribution">
        <p className="tiny faint">还没有方案可用于色相分布，先应用一个方案。</p>
      </div>
    );
  }

  return (
    <section className="hue-distribution">
      <div className="card-head">
        <div>
          <h3 className="card-title">色相分布</h3>
          <p className="card-sub">角度 = 色相 · 半径 = 彩度 · 点大小 = 明度 · 只读，不写回方案</p>
        </div>
        <span className="badge">{aggregate.count} 色 · {aggregate.dominantBand}</span>
      </div>

      <div className="hue-layout">
        <div>
          <div className="hue-wheel">
            {points.map((point) => (
              <span
                key={point.id}
                className="hue-point"
                style={{
                  left: `${point.left}%`,
                  top: `${point.top}%`,
                  width: point.size,
                  height: point.size,
                  background: point.hex,
                  borderColor: point.ink
                }}
                title={`${point.name} ${point.hex} · H ${point.lch.h.toFixed(0)}° · C ${point.lch.c.toFixed(2)}`}
              />
            ))}
            {showSuggestion && baseColor ? (
              <svg className="hue-overlay" viewBox="0 0 100 100" aria-hidden="true">
                {references.map((reference, index) => {
                  const radius = Math.min(46, 4 + (reference.chroma / 0.37) * 42);
                  const rad = (reference.hue * Math.PI) / 180;
                  const x = 50 + radius * Math.sin(rad);
                  const y = 50 - radius * Math.cos(rad);
                  return (
                    <g key={`${reference.label}-${index}`}>
                      <line x1={50} y1={50} x2={x} y2={y} stroke="rgba(255,255,255,0.5)" strokeWidth={0.4} strokeDasharray="1.6 1.6" />
                      <circle cx={x} cy={y} r={2.2} fill={reference.hex} stroke="#fff" strokeWidth={0.6} />
                    </g>
                  );
                })}
              </svg>
            ) : null}
          </div>
          <p className="tiny faint mt-8">
            色点全部来自当前方案颜色。圆心附近为低彩度中性色。
          </p>
        </div>

        <div className="hue-side">
          <div className="stat-row">
            <div className="stat">
              <div className="stat-label">色相跨度</div>
              <div className="stat-value">{aggregate.hueSpan.toFixed(0)}°</div>
            </div>
            <div className="stat">
              <div className="stat-label">平均彩度</div>
              <div className="stat-value">{aggregate.avgChroma.toFixed(2)}</div>
            </div>
            <div className="stat">
              <div className="stat-label">平均明度</div>
              <div className="stat-value">{aggregate.avgLightness.toFixed(2)}</div>
            </div>
            <div className="stat">
              <div className="stat-label">主导色相</div>
              <div className="stat-value" style={{ fontSize: 15 }}>{aggregate.dominantBand}</div>
            </div>
          </div>

          <div className="warm-cool-bar mt-12">
            <span className="warm" style={{ flex: Math.max(0.01, aggregate.warmRatio) }} title={`暖色 ${(aggregate.warmRatio * 100).toFixed(0)}%`} />
            <span className="neutral" style={{ flex: Math.max(0.01, aggregate.neutralRatio) }} title={`中性 ${(aggregate.neutralRatio * 100).toFixed(0)}%`} />
            <span className="cool" style={{ flex: Math.max(0.01, aggregate.coolRatio) }} title={`冷色 ${(aggregate.coolRatio * 100).toFixed(0)}%`} />
          </div>
          <div className="flex between tiny faint mt-8">
            <span>暖 {(aggregate.warmRatio * 100).toFixed(0)}%</span>
            <span>中性 {(aggregate.neutralRatio * 100).toFixed(0)}%</span>
            <span>冷 {(aggregate.coolRatio * 100).toFixed(0)}%</span>
          </div>

          <div className="field mt-12">
            <label className="field-label">明度分布</label>
            <div className="lightness-bars">
              {aggregate.lightnessBuckets.map((bucket) => (
                <div className="lightness-row" key={bucket.label}>
                  <span className="tiny faint">{bucket.label}</span>
                  <div className="lightness-track">
                    <span style={{ width: `${(bucket.ratio * 100).toFixed(1)}%` }} />
                  </div>
                  <span className="mono tiny faint">{bucket.count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="field mt-12">
            <div className="flex between">
              <label className="field-label">和谐参考叠加</label>
              <label className="flex tiny muted" style={{ cursor: 'pointer' }}>
                <input type="checkbox" checked={showSuggestion} onChange={(event) => setShowSuggestion(event.target.checked)} />
                显示
              </label>
            </div>
            <div className="flex wrap mt-8">
              <select
                className="select"
                value={baseColor?.id ?? ''}
                onChange={(event) => setBaseId(event.target.value)}
                style={{ width: 132 }}
                aria-label="参考基准色"
              >
                {colors.map((color) => (
                  <option key={color.id} value={color.id}>{color.role} · {color.name}</option>
                ))}
              </select>
              <select
                className="select"
                value={harmony}
                onChange={(event) => setHarmony(event.target.value as HarmonyType)}
                style={{ width: 118 }}
                aria-label="和谐类型"
              >
                {HARMONY_CHOICES.map((type) => (
                  <option key={type} value={type}>{HARMONY_LABELS[type]}</option>
                ))}
              </select>
            </div>
            <p className="tiny faint mt-8">
              参考点只画在色相环上，不会改动方案颜色。
            </p>
          </div>
        </div>
      </div>

      <div className="section-divider">整体氛围 · 基于当前方案，只读</div>
      <p className="small muted" style={{ margin: 0 }}>{aggregate.moodText}</p>
      <div className="tiny faint mt-8">
        平均色相 {aggregate.avgHue.toFixed(0)}° · 平均明度 {aggregate.avgLightness.toFixed(2)} · 平均彩度 {aggregate.avgChroma.toFixed(2)} · 最高频色相区间「{aggregate.dominantBand}」
      </div>
    </section>
  );
}