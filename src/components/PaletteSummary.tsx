import { useApp } from '../store';
import { PALETTE_ROLES, ROLE_LABELS, PALETTE_SOURCE_LABELS } from '../lib/types';
import { contrastHex } from '../lib/contrast';


export default function PaletteSummary() {
  const { palette, board, appMode, activeTab, setActiveTab, activeScheme, schemeDirty } = useApp();

  if (appMode === 'painting') {
    if (activeScheme === null && board.colors.length === 0) return null;

    const schemeColors = activeScheme?.colors ?? [];
    const strip = schemeColors.length
      ? schemeColors.slice(0, 7).map((color) => ({
          key: color.id,
          hex: color.hex,
          title: `${color.role} ${color.hex}${color.locked ? ' · 已锁定' : ''}`
        }))
      : board.colors.slice(0, 7).map((color) => ({
          key: color.id,
          hex: color.hex,
          title: `${color.name} ${color.hex}`
        }));

    return (
      <div className="palette-summary palette-summary-painting">

        <div className="palette-summary-left">
          <span className="palette-summary-label">当前方案</span>
          <strong className="palette-summary-name">{activeScheme?.name ?? '还没有方案'}</strong>
          <span className="badge">{activeScheme?.colors.length ?? board.colors.length} 色</span>
        </div>
        <div className="palette-summary-colors" aria-label="当前方案用途色带">
          {strip.length ? (
            strip.map((item) => (
              <span
                key={item.key}
                className="palette-summary-color"
                style={{ background: item.hex }}
                title={item.title}
              />
            ))
          ) : (
            <span className="palette-summary-color" style={{ background: 'var(--panel-3)' }} title="方案为空" />
          )}
        </div>
        {schemeDirty ? (
          <div className="palette-summary-meta">
            <span className="badge warn">色板已手动改动</span>
            <button className="btn btn-sm btn-ghost" onClick={() => setActiveTab('scheme')}>去方案同步</button>
          </div>
        ) : null}
      </div>
    );
  }

  const source = palette.meta?.source ?? 'default';
  const textRatio = contrastHex(palette.roles.text, palette.roles.background);

  return (
    <div className="palette-summary">

      <div className="palette-summary-left">
        <span className="palette-summary-label">当前方案</span>
        <strong className="palette-summary-name">{palette.name}</strong>
        <span className="badge">{PALETTE_SOURCE_LABELS[source]}</span>
      </div>
      <div className="palette-summary-colors" aria-label="当前方案色板">
        {PALETTE_ROLES.map((role) => (
          <span
            key={role}
            className="palette-summary-color"
            style={{ background: palette.roles[role] }}
            title={`${ROLE_LABELS[role]} ${palette.roles[role]}`}
          />
        ))}
      </div>
      <div className="palette-summary-meta">
        <span className="mono">主色 {palette.roles.primary}</span>
        <span className="mono">文字/背景 {textRatio.toFixed(2)}:1</span>
        {activeTab !== 'workbench' ? (
          <button className="btn btn-sm btn-ghost" onClick={() => setActiveTab('workbench')}>
            回到工作台
          </button>
        ) : (
          <span className="tiny faint">所有页面共用此方案</span>
        )}
      </div>
    </div>
  );
}