import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store';
import { downloadBlob } from '../lib/export';
import { drawToCanvas, fileToBitmap } from '../lib/extract';
import { normalizeHex } from '../lib/color';
import { extractHexPalette, transferImageData } from '../lib/color-transfer';
import { PALETTE_LIBRARIES, PALETTE_LIBRARY_GROUPS } from '../lib/paletteLibraries';
import './color-transfer.css';

type TransferMode = 'swap' | 'single';
type TargetSource = 'library' | 'manual';

const MODES: Array<{ id: TransferMode; label: string }> = [
  { id: 'swap', label: '两张图互换' },
  { id: 'single', label: '单图换配色' }
];

interface TransferSlot {
  file: File | null;
  originalUrl: string | null;
  resultUrl: string | null;
  resultCanvas: HTMLCanvasElement | null;
  palette: string[];
}

interface TransferPreview {
  canvas: HTMLCanvasElement;
  dataUrl: string;
}

const EMPTY_SLOT: TransferSlot = {
  file: null,
  originalUrl: null,
  resultUrl: null,
  resultCanvas: null,
  palette: []
};

const parseHexList = (text: string): string[] => {
  const hexes = new Set<string>();
  for (const token of text.split(/[\s,;，；]+/)) {
    const hex = normalizeHex(token);
    if (hex) hexes.add(hex);
  }
  return [...hexes];
};

const loadCanvas = async (file: File): Promise<HTMLCanvasElement> => {
  const bitmap = await fileToBitmap(file);
  try {
    return drawToCanvas(bitmap, 1280);
  } finally {
    bitmap.close();
  }
};

const renderTransfer = (
  canvas: HTMLCanvasElement,
  source: string[],
  target: string[]
): TransferPreview | null => {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const sourceData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const resultData = transferImageData(sourceData, source, target);

  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const outCtx = out.getContext('2d', { willReadFrequently: true });
  if (!outCtx) return null;
  outCtx.putImageData(resultData, 0, 0);
  return { canvas: out, dataUrl: out.toDataURL('image/png') };
};

function TransferImageCard({
  title,
  hint,
  idleHint,
  slot,
  disabled,
  onPick,
  onClear,
  onDownload
}: {
  title: string;
  hint: string;
  idleHint: string;
  slot: TransferSlot;
  disabled: boolean;
  onPick: (file: File) => void;
  onClear: () => void;
  onDownload: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <section className="transfer-card">
      <div className="transfer-card-head">
        <div>
          <h2 className="transfer-card-title">{title}</h2>
          <p className="transfer-card-hint">{hint}</p>
        </div>
        <button
          className="btn btn-sm"
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
        >
          {slot.file ? '重新选择' : '选择图片'}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) onPick(file);
          }}
        />
      </div>

      {slot.palette.length ? (
        <div className="transfer-palette" aria-label={`${title} 调色板`}>
          {slot.palette.map((hex, index) => (
            <span key={`${hex}-${index}`} style={{ background: hex }} title={hex} />
          ))}
        </div>
      ) : null}

      {slot.file ? (
        <div className="transfer-previews">
          <figure className="transfer-preview">
            <div className="transfer-frame">
              {slot.originalUrl ? <img src={slot.originalUrl} alt={`${title} 原图`} /> : null}
            </div>
            <figcaption className="transfer-caption">原图</figcaption>
          </figure>
          <figure className="transfer-preview">
            <div className="transfer-frame">
              {slot.resultUrl ? (
                <img src={slot.resultUrl} alt={`${title} 转换结果`} />
              ) : (
                <span className="transfer-placeholder">{idleHint}</span>
              )}
            </div>
            <figcaption className="transfer-caption">结果</figcaption>
          </figure>
        </div>
      ) : (
        <button className="transfer-drop" type="button" onClick={() => inputRef.current?.click()}>
          <span className="transfer-drop-icon">＋</span>
          <span>点击选择图片（最长边自动缩至 1280px 内）</span>
        </button>
      )}

      <div className="transfer-card-actions">
        <button
          className="btn btn-sm"
          type="button"
          onClick={onDownload}
          disabled={disabled || !slot.resultCanvas}
        >
          下载 PNG
        </button>
        <button
          className="btn btn-sm btn-ghost"
          type="button"
          onClick={onClear}
          disabled={disabled || !slot.file}
        >
          清除
        </button>
      </div>
    </section>
  );
}

