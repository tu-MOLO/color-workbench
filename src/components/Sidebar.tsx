import { LIBRARY_TABS, useApp } from '../store';
import { termsFor } from '../lib/term';

interface NavItem {
  id: string;
  label: string;
  desc: string;
  icon: string;
}

const DESIGN_NAV: Array<{ label: string; items: NavItem[] }> = [
  {
    label: '开始',
    items: [
      { id: 'workbench', label: '工作台', desc: '取色或输入，生成可审查的方案', icon: '◆' }
    ]
  },
  {
    label: '工具',
    items: [
      { id: 'charts', label: '图表试色', desc: '验证图表系列色是否可区分', icon: '▤' },
      { id: 'gradient', label: '渐变工坊', desc: '生成渐变并导出 CSS / PNG', icon: '◧' },
      { id: 'wheel', label: '规则配色器', desc: '在色环上找和谐关系', icon: '◎' }
    ]
  },
  {
    label: '资料',
    items: [
      { id: 'favorites', label: '收藏夹', desc: '保存并命名配色方案', icon: '★' },
      { id: 'calendar', label: '色彩日历', desc: '按日期记录色卡与心情', icon: '▦' }
    ]
  }
];

const PAINTING_CLASSIC_NAV: Array<{ label: string; items: NavItem[] }> = [
  {
    label: '开始',
    items: [{ id: 'scheme', label: '配色', desc: '当前配色、生成与导出', icon: '◆' }]
  },
  {
    label: '找色',
    items: [{ id: 'pick', label: '取色', desc: '吸管与框选取色，进入候选色', icon: '✎' }]
  },
  {
    label: '整理',
    items: [{ id: 'palette', label: '颜色清单', desc: '整理颜色明细与色组，是配色的原料', icon: '▦' }]
  },
  {
    label: '沉淀',
    items: [{ id: 'library', label: '我的', desc: '保存的配色与记录', icon: '★' }]
  },
  {
    label: '更多',
    items: [{ id: 'settings', label: '设置与数据', desc: '主题、备份与清空', icon: '⚙' }]
  }
];

const PAINTING_MINIMAL_NAV: Array<{ label: string; items: NavItem[] }> = [
  {
    label: '开始',
    items: [{ id: 'scheme', label: '配色', desc: '看颜色、换一套、导出', icon: '◆' }]
  },
  {
    label: '沉淀',
    items: [{ id: 'library', label: '我的', desc: '保存的配色与记录', icon: '★' }]
  },
  {
    label: '更多',
    items: [{ id: 'settings', label: '设置与数据', desc: '主题、备份与清空', icon: '⚙' }]
  }
];

const LIBRARY_NAV: Array<{ label: string; items: NavItem[] }> = [
  {
    label: '素材库',
    items: [{ id: 'swatches', label: '色彩素材', desc: '颜色库、配色库与色彩转换', icon: '◈' }]
  },
  {
    label: '更多',
    items: [{ id: 'settings', label: '设置与数据', desc: '主题、备份与清空', icon: '⚙' }]
  }
];

