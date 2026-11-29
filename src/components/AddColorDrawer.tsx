import { useEffect, useState } from 'react';
import { useApp } from '../store';
import { normalizeHex } from '../lib/color';
import ColorMixer from './ColorMixer';
import ShadeLadder from './ShadeLadder';
import './add-color.css';

type AddColorTab = 'manual' | 'mix' | 'ladder';

export interface AddColorDrawerProps {
  open: boolean;
  onClose: () => void;
  defaultTab?: 'manual' | 'mix' | 'ladder';
}

const TABS: { id: AddColorTab; label: string; hint: string }[] = [
  { id: 'manual', label: '手输色值', hint: '输入 HEX，命名后可加入候选' },
  { id: 'mix', label: '混色', hint: '2–4 色按权重混合出候选色' },
  { id: 'ladder', label: '色阶', hint: '由基准色扩展出明度 / 饱和度 / 色相阶梯' }
];

const splitTags = (raw: string) =>
  raw
    .split(/[,，\s]+/)
    .map((tag) => tag.trim())
    .filter(Boolean);

export default function AddColorDrawer({ open, onClose, defaultTab = 'manual' }: AddColorDrawerProps) {
  const { staging, addStaging, commitStaging, toast } = useApp();
  const [tab, setTab] = useState<AddColorTab>(defaultTab);
  const [hexInput, setHexInput] = useState('#7A8B99');
  const [nameInput, setNameInput] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTab(defaultTab);
    setError(null);
  }, [open, defaultTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const addManual = () => {
    const hex = normalizeHex(hexInput);
    if (!hex) {
      setError('请输入合法的 HEX 色值，例如 #7A8B99');
      return;
    }
    setError(null);
    addStaging([
      {
        hex,
        name: nameInput.trim() || '手输色',
        tags: splitTags(tagInput),
        source: { kind: 'manual' }
      }
    ]);
    toast(`已把 ${hex} 放入候选区`, 'success');
    setNameInput('');
    setTagInput('');
  };

  const commitCandidates = () => {
    const ids = staging.map((item) => item.id);
    if (!ids.length) {
      toast('候选区还没有颜色', 'info');
      return;
    }
    const added = commitStaging(ids);
    toast(
      added ? `已把 ${added} 个颜色加入方案` : '这些颜色已在方案中，未重复添加',
      added ? 'success' : 'info'
    );
    onClose();
  };

  const activeTab = TABS.find((item) => item.id === tab) ?? TABS[0];

  return (
    <div className="add-drawer-backdrop" role="presentation" onClick={onClose}>
      <aside
        className="add-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="添加颜色"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="add-drawer-head">
          <div>
            <h3 className="add-drawer-title">添加颜色</h3>
            <p className="add-drawer-sub">先放进候选区，确认后再加入方案</p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="关闭添加颜色">×</button>
        </header>

        <div className="add-drawer-tabs" role="tablist">
          {TABS.map((item) => (
            <button
              key={item.id}
              role="tab"
              aria-selected={tab === item.id}
              className={`add-drawer-tab ${tab === item.id ? 'active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="add-drawer-body">
          {tab === 'manual' ? (
            <div className="add-manual">
              <div className="flex wrap">
                <input
                  type="color"
                  value={normalizeHex(hexInput) ?? '#7A8B99'}
                  onChange={(event) => setHexInput(event.target.value.toUpperCase())}
                  aria-label="选择颜色"
                  className="add-manual-picker"
                />
                <input
                  className="input mono"
                  value={hexInput}
                  onChange={(event) => setHexInput(event.target.value.toUpperCase())}
                  aria-label="HEX 色值"
                  style={{ width: 120 }}
                />
              </div>
              <div className="field mt-12">
                <label className="field-label" htmlFor="add-color-name">名称</label>
                <input
                  id="add-color-name"
                  className="input"
                  value={nameInput}
                  onChange={(event) => setNameInput(event.target.value)}
                  placeholder="例如：天空底色"
                  maxLength={24}
                />
              </div>
              <div className="field mt-8">
                <label className="field-label" htmlFor="add-color-tags">标签</label>
                <input
                  id="add-color-tags"
                  className="input"
                  value={tagInput}
                  onChange={(event) => setTagInput(event.target.value)}
                  placeholder="用逗号分隔，例如：环境, 冷色"
                />
              </div>
              {error ? <p className="form-error mt-8">{error}</p> : null}
              <div className="flex wrap mt-12">
                <button className="btn btn-sm btn-primary" onClick={addManual}>加入候选色</button>
                <span className="tiny faint">候选色不会直接写入色板</span>
              </div>
            </div>
          ) : null}

          {tab === 'mix' ? <ColorMixer compact /> : null}

          {tab === 'ladder' ? <ShadeLadder /> : null}
        </div>

        <footer className="add-drawer-foot">
          <div className="add-drawer-candidates">
            <span className="field-label">候选 {staging.length} 色</span>
            <div className="flex wrap">
              {staging.length ? (
                staging.map((item) => (
                  <span className="chip" key={item.id} title={`${item.name} ${item.hex}`}>
                    <span className="dot" style={{ background: item.hex }} />
                    {item.hex}
                  </span>
                ))
              ) : (
                <span className="tiny faint">{activeTab.hint}</span>
              )}
            </div>
          </div>
          <button className="btn btn-primary" onClick={commitCandidates} disabled={!staging.length}>
            加入方案{staging.length ? `（${staging.length} 色）` : ''}
          </button>
        </footer>
      </aside>
    </div>
  );
}