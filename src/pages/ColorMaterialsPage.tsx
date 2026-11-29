import { useApp } from '../store';
import SwatchLibraryPage from './SwatchLibraryPage';
import PaletteLibraryPage from './PaletteLibraryPage';
import ColorTransferPage from './ColorTransferPage';
import './color-materials.css';

const MATERIALS_TABS = [
  { id: 'swatches', label: '颜色库' },
  { id: 'palettes', label: '配色库' },
  { id: 'transfer', label: '色彩转换' }
] as const;

export default function ColorMaterialsPage() {
  const { activeTab, setActiveTab } = useApp();

  return (
    <div className="color-materials">
      <div className="materials-tabs segmented" role="tablist" aria-label="色彩素材">
        {MATERIALS_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              className={active ? 'active' : ''}
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {activeTab === 'palettes' ? (
        <PaletteLibraryPage />
      ) : activeTab === 'transfer' ? (
        <ColorTransferPage />
      ) : (
        <SwatchLibraryPage />
      )}
    </div>
  );
}