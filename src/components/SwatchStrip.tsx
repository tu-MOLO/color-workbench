import { useEffect, useState } from 'react';
import type { SchemeColor, SchemeRole } from '../lib/types';
import { SCHEME_ROLE_ORDER } from '../lib/scheme';
import { normalizeHex } from '../lib/color';
import { contrastHex } from '../lib/contrast';
import '../pages/palette.css';

export interface SwatchStripProps {
  colors: SchemeColor[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onChange: (id: string, patch: Partial<SchemeColor>) => void;
  onAdd: () => void;
  onLock: (id: string) => void;
  onRemove: (id: string) => void;
}

const foregroundFor = (hex: string): string =>
  contrastHex(hex, '#FFFFFF') >= contrastHex(hex, '#000000') ? '#FFFFFF' : '#111111';

export default function SwatchStrip({
  colors,
  activeId,
  onSelect,
  onChange,
  onAdd,
  onLock,
  onRemove
}: SwatchStripProps) {
  const active = colors.find((color) => color.id === activeId) ?? null;
  const [hexDraft, setHexDraft] = useState(active?.hex ?? '');

  useEffect(() => {
    setHexDraft(active?.hex ?? '');
  }, [active?.id, active?.hex]);

  const typeHex = (raw: string) => {
    const value = raw.toUpperCase();
    setHexDraft(value);
    const hex = normalizeHex(value);
    if (hex && active) onChange(active.id, { hex });
  };

  return (
    <section className="swatch-strip" aria-label="当前配色色卡">
      <div className="swatch-strip-row">
        {colors.map((color) => {
          const isActive = color.id === activeId;
          return (
            <button
              key={color.id}
              className={`swatch-cell ${isActive ? 'is-active' : ''} ${
                activeId && !isActive ? 'is-dim' : ''
              }`}
              style={{ background: color.hex, color: foregroundFor(color.hex) }}
              onClick={() => onSelect(color.id)}
              title={`${color.role} · ${color.name} · ${color.hex}`}
            >
              <span className="swatch-cell-top">
                <span className="swatch-cell-role">{color.role}</span>
                {color.locked ? <span className="swatch-cell-lock">锁</span> : null}
              </span>
              <span className="swatch-cell-hex">{color.hex}</span>
            </button>
          );
        })}
        <button
          className="swatch-add"
          onClick={onAdd}
          disabled={colors.length >= 8}
          title={colors.length >= 8 ? '最多 8 格' : '添加颜色'}
        >
          +
        </button>
      </div>

      {active ? (
        <div className="swatch-editor">
          <div className="swatch-editor-hex">
            <input
              type="color"
              className="swatch-editor-picker"
              value={normalizeHex(hexDraft) ?? active.hex}
              onChange={(event) => typeHex(event.target.value)}
              aria-label="取色器"
            />
            <input
              className="input mono"
              value={hexDraft}
              onChange={(event) => typeHex(event.target.value)}
              placeholder="#7A8B99"
              aria-label="色值"
            />
          </div>
          <div className="swatch-editor-role">
            <label className="field-label" htmlFor="swatch-role">用途</label>
            <select
              id="swatch-role"
              className="select"
              value={active.role}
              onChange={(event) => onChange(active.id, { role: event.target.value as SchemeRole })}
            >
              {SCHEME_ROLE_ORDER.map((role) => (
                <option key={role} value={role}>{role}</option>
              ))}
            </select>
          </div>
          <button
            className={`btn btn-sm ${active.locked ? 'btn-primary' : ''}`}
            onClick={() => onLock(active.id)}
          >
            {active.locked ? '已锁定' : '锁定'}
          </button>
          <button className="btn btn-sm btn-danger" onClick={() => onRemove(active.id)}>删除</button>
        </div>
      ) : null}
    </section>
  );
}