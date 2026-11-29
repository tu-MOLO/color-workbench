import { useApp } from '../store';

export default function ModeSwitch() {
  const { appMode, setAppMode } = useApp();
  return (
    <div className="mode-switch" role="group" aria-label="工作模式">
      <button
        className={appMode === 'design' ? 'active' : ''}
        onClick={() => setAppMode('design')}
        title="设计模式：语义色板、WCAG 审查、图表试色与代码导出"
      >
        <span aria-hidden="true">◇</span> 设计模式
      </button>
      <button
        className={appMode === 'painting' ? 'active' : ''}
        onClick={() => setAppMode('painting')}
        title="绘画模式：自由色板、参考取色、混色与色阶、色组导出"
      >
        <span aria-hidden="true">✎</span> 绘画模式
      </button>
    </div>
  );
}