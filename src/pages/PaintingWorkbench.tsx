import { useApp } from '../store';
import PaintingPicker from '../components/PaintingPicker';
import './pick.css';

export default function PaintingWorkbench() {
  const { setActiveTab } = useApp();

  return (
    <div className="pick-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">取色</h1>
          <p className="page-desc">从参考图或色盘取色，颜色先进入已取颜色；选好后一键生成方案。</p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={() => setActiveTab('palette')}>打开颜色清单</button>
        </div>
      </div>

      <div className="pick-page-body">
        <PaintingPicker />
      </div>
    </div>
  );
}