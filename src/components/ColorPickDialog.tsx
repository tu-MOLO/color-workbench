import { useEffect, useState } from 'react';
import ColorPad from './ColorPad';
import { normalizeHex } from '../lib/color';

const DEFAULT_HEX = '#FF6B35';
const PRESET_HEXES = [
  '#FF6B35',
  '#F7C59F',
  '#2E86AB',
  '#3A7D44',
  '#6C4AB6',
  '#D64550',
  '#111827',
  '#F5F5F5'
];

export interface ColorPickDialogProps {
  open: boolean;
  initialHex?: string;
  onClose: () => void;
  onConfirm: (hex: string) => void;
}

export default function ColorPickDialog({ open, initialHex, onClose, onConfirm }: ColorPickDialogProps) {
  const [value, setValue] = useState(() => normalizeHex(initialHex ?? DEFAULT_HEX) ?? DEFAULT_HEX);
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    if (!open) return;
    const next = normalizeHex(initialHex ?? DEFAULT_HEX) ?? DEFAULT_HEX;
    setValue(next);
    setDraft(next);
  }, [open, initialHex]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const applyValue = (hex: string) => {
    setValue(hex);
    setDraft(hex);
  };

  return (
    <div className="color-dialog-backdrop" role="presentation" onClick={onClose}>
      <div
        className="color-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="选一个颜色"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="color-dialog-head">
          <div>
            <h3 className="color-dialog-title">选一个颜色</h3>
            <p className="color-dialog-sub">以这个颜色为基准生成一套配色</p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="关闭选色">×</button>
        </header>

        <div className="color-dialog-body">
          <ColorPad value={value} onChange={(hex) => applyValue(hex)} />
          <div className="color-dialog-panel">
            <span className="tiny faint">预设色</span>
            <div className="color-dialog-presets">
              {PRESET_HEXES.map((hex) => (
                <button
                  key={hex}
                  className={`color-dialog-swatch ${hex === value ? 'is-active' : ''}`}
                  style={{ background: hex }}
                  onClick={() => applyValue(hex)}
                  aria-label={`使用 ${hex}`}
                  title={hex}
                />
              ))}
            </div>
            <label className="color-dialog-hex">
              <span className="tiny faint">HEX</span>
              <input
                className="input"
                value={draft}
                onChange={(event) => {
                  const next = event.target.value;
                  setDraft(next);
                  const normalized = normalizeHex(next);
                  if (normalized) setValue(normalized);
                }}
                onBlur={() => setDraft(value)}
              />
            </label>
            <div className="color-dialog-preview" style={{ background: value }} />
          </div>
        </div>

        <footer className="color-dialog-foot">
          <span className="mono tiny faint">{value}</span>
          <button className="btn btn-sm" onClick={onClose}>取消</button>
          <button className="btn btn-sm btn-primary" onClick={() => onConfirm(value)}>确定</button>
        </footer>
      </div>
    </div>
  );
}