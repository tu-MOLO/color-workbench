import { useEffect, useState } from 'react';
import { useApp } from '../store';
import PaintingPicker from './PaintingPicker';

export interface PickDrawerProps {
  open: boolean;
  onClose: () => void;
  onApply: (colors: string[], baseHex: string) => void;
}

export default function PickDrawer({ open, onClose, onApply }: PickDrawerProps) {
  const { staging, removeStaging } = useApp();
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const clearPicked = () => {
    const ids = staging.filter((item) => picked.includes(item.hex)).map((item) => item.id);
    if (ids.length) removeStaging(ids);
    setPicked([]);
  };

  const applyPicked = () => {
    if (!picked.length) return;
    onApply(picked, picked[0]);
    onClose();
  };

  return (
    <div className="pick-drawer-backdrop" role="presentation" onClick={onClose}>
      <aside
        className="pick-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="取色"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="pick-drawer-head">
          <h3 className="pick-drawer-title">取色</h3>
          <button className="icon-btn" onClick={onClose} aria-label="关闭取色">×</button>
        </header>

        <div className="pick-drawer-body">
          <PaintingPicker embedded onPicked={setPicked} />
        </div>

        <footer className="pick-drawer-foot">
          <span className="pick-drawer-count">已取 {picked.length} 色</span>
          <button className="btn btn-sm" onClick={clearPicked} disabled={!picked.length}>清空</button>
          <button className="btn btn-sm btn-primary" onClick={applyPicked} disabled={!picked.length}>
            生成一套
          </button>
        </footer>
      </aside>
    </div>
  );
}