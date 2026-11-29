import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store';
import AddColorDrawer from '../components/AddColorDrawer';
import ColorPickDialog from '../components/ColorPickDialog';
import PickDrawer from '../components/PickDrawer';
import SchemePreview from '../components/SchemePreview';
import SchemeCheck from '../components/SchemeCheck';
import SwatchStrip from '../components/SwatchStrip';
import { HARMONY_ORDER } from '../lib/harmony';
import { SCHEME_ROLE_ORDER, generateSchemes, makeTimeVariants } from '../lib/scheme';
import {
  type HarmonyType,
  type PaintingBoard,
  type Scheme,
  type SchemeColor
} from '../lib/types';
import { clamp, hexToRgb, normalizeHex, oklchToHex, rgbToOklch } from '../lib/color';
import { boardToAco, boardToAse, boardToProcreate, renderBoardCard } from '../lib/board-export';
import { downloadBlob, downloadText } from '../lib/export';
import './palette.css';

const MAX_COLORS = 8;
const UNDO_MS = 8000;
const SAVE_MS = 300;

type DrawerName = 'pick' | 'add' | 'export' | 'gradient' | 'check' | 'color';
type PanelDrawer = 'export' | 'gradient' | 'check';

const DRAWER_TITLES: Record<PanelDrawer, string> = {
  export: '导出',
  gradient: '渐变',
  check: '检查'
};

const isPanelDrawer = (name: DrawerName | null): name is PanelDrawer =>
  name === 'export' || name === 'gradient' || name === 'check';

