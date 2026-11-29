import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store';
import SchemeCheck from '../components/SchemeCheck';
import SchemePreview from '../components/SchemePreview';
import {
  SCHEME_LIGHTNESS_LABELS,
  SCHEME_STYLE_LABELS,
  SCHEME_TIME_LABELS,
  generateSchemes,
  makeSchemeVariants,
  makeTimeVariants,
  shuffleScheme,
  type SchemeStyle
} from '../lib/scheme';
import {
  HARMONY_LABELS,
  type HarmonyType,
  type PaintingBoard,
  type Scheme,
  type SchemeColor,
  type SchemeLightness,
  type SchemeTimeMood
} from '../lib/types';
import { HARMONY_ORDER } from '../lib/harmony';
import { drawToCanvas, extractPaletteFromCanvas } from '../lib/extract';
import { boardToAco, boardToAse, boardToProcreate, renderBoardCard } from '../lib/board-export';
import { downloadBlob, downloadText } from '../lib/export';
import { normalizeHex } from '../lib/color';
import { contrastHex } from '../lib/contrast';
import './scheme.css';

const COUNTS: Array<3 | 4 | 5 | 6> = [3, 4, 5, 6];
const LIGHTNESS_ORDER: SchemeLightness[] = ['light', 'mid', 'dark'];
const TIME_ORDER: SchemeTimeMood[] = ['morning', 'day', 'dusk', 'night'];
const STYLE_ORDER: SchemeStyle[] = ['soft', 'balanced', 'vivid'];
const DEFAULT_BASE = '#FF6B35';

type TuneKind = 'lightness' | 'time';

interface TuneDraft {
  kind: TuneKind;
  label: string;
  scheme: Scheme;
}