export default function Sidebar() {
  const {
    activeTab,
    setActiveTab,
    memoryMode,
    appMode,
    setAppMode,
    iaMode,
    sidebarCollapsed,
    toggleSidebar,
    setSidebarCollapsed
  } = useApp();
  const terms = termsFor(appMode);
  // 窄屏侧栏是覆盖层：点击导航项后自动收起，避免遮挡正文。
  const navigate = (id: string) => {
    setActiveTab(id);
    if (window.innerWidth <= 720) setSidebarCollapsed(true);
  };
  const isLibrarySpace = LIBRARY_TABS.includes(activeTab);
  // 素材空间只加载一次入口：再次点击时停留在当前子页。
  const enterMaterials = () => navigate(LIBRARY_TABS.includes(activeTab) ? activeTab : 'swatches');
  const isNavItemActive = (id: string) =>
    isLibrarySpace ? LIBRARY_TABS.includes(id) : activeTab === id;
  const navGroups = isLibrarySpace
    ? LIBRARY_NAV
    : appMode === 'design'
      ? DESIGN_NAV
      : iaMode === 'minimal'
        ? PAINTING_MINIMAL_NAV
        : PAINTING_CLASSIC_NAV;
  const footerItems: NavItem[] =
    isLibrarySpace
      ? []
      : appMode === 'design'
        ? [{ id: 'settings', label: '设置与数据', desc: '主题、备份与清空', icon: '⚙' }]
        : [];

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true" />
        <div>
          <div className="brand-name">配色工作台</div>
          <div className="brand-sub">{terms.appSub}</div>
        </div>
      </div>

      <button
        type="button"
        className="sidebar-collapse"
        onClick={toggleSidebar}
        aria-label={sidebarCollapsed ? '展开侧栏' : '收起侧栏'}
        aria-expanded={!sidebarCollapsed}
        title={sidebarCollapsed ? '展开侧栏' : '收起侧栏'}
      >
        <span aria-hidden="true">{sidebarCollapsed ? '»' : '«'}</span>
        <span className="collapse-text">收起</span>
      </button>

      <div className="sidebar-mode">
        <div className="mode-switch" role="group" aria-label="工作模式与素材库">
          <button
            className={!isLibrarySpace && appMode === 'design' ? 'active' : ''}
            onClick={() => setAppMode('design')}
            title="设计模式"
          >
            <span aria-hidden="true">◇</span>
            <span className="mode-switch-text">设计模式</span>
          </button>
          <button
            className={!isLibrarySpace && appMode === 'painting' ? 'active' : ''}
            onClick={() => setAppMode('painting')}
            title="绘画模式"
          >
            <span aria-hidden="true">✎</span>
            <span className="mode-switch-text">绘画模式</span>
          </button>
          <button
            className={`mode-switch-wide${isLibrarySpace ? ' active' : ''}`}
            onClick={enterMaterials}
            title="色彩素材"
          >
            <span aria-hidden="true">◈</span>
            <span className="mode-switch-text">色彩素材</span>
          </button>
        </div>
        <p className="mode-caption">
          {isLibrarySpace
            ? '颜色库、配色库与色彩转换，都在这里'
            : appMode === 'design'
              ? '为界面、海报做可审查的语义色板'
              : iaMode === 'minimal'
                ? '一屏完成看色、换一套与导出'
                : '为绘画生成配色、取色与整理颜色清单'}
        </p>
      </div>

      {navGroups.map((group) => (
        <div key={group.label}>
          <div className="nav-label">{group.label}</div>
          {group.items.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${isNavItemActive(item.id) ? 'active' : ''}`}
              onClick={() => (LIBRARY_TABS.includes(item.id) ? enterMaterials() : navigate(item.id))}
              title={`${item.label} · ${item.desc}`}
              aria-current={isNavItemActive(item.id) ? 'page' : undefined}
            >
              <span className="nav-ico" aria-hidden="true">{item.icon}</span>
              <span className="nav-text">
                <span className="nav-title">{item.label}</span>
                <span className="nav-desc">{item.desc}</span>
              </span>
            </button>
          ))}
        </div>
      ))}

      {footerItems.length ? (
        <>
          <div className="nav-label">更多</div>
          {footerItems.map((item) => (
            <button
              key={item.id}
              className={`nav-item nav-item-minor ${isNavItemActive(item.id) ? 'active' : ''}`}
              onClick={() => (LIBRARY_TABS.includes(item.id) ? enterMaterials() : navigate(item.id))}
              title={`${item.label} · ${item.desc}`}
              aria-current={isNavItemActive(item.id) ? 'page' : undefined}
            >
              <span className="nav-ico" aria-hidden="true">{item.icon}</span>
              <span className="nav-text">
                <span className="nav-title">{item.label}</span>
                <span className="nav-desc">{item.desc}</span>
              </span>
            </button>
          ))}
        </>
      ) : null}

      <div className="sidebar-footer">
        <div className="storage-hint">
          {memoryMode ? '⚠ 内存模式：数据不会持久保存' : '本地优先 · IndexedDB v2 持久化'}
          <br />
          {appMode === 'painting' ? (iaMode === 'minimal' ? '绘画模式 · 极简布局' : '绘画模式 · 经典布局') : '设计模式 · 语义色板'}
          <br />
          v1.1 · 零上传 · 可离线
        </div>
      </div>
    </aside>
  );
}