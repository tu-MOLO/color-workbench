import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../store';
import { buildShadeLadder, type LadderType } from '../lib/board';
import { contrastHex } from '../lib/contrast';

const inkOn = (hex: string) =>
  contrastHex(hex, '#000000') >= contrastHex(hex, '#FFFFFF') ? '#0A0A0A' : '#FFFFFF';

const TYPE_LABELS: Record<LadderType, string> = {
  lightness: '明度阶梯',
  saturation: '饱和度阶梯',
  hue: '色相阶梯'
};

export default function ShadeLadder() {
  const { board, addStaging, toast } = useApp();
  const [baseId, setBaseId] = useState(board.colors[0]?.id ?? '');
  const [fallbackHex, setFallbackHex] = useState('#7A8B99');
  const [type, setType] = useState<LadderType>('lightness');
  const [steps, setSteps] = useState(5);
  const [span, setSpan] = useState(0.35);
  const [lockEnds, setLockEnds] = useState(true);

  useEffect(() => {
    if (!board.colors.some((color) => color.id === baseId)) {
      setBaseId(board.colors[0]?.id ?? '');
    }
  }, [board.colors, baseId]);

  const baseColor = board.colors.find((color) => color.id === baseId);
  const baseHex = baseColor?.hex ?? fallbackHex;

  const stops = useMemo(
    () => buildShadeLadder(baseHex, type, { steps, span, lockEnds }),
    [baseHex, type, steps, span, lockEnds]
  );

  const onTypeChange = (next: LadderType) => {
    setType(next);
    setSpan(next === 'lightness' ? 0.35 : next === 'saturation' ? 0.08 : 60);
  };

  const addToStaging = () => {
    addStaging(
      stops.map((stop, index) => ({
        hex: stop.hex,
        name: `${TYPE_LABELS[type]} ${index + 1}/${stops.length}`,
        tags: ['材质'],
        locked: stop.locked,
        source: { kind: 'ladder' as const }
      }))
    );
    toast(`已把 ${stops.length} 个色阶放入候选区`, 'success');
  };

  return (
    <section className="card shade-ladder">
      <div className="card-head">
        <div>
          <h3 className="card-title">色阶</h3>
          <p className="card-sub">明度 / 饱和度 / 色相 · 端点可锁定 · 结果先进入候选区</p>
        </div>
        <span className="badge">{stops.length} 阶</span>
      </div>

      <div className="field">
        <label className="field-label">基准色</label>
        {board.colors.length ? (
          <select className="select" value={baseId} onChange={(event) => setBaseId(event.target.value)}>
            {board.colors.map((color) => (
              <option key={color.id} value={color.id}>{color.name} · {color.hex}</option>
            ))}
          </select>
        ) : (
          <div className="flex">
            <input
              type="color"
              value={fallbackHex}
              onChange={(event) => setFallbackHex(event.target.value.toUpperCase())}
              style={{ width: 40, height: 32, border: '1px solid var(--line)', borderRadius: 7, background: 'transparent', padding: 2 }}
            />
            <input
              className="input mono"
              value={fallbackHex}
              onChange={(event) => setFallbackHex(event.target.value.toUpperCase())}
              style={{ width: 120 }}
            />
            <span className="tiny faint">色板为空，先用临时色预览</span>
          </div>
        )}
      </div>

      <div className="field mt-12">
        <label className="field-label">阶梯类型</label>
        <div className="segmented">
          {(Object.keys(TYPE_LABELS) as LadderType[]).map((key) => (
            <button key={key} className={type === key ? 'active' : ''} onClick={() => onTypeChange(key)}>
              {TYPE_LABELS[key]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid-2 mt-12">
        <div className="field">
          <label className="field-label" htmlFor="ladder-steps">阶数 {steps}</label>
          <input
            id="ladder-steps"
            className="range"
            type="range"
            min={3}
            max={9}
            value={steps}
            onChange={(event) => setSteps(Number(event.target.value))}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="ladder-span">
            {type === 'hue' ? `色相范围 ±${span}°` : type === 'saturation' ? `彩度跨度 ${span.toFixed(2)}` : `明度跨度 ${span.toFixed(2)}`}
          </label>
          <input
            id="ladder-span"
            className="range"
            type="range"
            min={type === 'hue' ? 15 : type === 'saturation' ? 0.02 : 0.08}
            max={type === 'hue' ? 180 : type === 'saturation' ? 0.16 : 0.5}
            step={type === 'hue' ? 5 : 0.01}
            value={span}
            onChange={(event) => setSpan(Number(event.target.value))}
          />
        </div>
      </div>

      <label className="flex tiny muted mt-8" style={{ cursor: 'pointer' }}>
        <input type="checkbox" checked={lockEnds} onChange={(event) => setLockEnds(event.target.checked)} />
        锁定两端色卡（加入色板后不被建议或批量操作覆盖）
      </label>

      <div className="ladder-strip mt-12">
        {stops.map((stop, index) => (
          <div
            className={`ladder-stop ${stop.locked ? 'locked' : ''}`}
            key={`${stop.hex}-${index}`}
            style={{ background: stop.hex, color: inkOn(stop.hex) }}
            title={`${stop.hex}${stop.locked ? ' · 已锁定' : ''}`}
          >
            <span className="tiny">{index + 1}</span>
            <span className="mono tiny">{stop.hex}</span>
            {stop.locked ? <span className="tiny">◉</span> : null}
          </div>
        ))}
      </div>

      <div className="flex wrap mt-12">
        <button className="btn btn-primary" onClick={addToStaging}>全部加入候选色</button>
      </div>
      <p className="tiny faint mt-8">
        色阶是创作工具，不追求对比度达标；生成结果不会自动覆盖已有颜色。锁定端点在色板中会显示为锁定状态。
      </p>
    </section>
  );
}