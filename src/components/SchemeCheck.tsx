import { useEffect, useMemo, useState } from 'react';
import type { CvdType, Scheme, SchemeColor } from '../lib/types';
import { CVD_LABELS } from '../lib/types';
import { CVD_SIMULATION_TYPES, detectCvdRisks, simulateHex } from '../lib/cvd';
import { apcaLc, contrastHex, evaluateContrast } from '../lib/contrast';
import { repairCvdRisks, type SchemeRepairResult } from '../lib/scheme-repair';
import HueDistribution from './HueDistribution';
import '../pages/scheme-check.css';

export interface SchemeCheckProps {
  scheme: Scheme | null;
  expanded?: boolean;
  onApplyColors?: (colors: SchemeColor[]) => void;
}

export default function SchemeCheck({ scheme, expanded = false, onApplyColors }: SchemeCheckProps) {
  const colors = useMemo(() => (scheme ? scheme.colors.slice(0, 12) : []), [scheme]);
  const [fgId, setFgId] = useState('');
  const [bgId, setBgId] = useState('');
  const [cvdType, setCvdType] = useState<CvdType>('deuteranopia');
  const [repair, setRepair] = useState<SchemeRepairResult | null>(null);

  useEffect(() => {
    setRepair(null);
  }, [scheme]);

  const fg = colors.find((color) => color.id === fgId) ?? colors[0];
  const bg = colors.find((color) => color.id === bgId) ?? colors[1] ?? colors[0];
  const pair = fg && bg ? evaluateContrast(fg.hex, bg.hex) : null;
  const risks = useMemo(() => detectCvdRisks(colors.map((color) => color.hex)), [colors]);
  const currentRisks = risks.filter((risk) => risk.type === cvdType).slice(0, 8);
  const canOptimize = Boolean(scheme && onApplyColors && risks.length);

  const handleOptimize = () => {
    if (!scheme) return;
    setRepair(repairCvdRisks(scheme.colors));
  };

  const applyRepair = () => {
    if (!repair || !onApplyColors) return;
    onApplyColors(repair.colors);
    setRepair(null);
  };

  const repairPanel = repair ? (
    repair.after < repair.before ? (
      <div className="cvd-fix-panel">
        <div className="cvd-fix-verdict">
          <span className="badge warn">风险组数 {repair.before} → {repair.after}</span>
          <span className="tiny faint">锁定色不参与调整，应用后才写回配色</span>
        </div>
        <div className="cvd-fix-changes">
          {repair.changes.map((change) => (
            <div className="cvd-fix-change" key={change.id}>
              <span className="cvd-fix-role">{change.role}</span>
              <span className="cvd-fix-swatches">
                <span className="cvd-fix-chip" style={{ background: change.from }} title={`改前 ${change.from}`}>
                  {change.from}
                </span>
                <span className="cvd-fix-arrow">→</span>
                <span className="cvd-fix-chip" style={{ background: change.to }} title={`改后 ${change.to}`}>
                  {change.to}
                </span>
              </span>
              <span className="badge">ΔE {change.deltaE}</span>
            </div>
          ))}
        </div>
        <div className="cvd-fix-actions">
          <button className="btn btn-primary btn-sm" onClick={applyRepair}>应用到配色</button>
          <button className="btn btn-sm" onClick={() => setRepair(null)}>放弃</button>
        </div>
      </div>
    ) : (
      <div className="cvd-fix-panel">
        <p className="tiny faint">未找到明显更优的调整。</p>
        <div className="cvd-fix-actions">
          <button className="btn btn-sm" onClick={() => setRepair(null)}>放弃</button>
        </div>
      </div>
    )
  ) : null;

  const body = colors.length ? (
        <div className="scheme-check-body">
          <HueDistribution scheme={scheme} />

          <div>
            <div className="card-head">
              <div>
                <h3 className="card-title">对比度矩阵</h3>
                <p className="card-sub">行为前景、列为背景 · 点击单元格查看组合</p>
              </div>
              <span className="badge">WCAG 2.1</span>
            </div>
            <div className="matrix-wrap">
              <table className="matrix">
                <thead>
                  <tr>
                    <th>前景 \ 背景</th>
                    {colors.map((color) => (
                      <th key={color.id}>
                        <span className="flex" style={{ gap: 5 }}>
                          <span
                            style={{ width: 10, height: 10, borderRadius: 3, background: color.hex, display: 'inline-block' }}
                          />
                          {color.role}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {colors.map((row) => (
                    <tr key={row.id}>
                      <th>
                        <span className="flex" style={{ gap: 5 }}>
                          <span
                            style={{ width: 10, height: 10, borderRadius: 3, background: row.hex, display: 'inline-block' }}
                          />
                          {row.role}
                        </span>
                      </th>
                      {colors.map((column) => {
                        const ratio = contrastHex(row.hex, column.hex);
                        const cls = ratio >= 4.5 ? 'pass' : ratio >= 3 ? 'warn' : 'fail';
                        return (
                          <td key={column.id}>
                            <button
                              className={`matrix-cell ${cls}`}
                              onClick={() => {
                                setFgId(row.id);
                                setBgId(column.id);
                              }}
                              title={`${row.hex} on ${column.hex} · ${ratio.toFixed(2)}:1`}
                            >
                              <div className="ratio">{ratio.toFixed(2)}:1</div>
                              <div style={{ color: 'var(--muted)' }}>{evaluateContrast(row.hex, column.hex).label}</div>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="tiny faint mt-8">
              正文 AA ≥ 4.5:1、AAA ≥ 7:1；大文本 AA ≥ 3:1。最多显示前 12 色。
            </p>
          </div>

          <div className="grid-2">
            <div>
              <div className="card-head">
                <h3 className="card-title">当前组合</h3>
                <span className="badge">参考</span>
              </div>
              <div className="field">
                <label className="field-label">前景</label>
                <select className="select" value={fg?.id ?? ''} onChange={(event) => setFgId(event.target.value)}>
                  {colors.map((color) => (
                    <option key={color.id} value={color.id}>{color.role} · {color.hex}</option>
                  ))}
                </select>
              </div>
              <div className="field mt-8">
                <label className="field-label">背景</label>
                <select className="select" value={bg?.id ?? ''} onChange={(event) => setBgId(event.target.value)}>
                  {colors.map((color) => (
                    <option key={color.id} value={color.id}>{color.role} · {color.hex}</option>
                  ))}
                </select>
              </div>
              {fg && bg && pair ? (
                <>
                  <div className="contrast-preview mt-12" style={{ background: bg.hex, color: fg.hex }}>
                    {fg.role} {fg.hex} / {bg.role} {bg.hex}
                  </div>
                  <div className="stat-row mt-12">
                    <div className="stat">
                      <div className="stat-label">对比度</div>
                      <div className="stat-value">{pair.ratio.toFixed(2)}</div>
                    </div>
                    <div className="stat">
                      <div className="stat-label">等级</div>
                      <div className="stat-value" style={{ fontSize: 15 }}>{pair.label}</div>
                    </div>
                    <div className="stat">
                      <div className="stat-label">APCA</div>
                      <div className="stat-value">{apcaLc(fg.hex, bg.hex).toFixed(0)}</div>
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            <div>
              <div className="card-head">
                <h3 className="card-title">色盲视角与混淆预警</h3>
                <span className={`badge ${currentRisks.length ? 'warn' : 'ok'}`}>
                  {currentRisks.length ? `${currentRisks.length} 组风险` : '当前视角可区分'}
                </span>
              </div>
              <div className="segmented" style={{ flexWrap: 'wrap' }}>
                {CVD_SIMULATION_TYPES.map((type) => (
                  <button key={type} className={cvdType === type ? 'active' : ''} onClick={() => setCvdType(type)}>
                    {CVD_LABELS[type]}
                  </button>
                ))}
              </div>
              <div className="cvd-card mt-12">
                <div className="cvd-head">
                  <span>{CVD_LABELS[cvdType]}模拟</span>
                  <span className="tiny faint">Machado 2009 · severity 1.0</span>
                </div>
                <div className="cvd-strip">
                  {colors.map((color) => (
                    <i
                      key={color.id}
                      style={{ background: simulateHex(color.hex, cvdType) }}
                      title={`${color.role} → ${simulateHex(color.hex, cvdType)}`}
                    />
                  ))}
                </div>
              </div>
              {currentRisks.length ? (
                <div className="risk-list mt-12">
                  {currentRisks.map((risk, index) => (
                    <div className="risk-item" key={`${risk.a}-${risk.b}-${index}`}>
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
                <p className="tiny faint mt-8">当前视角未发现 ΔE &lt; 18 的高风险组合。</p>
              )}
              {canOptimize ? (
                <div className="cvd-fix mt-12">
                  <div className="cvd-fix-head">
                    <span className="tiny faint">生成调整候选并预览，确认后才写回配色</span>
                    <button className="btn btn-sm" onClick={handleOptimize}>一键优化</button>
                  </div>
                  {repairPanel}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
      <div className="scheme-check-body">
        <div className="empty-state">还没有配色可用于检查。先在上方生成并应用一套配色。</div>
      </div>
    );

  if (expanded) {
    return <section className="card scheme-check is-expanded">{body}</section>;
  }

  return (
    <details className="card scheme-check">
      <summary className="scheme-check-summary">
        <span className="scheme-check-title">
          <strong className="card-title">检查</strong>
          <span className="card-sub">
            {canOptimize ? '对比度、APCA 与色盲视角，可一键优化色盲风险' : '只读参考：对比度、APCA 与色盲视角，不会修改色板'}
          </span>
        </span>
        <span className="badge">{canOptimize ? '可优化' : '只读'}</span>
      </summary>
      {body}
    </details>
  );
}