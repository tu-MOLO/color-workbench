import { useState } from 'react';
import { useApp } from '../store';
import {
  BOARD_CARD_LABELS,
  boardToAco,
  boardToAse,
  boardToCsv,
  boardToJson,
  boardToProcreate,
  renderBoardCard,
  type BoardCardTemplate
} from '../lib/board-export';
import { downloadBlob, downloadText } from '../lib/export';
import { buildBackup, downloadBackup, importBackupFile } from '../lib/storage';

const safeName = (value: string) => value.replace(/[\\/:*?"<>|]/g, '-').trim() || 'board';

export default function BoardExport() {
  const { board, bitmap, toast, reloadBoards, reloadFavorites } = useApp();
  const [template, setTemplate] = useState<BoardCardTemplate>('grid');
  const [title, setTitle] = useState(board.name);
  const [showValues, setShowValues] = useState(true);
  const [busy, setBusy] = useState(false);
  const [includeImages, setIncludeImages] = useState(false);
  const [importing, setImporting] = useState(false);

  const exportPng = async () => {
    if (!board.colors.length) {
      toast('色板还没有颜色，先取色或混色', 'info');
      return;
    }
    setBusy(true);
    try {
      const blob = await renderBoardCard(
        board,
        { template, title: title.trim() || board.name, showValues, scale: 2 },
        bitmap ?? undefined
      );
      downloadBlob(blob, `${safeName(title || board.name)}-${template}.png`);
      toast('PNG 色板卡已导出', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'PNG 导出失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const exportBackup = async () => {
    setBusy(true);
    try {
      const backup = await buildBackup(includeImages);
      downloadBackup(backup);
      toast(`v2 备份已导出${includeImages ? '（含图片）' : ''}，包含绘画色板`, 'success');
    } catch {
      toast('备份导出失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const importBackup = async (file: File | undefined) => {
    if (!file) return;
    setImporting(true);
    try {
      const stats = await importBackupFile(file, 'merge');
      await reloadBoards();
      await reloadFavorites();
      toast(
        `导入完成：方案 ${stats.palettes} · 色板 ${stats.boards} · 收藏 ${stats.favorites} · 日记 ${stats.calendar} · 图片 ${stats.images}`,
        'success'
      );
    } catch (error) {
      toast(error instanceof Error ? error.message : '导入失败', 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <section className="card board-export">
      <div className="card-head">
        <div>
          <h3 className="card-title">导出与交付</h3>
          <p className="card-sub">PNG 色板卡 · JSON / CSV · ASE · Procreate · ACO · 本地备份 v2</p>
        </div>
        <span className="badge">{board.colors.length} 色</span>
      </div>

      <div className="grid-2">
        <div className="field">
          <label className="field-label" htmlFor="board-export-title">卡片标题</label>
          <input
            id="board-export-title"
            className="input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={48}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="board-export-template">PNG 排版</label>
          <select
            id="board-export-template"
            className="select"
            value={template}
            onChange={(event) => setTemplate(event.target.value as BoardCardTemplate)}
          >
            {(Object.keys(BOARD_CARD_LABELS) as BoardCardTemplate[]).map((key) => (
              <option key={key} value={key}>{BOARD_CARD_LABELS[key]}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex between wrap mt-12">
        <label className="flex tiny muted" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={showValues} onChange={(event) => setShowValues(event.target.checked)} />
          在卡片中显示 HEX
        </label>
        <span className="tiny faint">
          {template === 'photo' ? (bitmap ? '使用当前参考图' : '没有参考图，将用色板渐变代替') : '2x 分辨率 · 保留命名与标签'}
        </span>
      </div>

      <div className="flex wrap mt-12">
        <button className="btn btn-primary" onClick={exportPng} disabled={busy}>
          {busy ? '正在生成…' : '导出 PNG 色板卡'}
        </button>
        <button className="btn btn-sm" onClick={() => downloadText(boardToJson(board), `${safeName(board.name)}.json`, 'application/json')}>
          JSON
        </button>
        <button className="btn btn-sm" onClick={() => downloadText(boardToCsv(board), `${safeName(board.name)}.csv`, 'text/csv')}>
          CSV
        </button>
        <button className="btn btn-sm" onClick={() => downloadBlob(boardToAse(board), `${safeName(board.name)}.ase`)}>
          ASE
        </button>
        <button className="btn btn-sm" onClick={() => downloadText(boardToProcreate(board), `${safeName(board.name)}.swatches`, 'application/json')}>
          Procreate
        </button>
        <button className="btn btn-sm" onClick={() => downloadBlob(boardToAco(board), `${safeName(board.name)}.aco`)}>
          ACO
        </button>
      </div>

      <p className="tiny faint mt-8">
        ASE 为 Adobe Swatch Exchange（Photoshop / Illustrator / Affinity）；Procreate 为 .swatches JSON；ACO 为 Photoshop 传统色板。
        三者都写入颜色名称，ASE/ACO 使用 UTF-16BE 名称，Procreate 以实际软件导入为准。
      </p>

      <div className="section-divider">本地备份 v2</div>
      <div className="flex between wrap">
        <label className="flex tiny muted" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={includeImages} onChange={(event) => setIncludeImages(event.target.checked)} />
          备份包含图片（体积较大）
        </label>
        <div className="flex wrap">
          <button className="btn btn-sm" onClick={exportBackup} disabled={busy}>导出 JSON 备份</button>
          <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
            {importing ? '导入中…' : '导入备份'}
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                void importBackup(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </label>
        </div>
      </div>
      <p className="tiny faint mt-8">
        v1 备份可导入：设计色板照常恢复，绘画色板为空；v2 备份包含方案、绘画色板、色组收藏、日记与图片。
      </p>
    </section>
  );
}