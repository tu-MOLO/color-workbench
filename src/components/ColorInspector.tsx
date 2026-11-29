import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store';
import { analyzeEmotion } from '../lib/emotion';
import { PALETTE_ROLES, ROLE_LABELS } from '../lib/types';
import {
  describeColorError,
  formatCmyk,
  formatHsl,
  formatOklch,
  formatRgb,
  hexToRgb,
  parseColorInput,
  relativeLuminance,
  rgbToCmyk,
  rgbToHex,
  rgbToHsl,
  rgbToLab,
  rgbToOklch
} from '../lib/color';
import { contrastHex, apcaLc } from '../lib/contrast';
import { CopyButton } from './ui';

const fields = ['hex', 'rgb', 'hsl', 'cmyk'] as const;
type Field = (typeof fields)[number];

const FIELD_LABELS: Record<Field, string> = {
  hex: 'HEX',
  rgb: 'RGB',
  hsl: 'HSL',
  cmyk: 'CMYK'
};

function formatsFor(hex: string): Record<Field, string> {
  const rgb = hexToRgb(hex) ?? { r: 0, g: 0, b: 0 };
  return {
    hex,
    rgb: formatRgb(rgb),
    hsl: formatHsl(rgbToHsl(rgb)),
    cmyk: formatCmyk(rgbToCmyk(rgb))
  };
}

