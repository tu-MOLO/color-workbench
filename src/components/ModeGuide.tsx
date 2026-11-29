import { useEffect, useState } from 'react';
import { useApp } from '../store';

const guideKey = (mode: string) => `cw.guide.${mode}`;

const PAINTING_STEPS = [
  { index: '①', title: '取色', desc: '从参考图或色盘取色' },
  { index: '②', title: '生成', desc: '一键生成 3 个候选' },
  { index: '③', title: '微调', desc: '调明度、时间与氛围后导出' }
];

interface GuideStep {
  title: string;
  desc: string;
  tab?: string;
  action?: string;
}

const DESIGN_STEPS: GuideStep[] = [
  { title: '取色或输入', desc: '上传图片、用吸管，或直接输入 HEX / RGB / HSL / CMYK。' },
  { title: '生成并审查', desc: '选定主色生成背景/表面/文字/主色/强调，检查对比度与色盲风险。' },
  { title: '导出交付', desc: '导出 PNG 卡片、CSS / Tailwind / JSON，或 HTML 审查报告。' }
];

export default function ModeGuide() {
  const { appMode, activeTab, setActiveTab } = useApp();
  const homeTab = appMode === 'design' ? 'workbench' : 'pick';
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    try {
      setHidden(localStorage.getItem(guideKey(appMode)) === 'hidden');
    } catch {
      setHidden(false);
    }
  }, [appMode]);

  if (activeTab !== homeTab || hidden) return null;

  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(guideKey(appMode), 'hidden');
    } catch {
      /* ignore */
    }
  };

  if (appMode === 'painting') {
    return (
      <section className="guide-card guide-inline">
        <div className="guide-head">
          <div>
            <strong>第一次用绘画模式？</strong>
            <span>按这三步完成一次完整流程。</span>
          </div>
          <button className="btn btn-sm btn-ghost" onClick={dismiss}>知道了</button>
        </div>
        <div className="guide-inline-steps">
          {PAINTING_STEPS.map((step) => (
            <span key={step.title}>
              <b>{step.index}</b> {step.title} · {step.desc}
            </span>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="guide-card">
      <div className="guide-head">
        <div>
          <strong>第一次用设计模式？</strong>
          <span>按这三步完成一次完整流程。</span>
        </div>
        <button className="btn btn-sm btn-ghost" onClick={dismiss}>知道了</button>
      </div>
      <ol className="guide-steps">
        {DESIGN_STEPS.map((step, index) => (
          <li key={step.title}>
            <span className="guide-index">{index + 1}</span>
            <div className="guide-text">
              <strong>{step.title}</strong>
              <p>{step.desc}</p>
            </div>
            {step.tab && step.tab !== activeTab ? (
              <button
                className="btn btn-sm"
                onClick={() => setActiveTab(step.tab!)}
              >
                {step.action}
              </button>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}