const safeName = (value: string) => value.replace(/[\\/:*?"<>|]/g, '-').trim() || 'scheme';

const foregroundFor = (hex: string): string =>
  contrastHex(hex, '#FFFFFF') >= contrastHex(hex, '#000000') ? '#FFFFFF' : '#111111';

function schemeAsBoard(scheme: Scheme): PaintingBoard {
  return {
    id: scheme.id,
    name: scheme.name,
    colors: scheme.colors.map((color) => ({
      id: color.id,
      hex: color.hex,
      name: color.name,
      tags: [color.role],
      locked: color.locked,
      source: color.source,
      createdAt: scheme.createdAt
    })),
    groups: [],
    createdAt: scheme.createdAt,
    updatedAt: scheme.updatedAt
  };
}

const csvCell = (value: string | number): string => {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

function schemeToCsv(scheme: Scheme): string {
  const header = ['序号', 'HEX', '用途', '名称', '锁定'];
  const rows = scheme.colors.map((color, index) => [
    index + 1,
    color.hex,
    color.role,
    color.name,
    color.locked ? '是' : '否'
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
}

function schemeToJson(scheme: Scheme): string {
  return JSON.stringify(
    {
      $schema: 'color-workbench/scheme@1',
      name: scheme.name,
      baseHex: scheme.baseHex,
      relation: scheme.relation,
      note: scheme.note ?? '',
      colors: scheme.colors.map((color) => ({
        hex: color.hex,
        role: color.role,
        name: color.name,
        locked: color.locked
      })),
      createdAt: new Date(scheme.createdAt).toISOString(),
      updatedAt: new Date(scheme.updatedAt).toISOString(),
      exportedAt: new Date().toISOString()
    },
    null,
    2
  );
}

export default function SchemePage() {
  const {
    board,
    bitmap,
    activeScheme,
    schemeDirty,
    schemeSeed,
    applyScheme,
    saveScheme,
    consumeSchemeSeed,
    openColorInPalette,
    setActiveTab,
    toast
  } = useApp();

  const [baseHex, setBaseHex] = useState(activeScheme?.baseHex ?? board.colors[0]?.hex ?? DEFAULT_BASE);
  const [relation, setRelation] = useState<HarmonyType>(activeScheme?.relation ?? 'analogous');
  const [count, setCount] = useState<3 | 4 | 5 | 6>(() => {
    const size = activeScheme?.colors.length ?? 5;
    return (size >= 3 && size <= 6 ? size : 5) as 3 | 4 | 5 | 6;
  });
  const [style, setStyle] = useState<SchemeStyle>('balanced');
  const [lightness, setLightness] = useState<SchemeLightness>('mid');
  const [useReference, setUseReference] = useState(false);
  const [candidates, setCandidates] = useState<Scheme[]>([]);

  const [lightnessMood, setLightnessMood] = useState<SchemeLightness | null>(null);
  const [timeMood, setTimeMood] = useState<SchemeTimeMood>('day');
  const [tuneDraft, setTuneDraft] = useState<TuneDraft | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const paramsRef = useRef<HTMLElement | null>(null);
  const resultsRef = useRef<HTMLElement | null>(null);

  const revealResults = () => {
    requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  useEffect(() => {
    if (!exportOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExportOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [exportOpen]);

  useEffect(() => {
    if (!schemeSeed) return;
    const list = generateSchemes(schemeSeed.baseHex, {
      count,
      relation,
      style,
      extracted: schemeSeed.extracted
    });
    setCandidates(list);
    setBaseHex(schemeSeed.baseHex);
    setLightnessMood(null);
    toast('已从参考图生成 3 套', 'success');
    revealResults();
    consumeSchemeSeed();
    // 种子只消费一次；其余字段取触发时的当前设置。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schemeSeed]);

  const referenceColors = useMemo(() => {
    if (!bitmap) return [];
    try {
      return extractPaletteFromCanvas(drawToCanvas(bitmap, 640), { maxColors: 8, boxes: 12 }).map(
        (item) => item.hex
      );
    } catch {
      return [];
    }
  }, [bitmap]);

  const validBase = normalizeHex(baseHex) ?? DEFAULT_BASE;

  const exportScheme = activeScheme ?? candidates[0] ?? null;

  useEffect(() => {
    setTuneDraft(null);
  }, [activeScheme?.id]);

  const tuneChanges = useMemo(() => {
    if (!tuneDraft || !activeScheme) return [];
    return activeScheme.colors.reduce<Array<{ id: string; role: string; from: string; to: string }>>(
      (list, color) => {
        const next = tuneDraft.scheme.colors.find((item) => item.id === color.id);
        if (next && next.hex.toUpperCase() !== color.hex.toUpperCase()) {
          list.push({ id: color.id, role: color.role, from: color.hex, to: next.hex });
        }
        return list;
      },
      []
    );
  }, [tuneDraft, activeScheme]);

  const replaceCandidate = (id: string, next: Scheme) => {
    setCandidates((list) =>
      list.map((item) =>
        item.id === id ? { ...next, id: item.id, name: item.name, updatedAt: Date.now() } : item
      )
    );
  };

  const runGenerate = (override?: { baseHex?: string; extracted?: string[] }) => {
    const hex = normalizeHex(override?.baseHex ?? baseHex) ?? DEFAULT_BASE;
    const extracted =
      override?.extracted ?? (useReference && bitmap ? referenceColors : undefined);
    const list = generateSchemes(hex, {
      count,
      relation,
      style,
      lightness,
      extracted: extracted?.length ? extracted : undefined
    });
    setCandidates(list);
    setLightnessMood(null);
    setBaseHex(hex);
    toast(extracted?.length ? '已生成 3 套，并应用参考色校正' : '已生成 3 套', 'success');
    revealResults();
  };

  const startFromReference = () => {
    if (!bitmap) {
      setActiveTab('pick');
      return;
    }
    const hex = referenceColors[0] ?? validBase;
    runGenerate({ baseHex: hex, extracted: referenceColors });
  };

  const startFromBoard = () => {
    if (!board.colors.length) {
      setActiveTab('pick');
      return;
    }
    runGenerate({ baseHex: board.colors[0].hex, extracted: board.colors.map((color) => color.hex) });
  };

  const applyCandidate = (scheme: Scheme) => {
    saveScheme({ ...scheme, id: scheme.id });
    applyScheme(scheme);
    toast('已应用到颜色清单，并存入配色库', 'success');
  };

  const toggleLock = (scheme: Scheme, colorId: string) => {
    replaceCandidate(scheme.id, {
      ...scheme,
      colors: scheme.colors.map((color) =>
        color.id === colorId ? { ...color, locked: !color.locked } : color
      )
    });
  };

  const shuffleCandidate = (scheme: Scheme) => {
    if (scheme.colors.every((color) => color.locked)) {
      toast('全部颜色已锁定，先解锁至少一个颜色', 'info');
      return;
    }
    replaceCandidate(scheme.id, shuffleScheme(scheme));
    toast('已换一批，锁定色保持不变', 'success');
  };

  const toggleCurrentLock = (colorId: string) => {
    if (!activeScheme) return;
    saveScheme({
      ...activeScheme,
      colors: activeScheme.colors.map((color) =>
        color.id === colorId ? { ...color, locked: !color.locked } : color
      ),
      updatedAt: Date.now()
    });
  };

  const shuffleCurrent = () => {
    if (!activeScheme) return;
    if (activeScheme.colors.every((color) => color.locked)) {
      toast('全部颜色已锁定，先解锁至少一个颜色', 'info');
      return;
    }
    saveScheme({ ...shuffleScheme(activeScheme), id: activeScheme.id, updatedAt: Date.now() });
    toast('已换一批，锁定色保持不变', 'success');
  };

  const syncCurrent = () => {
    if (!activeScheme) return;
    const result = applyScheme(activeScheme);
    toast(
      result.added ? `已同步 ${result.added} 色到颜色清单` : '颜色清单已与配色一致',
      result.added ? 'success' : 'info'
    );
  };

  const previewLightnessVariant = (level: SchemeLightness, index: number) => {
    if (!activeScheme) return;
    const variant = makeSchemeVariants(activeScheme)[index];
    if (!variant) return;
    setTuneDraft({ kind: 'lightness', label: SCHEME_LIGHTNESS_LABELS[level], scheme: variant });
    toast(`已生成${SCHEME_LIGHTNESS_LABELS[level]}预览，确认后应用`, 'info');
  };

  const previewTimeMood = (mood: SchemeTimeMood, index: number) => {
    if (!activeScheme) return;
    const variant = makeTimeVariants(activeScheme)[index];
    if (!variant) return;
    setTuneDraft({ kind: 'time', label: SCHEME_TIME_LABELS[mood], scheme: variant });
    toast(`已生成${SCHEME_TIME_LABELS[mood]}时间变体预览，确认后应用`, 'info');
  };

  const applyTuneDraft = () => {
    if (!tuneDraft || !activeScheme) return;
    const { kind, label, scheme } = tuneDraft;
    saveScheme({ ...scheme, id: activeScheme.id, name: activeScheme.name, updatedAt: Date.now() });
    if (kind === 'lightness') {
      const level = LIGHTNESS_ORDER.find((item) => SCHEME_LIGHTNESS_LABELS[item] === label);
      if (level) setLightnessMood(level);
    } else {
      const mood = TIME_ORDER.find((item) => SCHEME_TIME_LABELS[item] === label);
      if (mood) setTimeMood(mood);
    }
    setTuneDraft(null);
    toast(kind === 'lightness' ? `已应用${label}明度` : `已应用${label}时间变体`, 'success');
  };

  const cancelTuneDraft = () => {
    setTuneDraft(null);
    toast('已取消微调预览，当前配色保持不变', 'info');
  };

  const applyCheckedColors = (colors: SchemeColor[]) => {
    if (!activeScheme) return;
    saveScheme({ ...activeScheme, colors, updatedAt: Date.now() });
    toast('已应用检查优化到当前配色', 'success');
  };

  const exportPng = async () => {
    if (!exportScheme) return;
    setBusy(true);
    try {
      const blob = await renderBoardCard(
        schemeAsBoard(exportScheme),
        { template: 'grid', title: exportScheme.name, showValues: true, scale: 2 }
      );
      downloadBlob(blob, `${safeName(exportScheme.name)}-scheme.png`);
      toast('PNG 配色卡已导出', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'PNG 导出失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const exportJson = () => {
    if (!exportScheme) return;
    downloadText(schemeToJson(exportScheme), `${safeName(exportScheme.name)}.json`, 'application/json');
    toast('JSON 已导出', 'success');
  };

  const exportCsv = () => {
    if (!exportScheme) return;
    downloadText(schemeToCsv(exportScheme), `${safeName(exportScheme.name)}.csv`, 'text/csv');
    toast('CSV 已导出', 'success');
  };

  const exportAse = () => {
    if (!exportScheme) return;
    downloadBlob(boardToAse(schemeAsBoard(exportScheme)), `${safeName(exportScheme.name)}.ase`);
    toast('ASE 已导出', 'success');
  };

  const exportAco = () => {
    if (!exportScheme) return;
    downloadBlob(boardToAco(schemeAsBoard(exportScheme)), `${safeName(exportScheme.name)}.aco`);
    toast('ACO 已导出', 'success');
  };

  const exportProcreate = () => {
    if (!exportScheme) return;
    downloadText(
      boardToProcreate(schemeAsBoard(exportScheme)),
      `${safeName(exportScheme.name)}.swatches`,
      'application/json'
    );
    toast('Procreate 色板已导出', 'success');
  };

  const isEmpty = !activeScheme && candidates.length === 0;

  const generatorPanel = (
    <section
      className="card scheme-generator is-expanded"
      aria-label="自定义参数"
      ref={paramsRef}
    >
      <div className="card-head">
        <div>
          <h3 className="card-title">自定义参数</h3>
          <p className="card-sub">基准色、关系、色数与风格</p>
        </div>
        <span className="badge">{SCHEME_LIGHTNESS_LABELS[lightness]}</span>
      </div>
      <div className="scheme-form">
        <div className="field">
          <label className="field-label">基准色</label>
          <div className="input-row">
            <input
              className="input mono"
              value={baseHex}
              onChange={(event) => setBaseHex(event.target.value)}
              placeholder="#FF6B35"
              aria-label="基准色 HEX"
            />
            <input
              type="color"
              className="scheme-color-input"
              value={validBase}
              onChange={(event) => setBaseHex(event.target.value.toUpperCase())}
              aria-label="选择基准色"
            />
          </div>
        </div>
        <div className="field">
          <label className="field-label">配色关系</label>
          <select
            className="select"
            value={relation}
            onChange={(event) => setRelation(event.target.value as HarmonyType)}
          >
            {HARMONY_ORDER.map((type) => (
              <option key={type} value={type}>{HARMONY_LABELS[type]}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field-label">色数</label>
          <div className="segmented">
            {COUNTS.map((value) => (
              <button key={value} className={count === value ? 'active' : ''} onClick={() => setCount(value)}>
                {value}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label className="field-label">明度基调</label>
          <div className="segmented">
            {LIGHTNESS_ORDER.map((level) => (
              <button
                key={level}
                className={lightness === level ? 'active' : ''}
                onClick={() => setLightness(level)}
              >
                {SCHEME_LIGHTNESS_LABELS[level]}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label className="field-label">风格</label>
          <div className="segmented">
            {STYLE_ORDER.map((value) => (
              <button key={value} className={style === value ? 'active' : ''} onClick={() => setStyle(value)}>
                {SCHEME_STYLE_LABELS[value]}
              </button>
            ))}
          </div>
        </div>
        {bitmap ? (
          <div className="field">
            <label className="field-label">参考图校正</label>
            <label className="scheme-switch">
              <input
                type="checkbox"
                checked={useReference}
                onChange={(event) => setUseReference(event.target.checked)}
              />
              <span>使用参考图提取色（{referenceColors.length} 色）</span>
            </label>
          </div>
        ) : null}
        <button className="btn btn-primary" onClick={() => runGenerate()}>生成 3 套</button>
      </div>
    </section>
  );

  const startsPanel = (
    <section className="scheme-starts" aria-label="起步方式">
      <button className="scheme-start-card" onClick={startFromReference}>
        <strong>从参考图开始</strong>
        <span className="card-sub">用参考图提取色替换最近的配色槽位</span>
        <span className="scheme-start-action">
          {bitmap ? '生成参考图配色 →' : '去取色页载入参考图 →'}
        </span>
      </button>
      <button className="scheme-start-card" onClick={() => runGenerate()}>
        <strong>从一个颜色开始</strong>
        <span className="card-sub">当前基准色 {validBase}</span>
        <span className="scheme-start-action">生成 3 套 →</span>
      </button>
      <button className="scheme-start-card" onClick={startFromBoard}>
        <strong>从现有颜色清单开始</strong>
        <span className="card-sub">
          {board.colors.length ? `用颜色清单里的 ${board.colors.length} 个颜色校正` : '颜色清单还没有颜色'}
        </span>
        <span className="scheme-start-action">
          {board.colors.length ? '生成配色 →' : '先去取色页 →'}
        </span>
      </button>
    </section>
  );

  const candidateGrid = (
    <section className="scheme-candidates" aria-label="候选配色">
      {candidates.map((candidate) => (
        <article key={candidate.id} className="scheme-candidate">
          <header className="scheme-candidate-head">
            <div>
              <strong className="scheme-candidate-name">{candidate.name}</strong>
              <p className="card-sub">基准 {candidate.baseHex}</p>
            </div>
            <span className="badge">{candidate.colors.length} 色</span>
          </header>
          <div className="scheme-swatches">
            {candidate.colors.map((color) => (
              <div
                key={color.id}
                className="scheme-swatch"
                style={{ background: color.hex, color: foregroundFor(color.hex) }}
                title={color.name}
              >
                <div className="scheme-swatch-top">
                  <span className="scheme-swatch-role">{color.role}</span>
                  <button
                    className={`scheme-lock ${color.locked ? 'is-locked' : ''}`}
                    onClick={() => toggleLock(candidate, color.id)}
                    title={color.locked ? '解锁该颜色' : '锁定该颜色，换一批时保持不变'}
                  >
                    {color.locked ? '已锁' : '锁定'}
                  </button>
                </div>
                <div className="scheme-swatch-bottom">
                  <span className="hex">{color.hex}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="scheme-candidate-foot">
            <button className="btn btn-sm btn-primary" onClick={() => applyCandidate(candidate)}>
              应用
            </button>
            <button className="btn btn-sm" onClick={() => shuffleCandidate(candidate)}>换一批</button>
          </div>
        </article>
      ))}
    </section>
  );

  const candidatesPanel = candidates.length ? (
    <section className="card scheme-results is-expanded" aria-label="生成结果" ref={resultsRef}>
      <div className="card-head">
        <div>
          <h3 className="card-title">生成结果</h3>
          <p className="card-sub">
            三套候选供你挑选：点「应用」写入配色库并进入当前配色，「换一批」保留已锁定颜色。
          </p>
        </div>
        <span className="badge">{candidates.length} 个</span>
      </div>
      {candidateGrid}
    </section>
  ) : null;

  const currentPanel = activeScheme ? (
    <section className="card">
      <div className="card-head">
        <div>
          <h3 className="card-title">当前配色</h3>
          <p className="card-sub">
            {activeScheme.name} · {HARMONY_LABELS[activeScheme.relation]} · {activeScheme.colors.length} 色
          </p>
        </div>
        <div className="head-actions">
          {schemeDirty ? <span className="badge warn">颜色清单已手动改动</span> : null}
          {schemeDirty ? (
            <button className="btn btn-sm btn-primary" onClick={syncCurrent}>同步到颜色清单</button>
          ) : null}
          <button className="btn btn-sm" onClick={shuffleCurrent}>换一批</button>
        </div>
      </div>
      <div className="scheme-strip" aria-label="当前配色色带">
        {activeScheme.colors.map((color) => (
          <div
            key={color.id}
            className="scheme-strip-color"
            style={{ background: color.hex, color: foregroundFor(color.hex) }}
            role="button"
            tabIndex={0}
            title={`在颜色清单中查看 ${color.name}`}
            onClick={() => openColorInPalette(color.id)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                openColorInPalette(color.id);
              }
            }}
          >
            <div className="scheme-swatch-top">
              <span className="scheme-swatch-role">{color.role}</span>
              <button
                className={`scheme-lock ${color.locked ? 'is-locked' : ''}`}
                onClick={(event) => {
                  event.stopPropagation();
                  toggleCurrentLock(color.id);
                }}
                title={color.locked ? '解锁该颜色' : '锁定该颜色，换一批时保持不变'}
              >
                {color.locked ? '已锁' : '锁定'}
              </button>
            </div>
            <div className="scheme-swatch-bottom">
              <strong>{color.name}</strong>
              <span className="hex">{color.hex}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  ) : null;

  const tunePanel = activeScheme ? (
    <section className="card scheme-tune is-expanded" aria-label="微调">
      <div className="card-head">
        <div>
          <h3 className="card-title">微调</h3>
          <p className="card-sub">明度、时间与氛围，只改配色不写颜色清单</p>
        </div>
        {tuneDraft ? <span className="badge warn">未应用</span> : <span className="badge">可选</span>}
      </div>
      <div className="scheme-tune-body">
        <div className="scheme-tune-row">
          <span className="field-label">明度变体</span>
          <div className="segmented">
            {LIGHTNESS_ORDER.map((level, index) => (
              <button
                key={level}
                className={
                  tuneDraft
                    ? tuneDraft.kind === 'lightness' && tuneDraft.label === SCHEME_LIGHTNESS_LABELS[level]
                      ? 'active'
                      : ''
                    : lightnessMood === level
                      ? 'active'
                      : ''
                }
                onClick={() => previewLightnessVariant(level, index)}
              >
                {SCHEME_LIGHTNESS_LABELS[level]}
              </button>
            ))}
          </div>
          <span className="tiny faint">换一套明暗基调</span>
        </div>
        <div className="scheme-tune-row">
          <span className="field-label">时间变体</span>
          <div className="segmented">
            {TIME_ORDER.map((mood, index) => (
              <button
                key={mood}
                className={
                  tuneDraft
                    ? tuneDraft.kind === 'time' && tuneDraft.label === SCHEME_TIME_LABELS[mood]
                      ? 'active'
                      : ''
                    : timeMood === mood
                      ? 'active'
                      : ''
                }
                onClick={() => previewTimeMood(mood, index)}
              >
                {SCHEME_TIME_LABELS[mood]}
              </button>
            ))}
          </div>
          <span className="tiny faint">按时段调整色温与明度</span>
        </div>
        {tuneDraft ? (
          <div className="scheme-tune-preview" aria-label="微调预览对比">
            <div className="scheme-tune-preview-head">
              <strong>{tuneDraft.label}预览</strong>
              <span className="tiny faint">
                {tuneChanges.length} 个颜色变化
                {activeScheme.colors.some((color) => color.locked)
                  ? `，${activeScheme.colors.filter((color) => color.locked).length} 个锁定色保持不变`
                  : ''}
              </span>
            </div>
            <div className="scheme-tune-compare">
              <div className="scheme-tune-line">
                <span className="tiny faint scheme-tune-caption">当前</span>
                <div className="scheme-swatches">
                  {activeScheme.colors.map((color) => (
                    <div
                      key={color.id}
                      className="scheme-tune-swatch"
                      style={{ background: color.hex, color: foregroundFor(color.hex) }}
                      title={`${color.name} ${color.hex}`}
                    >
                      <span className="hex">{color.hex}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="scheme-tune-line">
                <span className="tiny faint scheme-tune-caption">预览</span>
                <div className="scheme-swatches">
                  {tuneDraft.scheme.colors.map((color) => (
                    <div
                      key={color.id}
                      className="scheme-tune-swatch"
                      style={{ background: color.hex, color: foregroundFor(color.hex) }}
                      title={`${color.name} ${color.hex}`}
                    >
                      <span className="hex">{color.hex}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {tuneChanges.length ? (
              <ul className="scheme-tune-diff">
                {tuneChanges.map((change) => (
                  <li key={change.id}>
                    <span className="scheme-tune-diff-role">{change.role}</span>
                    <i className="scheme-tune-diff-dot" style={{ background: change.from }} />
                    <span className="mono tiny">{change.from}</span>
                    <span className="scheme-tune-arrow">→</span>
                    <i className="scheme-tune-diff-dot" style={{ background: change.to }} />
                    <span className="mono tiny">{change.to}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="tiny faint">该变体没有改变任何颜色</p>
            )}
            <div className="scheme-tune-actions">
              <button className="btn btn-sm btn-primary" onClick={applyTuneDraft}>
                应用
              </button>
              <button className="btn btn-sm" onClick={cancelTuneDraft}>
                取消
              </button>
            </div>
            <p className="tiny faint">预览不会写入配色库，点「应用」后才会保存。</p>
          </div>
        ) : null}
        <SchemePreview scheme={tuneDraft?.scheme ?? exportScheme} expanded />
      </div>
    </section>
  ) : null;

  return (
    <div className="scheme-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">配色</h1>
          <p className="page-desc">从一个颜色或图片生成一套配色，随时换一套或导出。</p>
        </div>
        <div className="head-actions">
          <button className="btn btn-sm" disabled={!exportScheme} onClick={() => setExportOpen(true)}>
            导出
          </button>
          <button
            className="btn btn-sm btn-primary"
            onClick={() => paramsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          >
            生成新配色
          </button>
        </div>
      </div>

      {isEmpty ? (
        <>
          {startsPanel}
          {generatorPanel}
        </>
      ) : (
        <>
          {candidatesPanel}
          {currentPanel}
          {generatorPanel}
          {tunePanel}
          {activeScheme ? <SchemeCheck scheme={exportScheme} expanded onApplyColors={applyCheckedColors} /> : null}
        </>
      )}

      {exportOpen ? (
        <div className="scheme-drawer-backdrop" role="presentation" onClick={() => setExportOpen(false)}>
          <aside
            className="scheme-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="导出配色"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="scheme-drawer-head">
              <div>
                <h3 className="card-title">导出配色</h3>
                <p className="card-sub">
                  {exportScheme ? `${exportScheme.name} · ${exportScheme.colors.length} 色` : '尚未选择配色'}
                </p>
              </div>
              <button className="icon-btn" onClick={() => setExportOpen(false)} aria-label="关闭">✕</button>
            </div>
            <div className="scheme-export-grid">
              <button className="btn" disabled={busy || !exportScheme} onClick={() => void exportPng()}>PNG 卡片</button>
              <button className="btn" disabled={!exportScheme} onClick={exportJson}>JSON</button>
              <button className="btn" disabled={!exportScheme} onClick={exportCsv}>CSV</button>
              <button className="btn" disabled={!exportScheme} onClick={exportAse}>ASE</button>
              <button className="btn" disabled={!exportScheme} onClick={exportAco}>ACO</button>
              <button className="btn" disabled={!exportScheme} onClick={exportProcreate}>Procreate</button>
            </div>
            <p className="tiny faint">
              ASE / ACO / Procreate 会保留颜色名称；CSV 与 JSON 含用途角色。PNG 卡片为网格布局，含名称与色值。
            </p>
            <p className="tiny faint">导出只读取配色数据，不会修改颜色清单。</p>
          </aside>
        </div>
      ) : null}
    </div>
  );
}