export function ColorInspector() {
  const { palette, selectedColor, activeRole, setActiveRole, selectColor, setPrimaryColor, toast } = useApp();
  const [drafts, setDrafts] = useState<Record<Field, string>>(() => formatsFor(selectedColor));
  const [editing, setEditing] = useState<Field | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [explainOpen, setExplainOpen] = useState(false);
  const draftRef = useRef(drafts);
  draftRef.current = drafts;
  const editingRef = useRef(editing);
  editingRef.current = editing;

  useEffect(() => {
    const field = editingRef.current;
    const parsed = field ? parseColorInput(draftRef.current[field]) : null;
    const editingMatches = parsed ? rgbToHex(parsed.rgb) === selectedColor : false;
    if (!field || !editingMatches) {
      setDrafts(formatsFor(selectedColor));
      setEditing(null);
      setErrors({});
    }
  }, [selectedColor]);

  const rgb = hexToRgb(selectedColor) ?? { r: 0, g: 0, b: 0 };
  const oklch = rgbToOklch(rgb);
  const lab = rgbToLab(rgb);
  const luminance = relativeLuminance(rgb);
  const emotion = useMemo(() => analyzeEmotion(selectedColor), [selectedColor]);
  const ink = contrastHex(selectedColor, '#000000') >= contrastHex(selectedColor, '#FFFFFF') ? '#0A0A0A' : '#FFFFFF';

  const onChange = (field: Field, value: string) => {
    setEditing(field);
    setDrafts((current) => ({ ...current, [field]: value }));
    if (!value.trim()) {
      setErrors((current) => ({ ...current, [field]: undefined }));
      return;
    }
    const parsed = parseColorInput(value);
    if (parsed) {
      const hex = rgbToHex(parsed.rgb);
      setErrors((current) => ({ ...current, [field]: undefined }));
      selectColor(hex);
      const next = formatsFor(hex);
      setDrafts((current) => ({ ...next, [field]: value }));
    } else {
      setErrors((current) => ({ ...current, [field]: describeColorError(value) }));
    }
  };

  const onBlur = () => {
    setEditing(null);
    setDrafts(formatsFor(selectedColor));
    setErrors({});
  };

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h3 className="card-title">当前颜色 · {ROLE_LABELS[activeRole]}</h3>
          <p className="card-sub">输入会实时写入当前方案的该角色</p>
        </div>
        {activeRole !== 'primary' ? (
          <button
            className="btn btn-sm"
            onClick={() => {
              setPrimaryColor(selectedColor);
              toast('已设为方案主色，其余角色已按主色重建', 'success');
            }}
          >
            设为主色
          </button>
        ) : (
          <span className="badge ok">方案主色</span>
        )}
      </div>

      <div className="swatch-row" style={{ gap: 6 }}>
        {PALETTE_ROLES.map((role) => (
          <button
            key={role}
            className={`chip ${activeRole === role ? 'chip-active' : ''}`}
            onClick={() => setActiveRole(role)}
            title={`编辑${ROLE_LABELS[role]} ${palette.roles[role]}`}
            style={{ cursor: 'pointer', fontFamily: 'var(--sans)' }}
          >
            <span className="dot" style={{ background: palette.roles[role] }} />
            {ROLE_LABELS[role]}
          </button>
        ))}
      </div>

      <div
        style={{
          background: selectedColor,
          color: ink,
          borderRadius: 12,
          border: '1px solid rgba(255,255,255,0.12)',
          padding: '16px 16px',
          minHeight: 108,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 10,
          marginTop: 12
        }}
      >
        <div className="flex between">
          <span style={{ fontSize: 11, fontWeight: 600, opacity: 0.75 }}>{emotion.primary}</span>
          <CopyButton text={selectedColor} label="复制" small style={{ color: ink, borderColor: `${ink}33` }} />
        </div>
        <div>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 22, fontWeight: 700, letterSpacing: '-0.01em' }}>{selectedColor}</div>
          <div style={{ fontSize: 10.5, opacity: 0.75, marginTop: 3 }}>
            相对亮度 {luminance.toFixed(4)} · L* {lab.L.toFixed(1)} · OKLCH L {oklch.l.toFixed(3)}
          </div>
        </div>
      </div>

      <div className="grid-2 mt-12">
        {fields.map((field) => (
          <div className="field" key={field}>
            <label className="field-label" htmlFor={`color-${field}`}>{FIELD_LABELS[field]}</label>
            <input
              id={`color-${field}`}
              className={`input mono ${errors[field] ? 'invalid' : ''}`}
              value={drafts[field]}
              onChange={(event) => onChange(field, event.target.value)}
              onFocus={() => setEditing(field)}
              onBlur={onBlur}
              spellCheck={false}
              autoComplete="off"
            />
            {errors[field] ? <span className="form-error">{errors[field]}</span> : null}
          </div>
        ))}
      </div>

      <div className="stat-row mt-12">
        <div className="stat">
          <div className="stat-label">相对亮度</div>
          <div className="stat-value">{luminance.toFixed(3)}</div>
        </div>
        <div className="stat">
          <div className="stat-label">对比白</div>
          <div className="stat-value">{contrastHex(selectedColor, '#FFFFFF').toFixed(2)}</div>
        </div>
        <div className="stat">
          <div className="stat-label">对比黑</div>
          <div className="stat-value">{contrastHex(selectedColor, '#000000').toFixed(2)}</div>
        </div>
      </div>

      <div className="hairline" />

      <div className="flex between">
        <div>
          <div className="field-label">色彩情绪</div>
          <div style={{ fontSize: 15, fontWeight: 650, marginTop: 3 }}>{emotion.primary}</div>
        </div>
        <span className="badge">置信度 {(emotion.confidence * 100).toFixed(0)}%</span>
      </div>
      <div className="swatch-row mt-8">
        {emotion.secondary.map((label) => (
          <span key={label} className="chip" style={{ fontFamily: 'var(--sans)' }}>{label}</span>
        ))}
      </div>
      <div className="tiny faint mt-8">
        {emotion.temperature} · {emotion.lightness} · {emotion.saturation} · {formatOklch(oklch)}
      </div>
      <button className="btn btn-sm btn-ghost mt-8" onClick={() => setExplainOpen((v) => !v)} style={{ paddingLeft: 0 }}>
        {explainOpen ? '收起规则依据' : '查看规则依据'}
      </button>
      {explainOpen ? (
        <ul className="tiny muted" style={{ margin: '4px 0 0', paddingLeft: 18, lineHeight: 1.8 }}>
          {emotion.explain.map((line) => <li key={line}>{line}</li>)}
          <li>APCA 参考：白底 Lc {apcaLc(selectedColor, '#FFFFFF').toFixed(1)} / 黑底 Lc {apcaLc(selectedColor, '#000000').toFixed(1)}</li>
        </ul>
      ) : null}
    </section>
  );
}