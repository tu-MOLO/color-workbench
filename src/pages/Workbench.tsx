import ImagePanel from '../components/ImagePanel';
import PalettePanel from '../components/PalettePanel';
import ExportPanel from '../components/ExportPanel';
import { ColorInspector } from '../components/ColorInspector';
import AuditPanel from '../components/AuditPanel';
import { useApp } from '../store';

export default function Workbench() {
  const { selectedColor, setActiveTab, addFavorite } = useApp();

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">配色工作台</h1>
          <p className="page-desc">
            从一张图片或一个色值出发：自动提取主色、生成和谐方案、按 WCAG 2.1 审查对比度与色盲风险，并在保持色相的前提下修复，最后导出可用代码。
          </p>
        </div>
        <div className="head-actions">
          <div className="current-color">
            <span className="dot" style={{ background: selectedColor }} />
            {selectedColor}
          </div>
          <button className="btn" onClick={() => setActiveTab('favorites')}>收藏夹</button>
          <button className="btn btn-primary" onClick={() => { void addFavorite(); }}>收藏当前方案</button>
        </div>
      </div>

      <div className="workbench-grid">
        <div className="workbench-main">
          <ImagePanel />
          <PalettePanel />
          <ExportPanel />
        </div>
        <div className="workbench-side">
          <ColorInspector />
          <AuditPanel />
        </div>
      </div>
    </div>
  );
}