const safeName = (value: string) => value.replace(/[\\/:*?"<>|]/g, '-').trim() || 'palette';

const clampCount = (size: number): 3 | 4 | 5 | 6 => {
  const value = Math.min(6, Math.max(3, Math.round(size)));
  return value as 3 | 4 | 5 | 6;
};

const randomBaseHex = () => `#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0').toUpperCase()}`;

const nextColorId = () => `swatch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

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
      colors: scheme.colors.map((color) => ({
        hex: color.hex,
        role: color.role,
        name: color.name,
        locked: color.locked
      })),
      exportedAt: new Date().toISOString()
    },
    null,
    2
  );
}

export default function PalettePage() {
  const { activeScheme, board, saveScheme, syncBoardToScheme, toast } = useApp();

  const [current, setCurrent] = useState<Scheme | null>(activeScheme);
  const [activeColorId, setActiveColorId] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<DrawerName | null>(null);
  const [undo, setUndo] = useState<{ scheme: Scheme; message: string } | null>(null);
  const [tunePreview, setTunePreview] = useState<{ label: string; scheme: Scheme } | null>(null);
  const [busy, setBusy] = useState(false);


  const savedRef = useRef<Scheme | null>(activeScheme);
  const addBaselineRef = useRef<string[] | null>(null);
  const activeIdRef = useRef<string | null>(activeScheme?.id ?? null);
  const previousDrawerRef = useRef<string | null>(null);

  const recordUndo = (message: string) => {
    if (current) setUndo({ scheme: current, message });
  };

  useEffect(() => {
    if (!activeScheme || activeScheme.id === activeIdRef.current) return;
    activeIdRef.current = activeScheme.id;
    setCurrent(activeScheme);
    setActiveColorId(null);
    setTunePreview(null);

  }, [activeScheme]);

  useEffect(() => {
    if (!current || savedRef.current === current) return;
    const timer = window.setTimeout(() => {
      saveScheme({ ...current });
      syncBoardToScheme(current);
      savedRef.current = current;
    }, SAVE_MS);
    return () => window.clearTimeout(timer);
  }, [current, saveScheme, syncBoardToScheme]);

  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [undo]);

  useEffect(() => {
    if (drawer !== 'export' && drawer !== 'gradient' && drawer !== 'check') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawer(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer]);

  useEffect(() => {
    if (drawer === 'add' && previousDrawerRef.current !== 'add') {
      addBaselineRef.current = board.colors.map((color) => color.hex.toUpperCase());
    }
    previousDrawerRef.current = drawer;
  }, [drawer, board.colors]);

  useEffect(() => {
    const baseline = addBaselineRef.current;
    if (!baseline || !current) return;
    addBaselineRef.current = null;
    const known = new Set(baseline);
    const added = board.colors.filter((color) => !known.has(color.hex.toUpperCase()));
    if (!added.length) return;
    const nextColors = [...current.colors];
    for (const color of added) {
      if (nextColors.length >= MAX_COLORS) break;
      if (nextColors.some((item) => item.hex.toUpperCase() === color.hex.toUpperCase())) continue;
      nextColors.push({
        id: nextColorId(),
        hex: color.hex.toUpperCase(),
        role: SCHEME_ROLE_ORDER[nextColors.length % SCHEME_ROLE_ORDER.length],
        name: color.name,
        locked: false
      });
    }
    if (nextColors.length === current.colors.length) return;
    recordUndo('已添加颜色');
    setCurrent({ ...current, colors: nextColors, updatedAt: Date.now() });
    // 只处理抽屉新提交进来的颜色。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board.colors, current]);


  const replaceCurrent = (next: Scheme, message: string) => {
    recordUndo(message);
    setCurrent({ ...next, updatedAt: Date.now() });
    setActiveColorId(null);
  };

  const makePalette = (
    baseHex: string,
    options?: { extracted?: string[]; count?: number; relation?: HarmonyType }
  ): Scheme => {
    const [first] = generateSchemes(baseHex, {
      count: clampCount(options?.count ?? current?.colors.length ?? 5),
      relation: options?.relation ?? current?.relation ?? 'analogous',
      extracted: options?.extracted
    });
    return first;
  };

  const openDrawer = (name: DrawerName) => {
    setDrawer(name);
    setActiveColorId(null);
  };

  const swapScheme = () => {
    if (!current) return;
    if (current.colors.every((color) => color.locked)) {
      toast('颜色都锁定了，先解锁再换一套', 'info');
      return;
    }
    const relationIndex = HARMONY_ORDER.indexOf(current.relation);
    const relation = HARMONY_ORDER[(relationIndex + 1) % HARMONY_ORDER.length];
    const [next] = generateSchemes(current.baseHex, {
      count: clampCount(current.colors.length),
      relation
    });
    const colors = current.colors.map((color, index) => {
      if (color.locked) return color;
      const generated = next.colors[index];
      if (!generated) return color;
      return { ...color, hex: generated.hex };
    });
    replaceCurrent({ ...next, id: current.id, colors }, `已换成「${next.name}」`);
    setDrawer(null);
    setActiveColorId(null);
  };

  const togglePanel = (target: 'gradient' | 'check') => {
    setDrawer((previous) => (previous === target ? null : target));
    setActiveColorId(null);
  };

  const previewLightness = (delta: number) => {
    if (!current) return;
    const colors = current.colors.map((color) => {
      if (color.locked) return color;
      const rgb = hexToRgb(color.hex);
      if (!rgb) return color;
      const lch = rgbToOklch(rgb);
      return {
        ...color,
        hex: oklchToHex({ l: clamp(lch.l + delta, 0.05, 0.97), c: lch.c, h: lch.h })
      };
    });
    setTunePreview({ label: delta > 0 ? '亮一点' : '暗一点', scheme: { ...current, colors } });
    setActiveColorId(null);
  };

  const previewTime = (mood: 'day' | 'night') => {
    if (!current) return;
    const variant = makeTimeVariants(current)[mood === 'day' ? 1 : 3];
    setTunePreview({
      label: mood === 'day' ? '白天' : '夜晚',
      scheme: { ...variant, id: current.id, name: current.name }
    });
    setActiveColorId(null);
  };

  const applyTunePreview = () => {
    if (!current || !tunePreview) return;
    replaceCurrent(
      { ...tunePreview.scheme, id: current.id, name: current.name },
      `已应用「${tunePreview.label}」`
    );
    setTunePreview(null);
  };

  const dismissTunePreview = () => setTunePreview(null);

  const patchColor = (id: string, patch: Partial<SchemeColor>) => {
    if (!current) return;
    recordUndo('已修改一格');
    setCurrent({
      ...current,
      colors: current.colors.map((color) => (color.id === id ? { ...color, ...patch } : color)),
      updatedAt: Date.now()
    });
  };

  const applyCheckColors = (colors: SchemeColor[]) => {
    if (!current) return;
    recordUndo('已应用检查优化');
    setCurrent({
      ...current,
      colors: current.colors.map((color, index) => {
        const next = colors[index];
        return next ? { ...color, hex: next.hex } : color;
      }),
      updatedAt: Date.now()
    });

  };

  const lockColor = (id: string) => {
    if (!current) return;
    const target = current.colors.find((color) => color.id === id);
    if (!target) return;
    recordUndo(target.locked ? '已解锁一格' : '已锁定一格');
    setCurrent({
      ...current,
      colors: current.colors.map((color) =>
        color.id === id ? { ...color, locked: !color.locked } : color
      ),
      updatedAt: Date.now()
    });
  };

  const removeColor = (id: string) => {
    if (!current) return;
    recordUndo('已删除一格');
    setCurrent({
      ...current,
      colors: current.colors.filter((color) => color.id !== id),
      updatedAt: Date.now()
    });
    setActiveColorId(null);
  };

  const applyPicked = (colors: string[], baseHex: string) => {
    const scheme = makePalette(baseHex, { extracted: colors });
    if (current) replaceCurrent(scheme, `已换成「${scheme.name}」`);
    else setCurrent(scheme);
    setDrawer(null);
  };

  const startRandom = () => setCurrent(makePalette(randomBaseHex()));

  const startFromColor = (hex: string) => {
    const normalized = normalizeHex(hex.toUpperCase());
    setCurrent(makePalette(normalized ?? randomBaseHex()));
  };

  const undoLast = () => {
    if (!undo) return;
    setCurrent(undo.scheme);
    setUndo(null);
    toast('已撤销', 'info');
  };

  const exportPng = async () => {
    if (!current) return;
    setBusy(true);
    try {
      const blob = await renderBoardCard(schemeAsBoard(current), {
        template: 'grid',
        title: current.name,
        showValues: true,
        scale: 2
      });
      downloadBlob(blob, `${safeName(current.name)}-palette.png`);
      toast('PNG 卡片已导出', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'PNG 导出失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const exportJson = () => {
    if (!current) return;
    downloadText(schemeToJson(current), `${safeName(current.name)}.json`, 'application/json');
    toast('JSON 已导出', 'success');
  };

  const exportCsv = () => {
    if (!current) return;
    downloadText(schemeToCsv(current), `${safeName(current.name)}.csv`, 'text/csv');
    toast('CSV 已导出', 'success');
  };

  const exportAse = () => {
    if (!current) return;
    downloadBlob(boardToAse(schemeAsBoard(current)), `${safeName(current.name)}.ase`);
    toast('ASE 已导出', 'success');
  };

  const exportAco = () => {
    if (!current) return;
    downloadBlob(boardToAco(schemeAsBoard(current)), `${safeName(current.name)}.aco`);
    toast('ACO 已导出', 'success');
  };

  const exportProcreate = () => {
    if (!current) return;
    downloadText(
      boardToProcreate(schemeAsBoard(current)),
      `${safeName(current.name)}.swatches`,
      'application/json'
    );
    toast('Procreate 已导出', 'success');
  };

  const drawersPanel = (
    <>
      <PickDrawer open={drawer === 'pick'} onClose={() => setDrawer(null)} onApply={applyPicked} />
      <AddColorDrawer open={drawer === 'add'} onClose={() => setDrawer(null)} />
      <ColorPickDialog
        open={drawer === 'color'}
        onClose={() => setDrawer(null)}
        onConfirm={(hex) => {
          startFromColor(hex);
          setDrawer(null);
        }}
      />
      {isPanelDrawer(drawer) ? (
        <div className="palette-drawer-backdrop" role="presentation" onClick={() => setDrawer(null)}>
          <aside
            className="palette-drawer is-wide"
            role="dialog"
            aria-modal="true"
            aria-label={DRAWER_TITLES[drawer]}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="palette-drawer-head">
              <div>
                <h3 className="palette-drawer-title">{DRAWER_TITLES[drawer]}</h3>
                <p className="palette-drawer-sub">
                  {current ? `${current.name} · ${current.colors.length} 色` : '还没有配色'}
                </p>
              </div>
              <button className="icon-btn" onClick={() => setDrawer(null)} aria-label={`关闭${DRAWER_TITLES[drawer]}`}>×</button>
            </div>
            <div className="palette-drawer-body">
              {drawer === 'export' ? (
                <>
                  <div className="palette-export-grid">
                    <button className="btn" disabled={busy || !current} onClick={() => void exportPng()}>PNG 卡片</button>
                    <button className="btn" disabled={!current} onClick={exportJson}>JSON</button>
                    <button className="btn" disabled={!current} onClick={exportCsv}>CSV</button>
                    <button className="btn" disabled={!current} onClick={exportAse}>ASE</button>
                    <button className="btn" disabled={!current} onClick={exportAco}>ACO</button>
                    <button className="btn" disabled={!current} onClick={exportProcreate}>Procreate</button>
                  </div>
                  <p className="tiny faint">ASE / ACO / Procreate 会保留颜色名称，CSV 与 JSON 含用途。</p>
                </>
              ) : null}
              {drawer === 'gradient' ? <SchemePreview scheme={current} expanded /> : null}
              {drawer === 'check' ? (
                <SchemeCheck scheme={current} expanded onApplyColors={applyCheckColors} />
              ) : null}
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );

  const tuneChanges = current && tunePreview
    ? current.colors.flatMap((from, index) => {
        const to = tunePreview.scheme.colors[index];
        if (!to || to.hex.toUpperCase() === from.hex.toUpperCase()) return [];
        return [{ from, to }];
      })
    : [];

  if (!current) {
    return (
      <div className="palette-page">
        <div className="page-head">
          <div>
            <h1 className="page-title">配色</h1>
            <p className="page-desc">从一个颜色或图片生成一套配色。</p>
          </div>
        </div>
        <section className="palette-starts" aria-label="起步方式">
          <button className="palette-start-card" onClick={() => openDrawer('pick')}>
            <strong>从图片开始</strong>
            <span>取 1–8 个颜色，一键生成一套</span>
          </button>
          <button className="palette-start-card" onClick={() => openDrawer('color')}>
            <strong>选一个颜色</strong>
            <span>以这个颜色为基准生成一套</span>
          </button>
          <button className="palette-start-card" onClick={startRandom}>
            <strong>随机一套</strong>
            <span>随机基准色生成一套</span>
          </button>
        </section>
        {drawersPanel}
      </div>
    );
  }

  return (
    <div className="palette-page">
      {undo ? (
        <div className="palette-undo" role="status">
          <span>{undo.message}</span>
          <button className="btn btn-sm" onClick={undoLast}>撤销</button>
        </div>
      ) : null}

      <div className="page-head">
        <div>
          <h1 className="page-title">配色</h1>
          <p className="page-desc">{current.name} · {current.colors.length} 色</p>
        </div>
        <div className="head-actions">
          <button className="btn btn-sm" onClick={swapScheme}>换一套</button>
          <button className="btn btn-sm" onClick={() => openDrawer('pick')}>从图片取色</button>
          <button className="btn btn-sm" onClick={() => openDrawer('export')}>导出</button>
        </div>
      </div>

      <SwatchStrip
        colors={current.colors}
        activeId={activeColorId}
        onSelect={(id) => {
          setActiveColorId(id);
        }}
        onChange={patchColor}
        onAdd={() => {
          if (current.colors.length >= MAX_COLORS) return;
          openDrawer('add');
        }}
        onLock={lockColor}
        onRemove={removeColor}
      />

      {tunePreview ? (
        <section className="palette-tune" aria-label="调整预览">
          <div className="palette-tune-head">
            <span className="palette-tune-badge">未应用</span>
            <strong className="palette-tune-title">{tunePreview.label}</strong>
            <div className="palette-tune-btns">
              <button className="btn btn-sm btn-primary" onClick={applyTunePreview}>应用</button>
              <button className="btn btn-sm" onClick={dismissTunePreview}>取消</button>
            </div>
          </div>
          <div className="palette-tune-band">
            <span className="palette-tune-band-label">当前</span>
            <div className="palette-tune-band-row">
              {current.colors.map((color) => (
                <span
                  key={color.id}
                  className="palette-tune-chip"
                  style={{ background: color.hex }}
                  title={`${color.role} ${color.hex}`}
                />
              ))}
            </div>
          </div>
          <div className="palette-tune-band">
            <span className="palette-tune-band-label">预览</span>
            <div className="palette-tune-band-row">
              {tunePreview.scheme.colors.map((color) => (
                <span
                  key={color.id}
                  className="palette-tune-chip"
                  style={{ background: color.hex }}
                  title={`${color.role} ${color.hex}`}
                />
              ))}
            </div>
          </div>
          {tuneChanges.length ? (
            <ul className="palette-tune-diffs">
              {tuneChanges.map(({ from, to }) => (
                <li className="palette-tune-diff" key={from.id}>
                  <span className="palette-tune-diff-role">{from.role}</span>
                  <span className="palette-tune-diff-hex mono">{from.hex}</span>
                  <span className="palette-tune-diff-arrow" aria-hidden="true">→</span>
                  <span className="palette-tune-diff-hex mono">{to.hex}</span>
                  <span className="palette-tune-diff-chip" style={{ background: to.hex }} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="palette-tune-empty">锁定色保持不变，其余颜色没有改动。</p>
          )}
        </section>
      ) : null}

      <div className="palette-actions">
        <button className="btn btn-sm" onClick={() => previewLightness(0.06)}>亮一点</button>
        <button className="btn btn-sm" onClick={() => previewLightness(-0.06)}>暗一点</button>
        <button className="btn btn-sm" onClick={() => previewTime('day')}>白天</button>
        <button className="btn btn-sm" onClick={() => previewTime('night')}>夜晚</button>
        <button
          className={`btn btn-sm ${drawer === 'gradient' ? 'btn-primary' : ''}`}
          onClick={() => togglePanel('gradient')}
        >
          看渐变
        </button>
        <button
          className={`btn btn-sm ${drawer === 'check' ? 'btn-primary' : ''}`}
          onClick={() => togglePanel('check')}
        >
          检查
        </button>
      </div>

      {drawersPanel}
    </div>
  );
}