export default function ColorTransferPage() {
  const { toast } = useApp();
  const [mode, setMode] = useState<TransferMode>('swap');
  const [busy, setBusy] = useState(false);
  const [slotA, setSlotA] = useState<TransferSlot>(EMPTY_SLOT);
  const [slotB, setSlotB] = useState<TransferSlot>(EMPTY_SLOT);
  const [singleSlot, setSingleSlot] = useState<TransferSlot>(EMPTY_SLOT);
  const [targetSource, setTargetSource] = useState<TargetSource>('library');
  const [paletteId, setPaletteId] = useState('');
  const [manualHex, setManualHex] = useState('');
  const objectUrls = useRef<Set<string>>(new Set());

  useEffect(() => {
    const urls = objectUrls.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const previewUrl = (file: File): string => {
    const url = URL.createObjectURL(file);
    objectUrls.current.add(url);
    return url;
  };

  const releaseUrl = (url: string | null) => {
    if (!url) return;
    URL.revokeObjectURL(url);
    objectUrls.current.delete(url);
  };

  const pickFile = (slot: TransferSlot, setSlot: (next: TransferSlot) => void, file: File) => {
    releaseUrl(slot.originalUrl);
    setSlot({ ...EMPTY_SLOT, file, originalUrl: previewUrl(file) });
  };

  const clearSlot = (slot: TransferSlot, setSlot: (next: TransferSlot) => void) => {
    releaseUrl(slot.originalUrl);
    setSlot(EMPTY_SLOT);
  };


  const download = (canvas: HTMLCanvasElement | null, filename: string) => {
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, filename);
      else toast('下载失败，请重试', 'error');
    }, 'image/png');
  };

  const runSwap = async () => {
    if (busy) return;
    if (!slotA.file || !slotB.file) {
      toast('请先选择图 A 与图 B', 'error');
      return;
    }
    setBusy(true);
    try {
      const [canvasA, canvasB] = await Promise.all([loadCanvas(slotA.file), loadCanvas(slotB.file)]);
      const paletteA = extractHexPalette(canvasA, 6);
      const paletteB = extractHexPalette(canvasB, 6);
      if (!paletteA.length || !paletteB.length) {
        toast('未能从图片中提取配色，请换一张图片', 'error');
        return;
      }
      const resultA = renderTransfer(canvasA, paletteA, paletteB);
      const resultB = renderTransfer(canvasB, paletteB, paletteA);
      if (!resultA || !resultB) {
        toast('转换失败，请换一张图片', 'error');
        return;
      }
      setSlotA((slot) => ({
        ...slot,
        palette: paletteA,
        resultUrl: resultA.dataUrl,
        resultCanvas: resultA.canvas
      }));
      setSlotB((slot) => ({
        ...slot,
        palette: paletteB,
        resultUrl: resultB.dataUrl,
        resultCanvas: resultB.canvas
      }));
      toast('配色互换完成', 'success');
    } catch {
      clearSlot(slotA, setSlotA);
      clearSlot(slotB, setSlotB);
      toast('图片解码失败，请换一张图片', 'error');
    } finally {
      setBusy(false);
    }
  };

  const selectedPalette = useMemo(
    () => PALETTE_LIBRARIES.find((palette) => palette.id === paletteId) ?? null,
    [paletteId]
  );
  const manualHexes = useMemo(() => parseHexList(manualHex), [manualHex]);
  const targetHexes =
    targetSource === 'library' ? selectedPalette?.colors.map((color) => color.hex) ?? [] : manualHexes;

  const palettesByGroup = useMemo(
    () =>
      PALETTE_LIBRARY_GROUPS.map((group) => ({
        group,
        palettes: PALETTE_LIBRARIES.filter((palette) => palette.group === group.id)
      })).filter((entry) => entry.palettes.length > 0),
    []
  );

  const runSingle = async () => {
    if (busy) return;
    if (!singleSlot.file) {
      toast('请先选择一张图片', 'error');
      return;
    }
    if (!targetHexes.length) {
      toast(targetSource === 'library' ? '请选择一个配色方案' : '请输入至少一个有效 HEX', 'error');
      return;
    }
    setBusy(true);
    try {
      const canvas = await loadCanvas(singleSlot.file);
      const palette = extractHexPalette(canvas, 6);
      if (!palette.length) {
        toast('未能从图片中提取配色，请换一张图片', 'error');
        return;
      }
      const result = renderTransfer(canvas, palette, targetHexes);
      if (!result) {
        toast('转换失败，请换一张图片', 'error');
        return;
      }
      setSingleSlot((slot) => ({
        ...slot,
        palette,
        resultUrl: result.dataUrl,
        resultCanvas: result.canvas
      }));
      toast('配色转换完成', 'success');
    } catch {
      clearSlot(singleSlot, setSingleSlot);
      toast('图片解码失败，请换一张图片', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="transfer-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">色彩转换</h1>
          <p className="page-desc">
            用另一张图的配色重绘当前图片，或指定配色库方案与手输 HEX 换色；保留原图明暗层次，全部在本地浏览器完成。
          </p>
        </div>
        <div className="head-actions">
          <div className="segmented transfer-mode" role="group" aria-label="转换模式">
            {MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={mode === item.id ? 'active' : ''}
                aria-pressed={mode === item.id}
                onClick={() => setMode(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {mode === 'swap' ? (
        <>
          <div className="transfer-toolbar">
            <span className="tiny faint">两张图各提取 6 色后互相重绘</span>
            <button className="btn btn-primary" type="button" onClick={() => { void runSwap(); }} disabled={busy}>
              {busy ? '生成中…' : '生成互换'}
            </button>
          </div>
          <div className="transfer-grid">
            <TransferImageCard
              title="图 A"
              hint="用图 B 的配色重绘图 A"
              idleHint="点击「生成互换」后显示"
              slot={slotA}
              disabled={busy}
              onPick={(file) => pickFile(slotA, setSlotA, file)}
              onClear={() => clearSlot(slotA, setSlotA)}
              onDownload={() => download(slotA.resultCanvas, 'swap-A.png')}
            />
            <TransferImageCard
              title="图 B"
              hint="用图 A 的配色重绘图 B"
              idleHint="点击「生成互换」后显示"
              slot={slotB}
              disabled={busy}
              onPick={(file) => pickFile(slotB, setSlotB, file)}
              onClear={() => clearSlot(slotB, setSlotB)}
              onDownload={() => download(slotB.resultCanvas, 'swap-B.png')}
            />
          </div>
        </>
      ) : (
        <div className="transfer-grid">
          <section className="transfer-card">
            <div className="transfer-card-head">
              <div>
                <h2 className="transfer-card-title">目标配色</h2>
                <p className="transfer-card-hint">来自配色库方案，或手动输入 HEX</p>
              </div>
            </div>

            <div className="segmented transfer-source" role="group" aria-label="配色来源">
              <button
                type="button"
                className={targetSource === 'library' ? 'active' : ''}
                aria-pressed={targetSource === 'library'}
                onClick={() => setTargetSource('library')}
              >
                配色库方案
              </button>
              <button
                type="button"
                className={targetSource === 'manual' ? 'active' : ''}
                aria-pressed={targetSource === 'manual'}
                onClick={() => setTargetSource('manual')}
              >
                手动 HEX
              </button>
            </div>

            {targetSource === 'library' ? (
              <select
                className="select"
                value={paletteId}
                onChange={(event) => setPaletteId(event.target.value)}
                aria-label="选择配色方案"
              >
                <option value="">选择配色方案</option>
                {palettesByGroup.map((entry) => (
                  <optgroup key={entry.group.id} label={entry.group.name}>
                    {entry.palettes.map((palette) => (
                      <option key={palette.id} value={palette.id}>
                        {palette.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            ) : (
              <>
                <textarea
                  className="textarea transfer-manual"
                  value={manualHex}
                  onChange={(event) => setManualHex(event.target.value)}
                  placeholder={'每行一个 HEX，例如\n#C0392B\n#2E86AB'}
                  aria-label="手动输入 HEX"
                />
                <span className="transfer-hex-count">识别到 {manualHexes.length} 个有效色</span>
              </>
            )}

            {targetHexes.length ? (
              <div className="transfer-palette" aria-label="目标配色">
                {targetHexes.map((hex, index) => (
                  <span key={`${hex}-${index}`} style={{ background: hex }} title={hex} />
                ))}
              </div>
            ) : null}

            <div className="transfer-card-actions">
              <button className="btn btn-primary" type="button" onClick={() => { void runSingle(); }} disabled={busy}>
                {busy ? '生成中…' : '生成转换'}
              </button>
            </div>
          </section>

          <TransferImageCard
            title="待转换图片"
            hint="用目标配色重绘，保留原图明暗层次"
            idleHint="点击「生成转换」后显示"
            slot={singleSlot}
            disabled={busy}
            onPick={(file) => pickFile(singleSlot, setSingleSlot, file)}
            onClear={() => clearSlot(singleSlot, setSingleSlot)}
            onDownload={() => download(singleSlot.resultCanvas, 'transfer.png')}
          />
        </div>
      )}
    </div>
  );
}