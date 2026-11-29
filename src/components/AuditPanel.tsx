import { useMemo, useState } from 'react';
import { useApp } from '../store';
import type { PaletteRole, FixLogEntry } from '../lib/types';
import { PALETTE_ROLES, ROLE_LABELS, CVD_LABELS } from '../lib/types';
import { detectCvdRisks, simulateHex, CVD_SIMULATION_TYPES } from '../lib/cvd';
import { contrastHex, evaluateContrast, apcaLc } from '../lib/contrast';
import { fixAll, optimizeCvdScheme } from '../lib/fix';
import type { FixResult, CvdSchemeOptimizeResult } from '../lib/fix';

type FixItem = FixResult & { role: PaletteRole; id: string; label: string };

export default function AuditPanel() {
  const { palette, cvdType, setCvdType, commitPalette, setActiveRole, toast } = useApp();
  const [fixes, setFixes] = useState<FixItem[]>([]);
  const [snapshot, setSnapshot] = useState<Record<PaletteRole, string> | null>(null);
  const [snapshotLogLength, setSnapshotLogLength] = useState(0);
  const [schemeSuggestion, setSchemeSuggestion] = useState<CvdSchemeOptimizeResult | null>(null);
  const [cvdReason, setCvdReason] = useState('');

  const toLog = (fix: FixItem): FixLogEntry => ({
    at: Date.now(),
    role: fix.role,
    label: fix.label,
    before: fix.before,
    after: fix.after,
    beforeRatio: fix.beforeRatio,
    afterRatio: fix.afterRatio,
    deltaE: fix.deltaE,
    hueShift: fix.hueShift
  });

  const colors = useMemo(() => PALETTE_ROLES.map((role) => palette.roles[role]), [palette.roles]);
  const risks = useMemo(() => detectCvdRisks(colors), [colors]);
  const currentRisks = risks.filter((risk) => risk.type === cvdType).slice(0, 6);
  const roleNameOf = (hex: string) => {
    const index = colors.indexOf(hex);
    return index >= 0 ? ROLE_LABELS[PALETTE_ROLES[index]] : '颜色';
  };

  const foregrounds = [
    { key: 'text' as PaletteRole, label: '文字', hex: palette.roles.text },
    { key: 'primary' as PaletteRole, label: '主色', hex: palette.roles.primary },
    { key: 'accent' as PaletteRole, label: '强调', hex: palette.roles.accent }
  ];
  const backgrounds = [
    { key: 'background' as PaletteRole, label: '背景', hex: palette.roles.background },
    { key: 'surface' as PaletteRole, label: '表面', hex: palette.roles.surface }
  ];

  const failCount = foregrounds.reduce((sum, fg) => {
    const threshold = fg.key === 'text' ? 4.5 : 3;
    return sum + backgrounds.filter((bg) => contrastHex(fg.hex, bg.hex) < threshold).length;
  }, 0);

  const scanFixes = () => {
    setSnapshot({ ...palette.roles });
    setSnapshotLogLength(palette.meta?.fixLog?.length ?? 0);
    const results = fixAll(palette.roles);
    setFixes(results);
    if (!results.length) toast('当前方案没有需要修复的对比度组合', 'success');
    else toast(`找到 ${results.length} 个角色的修复建议，覆盖背景与表面`, 'info');
  };

  const applyOne = (fix: FixItem) => {
    commitPalette({
      ...palette,
      roles: { ...palette.roles, [fix.role]: fix.after },
      updatedAt: Date.now(),
      meta: {
        ...palette.meta,
        manuallyEdited: true,
        fixLog: [...(palette.meta?.fixLog ?? []), toLog(fix)]
      }
    });
    setFixes((list) => list.filter((item) => item.id !== fix.id));
    toast(`已应用「${fix.label}」修复`, 'success');
  };

  const applyAllFixes = () => {
    if (!fixes.length) return;
    const next = { ...palette.roles };
    for (const fix of fixes) next[fix.role] = fix.after;
    commitPalette({
      ...palette,
      roles: next,
      updatedAt: Date.now(),
      meta: {
        ...palette.meta,
        manuallyEdited: true,
        fixLog: [...(palette.meta?.fixLog ?? []), ...fixes.map(toLog)]
      }
    });
    setFixes([]);
    toast('已应用全部修复，可撤销', 'success');
  };

  const undo = () => {
    if (!snapshot) return;
    commitPalette({
      ...palette,
      roles: snapshot,
      updatedAt: Date.now(),
      meta: {
        ...palette.meta,
        manuallyEdited: true,
        fixLog: (palette.meta?.fixLog ?? []).slice(0, snapshotLogLength)
      }
    });
    setSnapshot(null);
    setFixes([]);
    toast('已撤销修复', 'info');
  };

  const optimizeCvd = () => {
    const result = optimizeCvdScheme(palette.roles);
    if (!result.roles) {
      setSchemeSuggestion(null);
      setCvdReason(result.suggestion);
      toast(result.suggestion, 'info');
      return;
    }
    setCvdReason('');
    setSchemeSuggestion(result);
  };

  const applyScheme = () => {
    if (!schemeSuggestion?.roles) return;
    const logEntries = schemeSuggestion.changes.map((change) => ({
      at: Date.now(),
      role: change.role,
      label: `色盲优化 · ${ROLE_LABELS[change.role]}`,
      before: change.before,
      after: change.after,
      beforeRatio: Math.round(contrastHex(change.before, palette.roles.background) * 100) / 100,
      afterRatio: Math.round(contrastHex(change.after, schemeSuggestion.roles!.background) * 100) / 100,
      deltaE: change.deltaE,
      hueShift: change.hueShift
    }));
    commitPalette({
      ...palette,
      roles: schemeSuggestion.roles,
      updatedAt: Date.now(),
      meta: {
        ...palette.meta,
        manuallyEdited: true,
        fixLog: [...(palette.meta?.fixLog ?? []), ...logEntries]
      }
    });
    toast(
      `已优化 ${schemeSuggestion.changes.length} 个角色，风险 ${schemeSuggestion.beforeRiskCount} → ${schemeSuggestion.afterRiskCount}`,
      'success'
    );
    setSchemeSuggestion(null);
  };

  return (
    <>
      <section className="card">
        <div className="card-head">
          <div>
            <h3 className="card-title">无障碍审查</h3>
            <p className="card-sub">WCAG 2.1 · 对比度矩阵 · APCA 参考</p>
          </div>
          <span className={`badge ${failCount ? 'bad' : 'ok'}`}>
            {failCount ? `${failCount} 组不达标` : '全部达标'}
          </span>
        </div>

        <div className="matrix-wrap">
          <table className="matrix">
            <thead>
              <tr>
                <th>前景 \ 背景</th>
                {backgrounds.map((bg) => (
                  <th key={bg.key}>
                    <span className="flex" style={{ gap: 5 }}>
                      <span style={{ width: 10, height: 10, borderRadius: 3, background: bg.hex, display: 'inline-block' }} />
                      {bg.label}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {foregrounds.map((fg) => (
                <tr key={fg.key}>
                  <th>
                    <span className="flex" style={{ gap: 5 }}>
                      <span style={{ width: 10, height: 10, borderRadius: 3, background: fg.hex, display: 'inline-block' }} />
                      {fg.label}
                    </span>
                  </th>
                  {backgrounds.map((bg) => {
                    const result = evaluateContrast(fg.hex, bg.hex, fg.key !== 'text');
                    const threshold = fg.key === 'text' ? 4.5 : 3;
                    const cls = result.ratio >= threshold ? 'pass' : result.ratio >= 3 ? 'warn' : 'fail';
                    return (
                      <td key={bg.key}>
                        <button
                          className={`matrix-cell ${cls}`}
                          title={`点击编辑${fg.label}角色 · ${fg.hex} on ${bg.hex} · APCA 参考 Lc ${apcaLc(fg.hex, bg.hex).toFixed(1)}`}
                          onClick={() => setActiveRole(fg.key)}
                        >
                          <div className="ratio">{result.ratio.toFixed(2)}:1</div>
                          <div style={{ color: 'var(--muted)' }}>{result.label}</div>
                          <div style={{ color: 'var(--faint)', fontSize: 9.5 }}>Lc {apcaLc(fg.hex, bg.hex).toFixed(0)}</div>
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
          正文 AA ≥ 4.5:1 / AAA ≥ 7:1；大文本 AA ≥ 3:1。APCA 为 WCAG 3 草案参考值，不作为合规结论。点击单元格可在右侧编辑对应角色。
        </p>

        <div className="section-divider">色盲视角</div>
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
            {colors.map((hex, index) => (
              <i key={`${hex}-${index}`} style={{ background: simulateHex(hex, cvdType) }} title={`${ROLE_LABELS[PALETTE_ROLES[index]]} 模拟后`} />
            ))}
          </div>
          <div className="flex between mt-8">
            <span className="tiny faint">模拟后色值（从左至右）</span>
            <span className="tiny mono faint">{colors.map((hex) => simulateHex(hex, cvdType)).join(' ')}</span>
          </div>
        </div>

        <div className="flex between mt-12">
          <span className="field-label">混淆预警</span>
          <span className={`badge ${currentRisks.length ? 'warn' : 'ok'}`}>
            {currentRisks.length ? `${currentRisks.length} 组风险` : '当前视角可区分'}
          </span>
        </div>
        {currentRisks.length ? (
          <div className="risk-list mt-8">
            {currentRisks.map((risk, index) => (
              <div className="risk-item" key={`${risk.a}-${risk.b}-${risk.type}-${index}`}>
                <div className="risk-pair">
                  <span className="dot" style={{ background: risk.a }} />
                  <span className="dot" style={{ background: risk.b }} />
                </div>
                <div className="risk-text">
                  <strong>{roleNameOf(risk.a)} {risk.a}</strong> 与 <strong>{roleNameOf(risk.b)} {risk.b}</strong>
                  <div className="tiny faint">{risk.note}</div>
                </div>
                <span className={`badge ${risk.level === 'high' ? 'bad' : 'warn'}`}>ΔE {risk.distance}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="tiny faint mt-8">当前视角未发现 ΔE &lt; 18 的高风险组合；可切换其他视角复核。</p>
        )}

        <div className="hairline" />
        <div className="flex between wrap">
          <div style={{ minWidth: 0 }}>
            <div className="field-label">色盲可区分性优化</div>
            <p className="tiny faint" style={{ margin: '3px 0 0', lineHeight: 1.6 }}>
              对比度修复只改明度、不改色相。此操作会同时尝试调整强调色、表面、背景、主色与文字，以降低色盲视角下的混淆。
            </p>
          </div>
          <button className="btn btn-sm" onClick={optimizeCvd}>优化配色可区分性</button>
        </div>
        {cvdReason ? (
          <p className="tiny" style={{ color: 'var(--warn)', marginTop: 8, lineHeight: 1.6 }}>
            {cvdReason}
          </p>
        ) : null}

        {schemeSuggestion ? (
          <div className="fix-item mt-12">
            <div className="fix-head">
              <strong style={{ fontSize: 11.5 }}>色盲可区分性优化建议</strong>
              <span className="badge">
                风险 {schemeSuggestion.beforeRiskCount} → {schemeSuggestion.afterRiskCount} · ΔE {schemeSuggestion.beforeMin} → {schemeSuggestion.afterMin}
              </span>
            </div>
            <div className="col mt-8">
              {schemeSuggestion.changes.map((change) => (
                <div key={change.role} className="flex between wrap" style={{ gap: 8 }}>
                  <span className="small" style={{ minWidth: 48 }}>{ROLE_LABELS[change.role]}</span>
                  <span className="flex mono tiny">
                    <span style={{ width: 14, height: 14, borderRadius: 4, background: change.before, display: 'inline-block' }} />
                    {change.before}
                    <span>→</span>
                    <span style={{ width: 14, height: 14, borderRadius: 4, background: change.after, display: 'inline-block' }} />
                    {change.after}
                  </span>
                  <span className="tiny faint">ΔE {change.deltaE} · ΔH {change.hueShift}°</span>
                </div>
              ))}
            </div>
            <div className="flex between mt-8">
              <span className="tiny faint">
                会调整多个角色，应用后矩阵与模拟会重算
                {schemeSuggestion.afterRiskCount > 0
                  ? `；仍有 ${schemeSuggestion.afterRiskCount} 组风险，可再次优化`
                  : '；风险已消除'}
              </span>
              <div className="flex">
                <button className="btn btn-sm btn-primary" onClick={applyScheme}>应用优化</button>
                <button className="btn btn-sm btn-ghost" onClick={() => setSchemeSuggestion(null)}>忽略</button>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h3 className="card-title">一键色彩修复</h3>
            <p className="card-sub">覆盖背景与表面 · OKLCH 明度搜索 · CIEDE2000 最小改动 · 色相漂移 ≤ 3°</p>
          </div>
          <div className="flex">
            <button className="btn btn-sm btn-primary" onClick={scanFixes}>扫描并修复</button>
            {snapshot ? <button className="btn btn-sm btn-ghost" onClick={undo}>撤销</button> : null}
          </div>
        </div>

        {fixes.length ? (
          <>
            <div className="fix-list">
              {fixes.map((fix) => (
                <div className="fix-item" key={fix.id}>
                  <div className="fix-head">
                    <strong style={{ fontSize: 11.5 }}>{fix.label}</strong>
                    <span className="badge">ΔE {fix.deltaE} · ΔH {fix.hueShift}°</span>
                  </div>
                  <div className="fix-compare">
                    <div className="fix-swatch" style={{ background: fix.before, color: contrastHex(fix.before, '#000000') >= contrastHex(fix.before, '#FFFFFF') ? '#000' : '#fff' }}>
                      <span style={{ opacity: 0.7 }}>修复前</span>
                      <span>{fix.before} · {fix.beforeRatio.toFixed(2)}:1</span>
                    </div>
                    <span className="fix-arrow">→</span>
                    <div className="fix-swatch" style={{ background: fix.after, color: contrastHex(fix.after, '#000000') >= contrastHex(fix.after, '#FFFFFF') ? '#000' : '#fff' }}>
                      <span style={{ opacity: 0.7 }}>修复后</span>
                      <span>{fix.after} · {fix.afterRatio.toFixed(2)}:1</span>
                    </div>
                  </div>
                  <div className="flex between mt-8">
                    <span className="tiny faint">
                      角色：{ROLE_LABELS[fix.role]} · 目标 {fix.id === 'primary' || fix.id === 'accent' ? '3:1（背景与表面）' : '4.5:1（背景与表面）'}
                    </span>
                    <button className="btn btn-sm" onClick={() => applyOne(fix)}>应用此项</button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex between mt-12">
              <span className="tiny faint">应用后矩阵会立即重算；无解组合会提示更换背景或重新生成。</span>
              <button className="btn btn-sm btn-primary" onClick={applyAllFixes}>全部应用</button>
            </div>
          </>
        ) : (
          <div className="empty-state">
            {snapshot
              ? '修复项已全部应用，可撤销恢复。若仍有预警，请查看色盲可区分性优化。'
              : '点击「扫描并修复」，系统会在保持色相的前提下给出覆盖背景与表面的最小改动建议。'}
          </div>
        )}
        <p className="tiny faint mt-12">
          修复不会静默替换品牌主色；所有改动需你确认，全部应用后可在本页撤销。
        </p>
      </section>
    </>
  );
}