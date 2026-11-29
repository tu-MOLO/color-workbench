import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../store';
import { MIX_MODES, mixColors, type MixMode } from '../lib/board';
import { contrastHex } from '../lib/contrast';
import { CopyButton } from './ui';

const inkOn = (hex: string) =>
  contrastHex(hex, '#000000') >= contrastHex(hex, '#FFFFFF') ? '#0A0A0A' : '#FFFFFF';

interface MixColor {
  key: string;
  hex: string;
  name: string;
}

export default function ColorMixer({ compact = false }: { compact?: boolean }) {
  const { board, addStaging, toast } = useApp();
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    board.colors.slice(0, 2).map((color) => color.id)
  );
  const [manual, setManual] = useState<MixColor[]>([]);
  const [manualDraft, setManualDraft] = useState('#7A8B99');
  const [weights, setWeights] = useState<number[]>([50, 50]);
  const [mode, setMode] = useState<MixMode>('oklab');
  const [resultName, setResultName] = useState('混合色');

  useEffect(() => {
    setSelectedIds((ids) => {
      const valid = ids.filter((id) => board.colors.some((color) => color.id === id));
      return valid.length ? valid : board.colors.slice(0, 2).map((color) => color.id);
    });
  }, [board.colors]);

  const colorList = useMemo<MixColor[]>(() => {
    const picked = board.colors
      .filter((color) => selectedIds.includes(color.id))
      .map((color) => ({ key: color.id, hex: color.hex, name: color.name }));
    return [...picked, ...manual].slice(0, 4);
  }, [board.colors, selectedIds, manual]);

  const signature = colorList.map((color) => color.hex).join('|');

  useEffect(() => {
    setWeights((current) =>
      colorList.map((_, index) => current[index] ?? Math.round(100 / colorList.length))
    );
    // 颜色数量变化时补齐权重；同一数量的色值变化不重置用户配比。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colorList.length, signature]);

  const result = useMemo(
    () => (colorList.length ? mixColors(colorList.map((color) => color.hex), weights, mode) : '#808080'),
    [colorList, weights, mode]
  );

  const modeMeta = MIX_MODES.find((item) => item.id === mode)!;

  const toggleBoardColor = (id: string) => {
    setSelectedIds((ids) => {
      if (ids.includes(id)) return ids.filter((item) => item !== id);
      const next = [...ids, id];
      if (next.length + manual.length > 4) {
        toast('混合最多 4 色，先移除一个再看', 'info');
        return ids;
      }
      return next;
    });
  };

  const addManual = () => {
    if (colorList.length >= 4) {
      toast('混合最多 4 色', 'info');
      return;
    }
    setManual((list) => [
      ...list,
      { key: `manual-${Date.now()}`, hex: manualDraft.toUpperCase(), name: '手动色' }
    ]);
  };

  const addResultToStaging = () => {
    addStaging([
      {
        hex: result,
        name: resultName.trim() || '混合色',
        tags: ['材质'],
        source: { kind: 'mix' }
      }
    ]);
    toast(`已把混合色 ${result} 放入候选区`, 'success');
  };

  return (
    <section className="card color-mixer">
      <div className="card-head">
        <div>
          <h3 className="card-title">混色台</h3>
          <p className="card-sub">2–4 色 · 权重可调 · 结果先进入候选区</p>
        </div>
        <span className="badge">{modeMeta.label}</span>
      </div>

      <div className={`mix-layout ${compact ? 'compact' : ''}`}>
        <div>
          <div className="field">
            <label className="field-label">混合模式</label>
            <div className="segmented" style={{ flexWrap: 'wrap' }}>
              {MIX_MODES.map((item) => (
                <button key={item.id} className={mode === item.id ? 'active' : ''} onClick={() => setMode(item.id)}>
                  {item.label.replace('（Kubelka-Munk 简化）', '')}
                </button>
              ))}
            </div>
          </div>

          <div className="field mt-12">
            <label className="field-label">从色板选 2–4 色</label>
            {board.colors.length ? (
              <div className="mix-color-picker">
                {board.colors.map((color) => (
                  <button
                    key={color.id}
                    className={`mix-color-chip ${selectedIds.includes(color.id) ? 'active' : ''}`}
                    onClick={() => toggleBoardColor(color.id)}
                    title={`${color.name} ${color.hex}`}
                    style={selectedIds.includes(color.id) ? { borderColor: color.hex } : undefined}
                  >
                    <i style={{ background: color.hex }} />
                    <span>{color.name}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="tiny faint">色板还没有颜色；可用下方手动色先做混合。</p>
            )}
          </div>

          <div className="flex wrap mt-8">
            <input
              type="color"
              value={manualDraft}
              onChange={(event) => setManualDraft(event.target.value.toUpperCase())}
              aria-label="手动混合色"
              style={{ width: 36, height: 30, border: '1px solid var(--line)', borderRadius: 7, background: 'transparent', padding: 2 }}
            />
            <input
              className="input mono"
              value={manualDraft}
              onChange={(event) => setManualDraft(event.target.value.toUpperCase())}
              style={{ width: 100 }}
              aria-label="手动色 HEX"
            />
            <button className="btn btn-sm" onClick={addManual} disabled={colorList.length >= 4}>加手动色</button>
            {manual.length ? (
              <button className="btn btn-sm btn-ghost" onClick={() => setManual([])}>清空手动色</button>
            ) : null}
          </div>

          {manual.length ? (
            <div className="flex wrap mt-8">
              {manual.map((color) => (
                <span className="chip" key={color.key}>
                  <span className="dot" style={{ background: color.hex }} />
                  {color.hex}
                  <button
                    className="icon-btn"
                    style={{ width: 16, height: 16, fontSize: 11 }}
                    onClick={() => setManual((list) => list.filter((item) => item.key !== color.key))}
                    aria-label={`移除手动色 ${color.hex}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          ) : null}

          <div className="mix-slots mt-12">
            {colorList.map((color, index) => (
              <div className="mix-slot" key={color.key}>
                <div className="flex between">
                  <span className="flex small">
                    <span className="mix-dot" style={{ background: color.hex }} />
                    {color.name}
                  </span>
                  <span className="mono tiny faint">{color.hex}</span>
                </div>
                <input
                  className="range"
                  type="range"
                  min={0}
                  max={100}
                  value={weights[index] ?? 50}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    setWeights((current) => current.map((item, itemIndex) => (itemIndex === index ? value : item)));
                  }}
                  aria-label={`${color.name} 混合权重`}
                />
                <div className="flex between tiny faint">
                  <span>权重</span>
                  <span className="mono">{weights[index] ?? 50}%</span>
                </div>
              </div>
            ))}
            {!colorList.length ? <div className="empty-state">先选择至少 1 个颜色（建议 2 个以上）</div> : null}
          </div>
        </div>

        <div className="mix-result-panel">
          <div
            className="mix-result-swatch"
            style={{ background: result, color: inkOn(result) }}
          >
            <span className="tiny" style={{ opacity: 0.72 }}>混合结果</span>
            <strong className="mono">{result}</strong>
            <span className="tiny" style={{ opacity: 0.72 }}>{colorList.length} 色 · {modeMeta.label}</span>
          </div>
          <div className="field mt-12">
            <label className="field-label">结果名称</label>
            <input
              className="input"
              value={resultName}
              onChange={(event) => setResultName(event.target.value)}
              maxLength={24}
            />
          </div>
          <div className="flex wrap mt-12">
            <button className="btn btn-primary" onClick={addResultToStaging}>加入候选色</button>
            <CopyButton text={result} label="复制色值" />
          </div>
          <p className="tiny faint mt-8">
            {modeMeta.principle}。适用于{modeMeta.fit}。局限：{modeMeta.limit}。
          </p>
        </div>
      </div>

      {!compact ? (
        <div className="mode-compare-grid mt-16">
          {MIX_MODES.map((item) => (
            <div className="mode-compare-card" key={item.id}>
              <strong>{item.label}</strong>
              <span>{item.principle}</span>
              <span className="tiny faint">适用：{item.fit}</span>
              <span className="tiny faint">局限：{item.limit}</span>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}