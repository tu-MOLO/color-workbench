import { useMemo, useState } from 'react';
import { useApp } from '../store';
import {
  TEMPLATE_LABELS,
  downloadBlob,
  downloadText,
  paletteToCss,
  paletteToHtmlReport,
  paletteToJson,
  paletteToTailwind,
  renderPaletteCard,
  type TemplateId
} from '../lib/export';
import { buildBackup, downloadBackup, importBackupFile } from '../lib/storage';
import { CopyButton } from './ui';

const safeName = (value: string) => value.replace(/[\\/:*?"<>|]/g, '-').trim() || 'palette';

export default function ExportPanel() {
  const { palette, bitmap, toast, reloadFavorites } = useApp();
  const [template, setTemplate] = useState<TemplateId>('classic');
  const [title, setTitle] = useState(palette.name);
  const [showValues, setShowValues] = useState(true);
  const [codeTab, setCodeTab] = useState<'css' | 'tailwind' | 'json'>('css');
  const [busy, setBusy] = useState(false);
  const [includeImages, setIncludeImages] = useState(false);
  const [importing, setImporting] = useState(false);

  const css = useMemo(() => paletteToCss(palette), [palette]);
  const tailwind = useMemo(() => paletteToTailwind(palette), [palette]);
  const json = useMemo(() => paletteToJson(palette), [palette]);
  const code = codeTab === 'css' ? css : codeTab === 'tailwind' ? tailwind : json;

  const exportPng = async () => {
    setBusy(true);
    try {
      const blob = await renderPaletteCard(palette, { template, title, showValues, scale: 2 }, bitmap ?? undefined);
      downloadBlob(blob, `${safeName(title)}-${template}.png`);
      toast('PNG 配色卡片已导出', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'PNG 导出失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const exportReport = () => {
    const html = paletteToHtmlReport(palette);
    downloadText(html, `${safeName(palette.name)}-wcag-report.html`, 'text/html');
    toast('HTML 审查报告已导出', 'success');
  };

  const previewReport = () => {
    const html = paletteToHtmlReport(palette);
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    window.open(url, '_blank');
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const exportBackup = async () => {
    setBusy(true);
    try {
      const backup = await buildBackup(includeImages);
      downloadBackup(backup);
      toast(`备份已导出${includeImages ? '（含图片）' : ''}`, 'success');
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
      await reloadFavorites();
      toast(`导入完成：方案 ${stats.palettes} · 色板 ${stats.boards} · 收藏 ${stats.favorites} · 日历 ${stats.calendar} · 图片 ${stats.images}`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : '导入失败', 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h3 className="card-title">交付与导出</h3>
          <p className="card-sub">PNG 卡片 · CSS / Tailwind / JSON · HTML 审查报告 · 本地备份</p>
        </div>
        <span className="badge">全部本地生成</span>
      </div>

      <div className="section-divider">配色卡片 PNG</div>
      <div className="grid-2">
        <div className="field">
          <label className="field-label" htmlFor="export-title">卡片标题</label>
          <input
            id="export-title"
            className="input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={48}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="export-template">排版模板</label>
          <select
            id="export-template"
            className="select"
            value={template}
            onChange={(event) => setTemplate(event.target.value as TemplateId)}
          >
            {(Object.keys(TEMPLATE_LABELS) as TemplateId[]).map((key) => (
              <option key={key} value={key}>{TEMPLATE_LABELS[key]}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex between wrap mt-12">
        <label className="flex tiny muted" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={showValues} onChange={(event) => setShowValues(event.target.checked)} />
          在卡片中显示 HEX 色值
        </label>
        <span className="tiny faint">
          {template === 'collage' ? (bitmap ? '将使用当前上传图片' : '未上传图片，将导出纯色版') : '2x 分辨率导出'}
        </span>
      </div>

      <div className="flex wrap mt-12">
        <button className="btn btn-primary" onClick={exportPng} disabled={busy}>
          {busy ? '正在生成…' : '导出 PNG 卡片'}
        </button>
        <button className="btn btn-sm" onClick={previewReport}>预览 HTML 报告</button>
        <button className="btn btn-sm" onClick={exportReport}>下载 HTML 报告</button>
      </div>

      <div className="section-divider">代码导出</div>
      <div className="segmented">
        <button className={codeTab === 'css' ? 'active' : ''} onClick={() => setCodeTab('css')}>CSS 变量</button>
        <button className={codeTab === 'tailwind' ? 'active' : ''} onClick={() => setCodeTab('tailwind')}>Tailwind</button>
        <button className={codeTab === 'json' ? 'active' : ''} onClick={() => setCodeTab('json')}>JSON</button>
      </div>
      <pre className="code-block mt-12">{code}</pre>
      <div className="flex wrap mt-8">
        <CopyButton text={code} label="复制代码" />
        <button
          className="btn btn-sm btn-ghost"
          onClick={() =>
            downloadText(
              code,
              `${safeName(palette.name)}.${codeTab === 'css' ? 'css' : codeTab === 'tailwind' ? 'config.js' : 'json'}`,
              codeTab === 'json' ? 'application/json' : 'text/plain'
            )
          }
        >
          下载文件
        </button>
        <span className="tiny faint">角色命名：background / surface / text / primary / accent</span>
      </div>

      <div className="section-divider">本地备份</div>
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
    </section>
  );
}