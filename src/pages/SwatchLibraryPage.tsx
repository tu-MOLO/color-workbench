import { useMemo, useState } from 'react';
import { useApp } from '../store';
import {
  SWATCH_LIBRARIES,
  type NamedColor,
  type SwatchLibrary,
  type SwatchLibraryId
} from '../lib/colorLibraries';
import { EmptyState } from '../components/ui';
import './swatch-library.css';

const FAMILY_ORDER = ['红', '橙黄', '绿', '青蓝', '紫', '褐', '黑白'];

interface SwatchGroup {
  family: string;
  colors: NamedColor[];
}

const matchesQuery = (color: NamedColor, keyword: string) =>
  !keyword || color.name.toLowerCase().includes(keyword) || color.hex.toLowerCase().includes(keyword);

const groupByFamily = (library: SwatchLibrary, keyword: string): SwatchGroup[] => {
  const groups = new Map<string, NamedColor[]>();
  for (const color of library.colors) {
    if (!matchesQuery(color, keyword)) continue;
    const family = color.family ?? '全部';
    const bucket = groups.get(family);
    if (bucket) bucket.push(color);
    else groups.set(family, [color]);
  }
  return [...groups.entries()]
    .map(([family, colors]) => ({ family, colors }))
    .sort((a, b) => {
      const indexA = FAMILY_ORDER.indexOf(a.family);
      const indexB = FAMILY_ORDER.indexOf(b.family);
      return (indexA === -1 ? FAMILY_ORDER.length : indexA) - (indexB === -1 ? FAMILY_ORDER.length : indexB);
    });
};

export default function SwatchLibraryPage() {
  const { addLibraryColors, setPrimaryColor, toast } = useApp();
  const [libraryId, setLibraryId] = useState<SwatchLibraryId>(SWATCH_LIBRARIES[0].id);
  const [query, setQuery] = useState('');
  const [selectedHexes, setSelectedHexes] = useState<string[]>([]);

  const library = SWATCH_LIBRARIES.find((item) => item.id === libraryId) ?? SWATCH_LIBRARIES[0];
  const keyword = query.trim().toLowerCase();
  const groups = useMemo(() => groupByFamily(library, keyword), [library, keyword]);
  const selectedColors = useMemo(
    () => library.colors.filter((color) => selectedHexes.includes(color.hex)),
    [library, selectedHexes]
  );
  const visibleCount = groups.reduce((total, group) => total + group.colors.length, 0);
  const grouped = useMemo(
    () => library.colors.some((color) => color.family) && groups.length > 1,
    [library, groups]
  );

  const switchLibrary = (id: SwatchLibraryId) => {
    if (id === libraryId) return;
    setLibraryId(id);
    setSelectedHexes([]);
  };

  const toggleColor = (color: NamedColor) => {
    setSelectedHexes((hexes) =>
      hexes.includes(color.hex) ? hexes.filter((hex) => hex !== color.hex) : [...hexes, color.hex]
    );
  };

  const copyHexes = async () => {
    if (!selectedColors.length) return;
    if (!navigator.clipboard?.writeText) {
      toast('当前环境不支持自动复制，请手动选择 HEX', 'error');
      return;
    }
    try {
      await navigator.clipboard.writeText(selectedColors.map((color) => color.hex).join('\n'));
      toast(`已复制 ${selectedColors.length} 色 HEX`, 'success');
    } catch {
      toast('复制失败，请手动选择 HEX', 'error');
    }
  };

  const addToColorList = () => {
    if (!selectedColors.length) return;
    const { added, skipped } = addLibraryColors(
      selectedColors.map((color) => ({ hex: color.hex, name: color.name, tags: [library.name] }))
    );
    if (!added) {
      toast(`所选 ${skipped} 色都已在颜色清单中`, 'info');
      return;
    }
    setSelectedHexes([]);
    toast(`已加入 ${added} 色${skipped ? `，跳过 ${skipped} 色` : ''}`, 'success');
  };

  const setSelectedAsPrimary = () => {
    if (selectedColors.length !== 1) return;
    const [color] = selectedColors;
    setPrimaryColor(color.hex);
    toast(`已将「${color.name}」设为主色`, 'success');
  };


  return (
    <div className="swatch-library">
      <div className="page-head">
        <div>
          <h1 className="page-title">颜色库</h1>
          <p className="page-desc">
            挑选内置颜色（中国色、马卡龙、马克笔、艺术、莫兰迪、复古、霓虹、自然、波普、奶油），点击色块可多选，再一次性复制 HEX、加入颜色清单或设为主色。
          </p>
        </div>
        <div className="head-actions">
          <input
            className="input swatch-library-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索颜色名或 HEX"
            aria-label="搜索颜色"
          />
        </div>
      </div>

      <div className="swatch-library-bar">
        <div className="segmented swatch-library-tabs">
          {SWATCH_LIBRARIES.map((item) => (
            <button
              key={item.id}
              className={item.id === libraryId ? 'active' : ''}
              onClick={() => switchLibrary(item.id)}
            >
              {item.name}
              <span className="swatch-library-tab-count">{item.colors.length}</span>
            </button>
          ))}
        </div>
        <span className="tiny faint">{visibleCount} / {library.colors.length} 色</span>
      </div>
      <p className="swatch-library-desc">{library.description}</p>

      {groups.length ? (
        groups.map((group) => (
          <section className="swatch-group" key={group.family}>
            {grouped ? (
              <div className="swatch-group-head">
                <h2 className="swatch-group-title">{group.family}</h2>
                <span className="tiny faint">{group.colors.length} 色</span>
              </div>
            ) : null}
            <div className="swatch-tile-grid">
              {group.colors.map((color) => {
                const selected = selectedHexes.includes(color.hex);
                return (
                  <button
                    key={`${color.name}-${color.hex}`}
                    className={`swatch-tile ${selected ? 'selected' : ''}`}
                    onClick={() => toggleColor(color)}
                    aria-pressed={selected}
                    title={`${color.name} ${color.hex}`}
                  >
                    <span className="swatch-tile-color" style={{ background: color.hex }}>
                      {selected ? <span className="swatch-tile-check">✓</span> : null}
                    </span>
                    <span className="swatch-tile-name">{color.name}</span>
                    <span className="swatch-tile-hex">{color.hex}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ))
      ) : (
        <div className="card">
          <EmptyState>没有匹配的颜色，换个关键词或切换颜色库。</EmptyState>
        </div>
      )}

      <div className="swatch-action-bar">
        <span className="swatch-action-count">已选 <b>{selectedColors.length}</b> 色</span>
        <div className="swatch-action-buttons">
          <button className="btn btn-sm" onClick={() => { void copyHexes(); }} disabled={!selectedColors.length}>
            复制 HEX
          </button>
          <button className="btn btn-sm btn-primary" onClick={addToColorList} disabled={!selectedColors.length}>
            加入颜色清单
          </button>
          <button
            className="btn btn-sm"
            onClick={setSelectedAsPrimary}
            disabled={selectedColors.length !== 1}
            title={selectedColors.length === 1 ? '用该色重建设计主色' : '仅选中 1 色时可用'}
          >
            设为主色
          </button>
          <button
            className="btn btn-sm btn-ghost"
            onClick={() => setSelectedHexes([])}
            disabled={!selectedColors.length}
          >
            清空
          </button>
        </div>
      </div>
    </div>
  );
}