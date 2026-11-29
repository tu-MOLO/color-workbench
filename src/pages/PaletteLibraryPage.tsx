import { useMemo, useState } from 'react';
import { useApp } from '../store';
import { CopyButton } from '../components/ui';
import {
  PALETTE_LIBRARIES,
  PALETTE_LIBRARY_GROUPS,
  type LibraryPalette,
  type PaletteLibraryGroup
} from '../lib/paletteLibraries';
import './palette-library.css';

type GroupFilter = PaletteLibraryGroup | 'all';

const ALL_GROUP_ID: GroupFilter = 'all';

const GROUP_CHIPS: Array<{ id: GroupFilter; name: string }> = [
  { id: ALL_GROUP_ID, name: '全部' },
  ...PALETTE_LIBRARY_GROUPS
];

const hexOf = (palette: LibraryPalette): string =>
  palette.colors.map((color) => color.hex).join('\n');

function matchesQuery(palette: LibraryPalette, query: string): boolean {
  if (!query) return true;
  return (
    palette.name.toLowerCase().includes(query) ||
    (palette.description ?? '').toLowerCase().includes(query) ||
    palette.colors.some(
      (color) => color.name.toLowerCase().includes(query) || color.hex.toLowerCase().includes(query)
    )
  );
}

export default function PaletteLibraryPage() {
  const { applyLibraryPalette, addLibraryColors, toast } = useApp();
  const [group, setGroup] = useState<GroupFilter>(ALL_GROUP_ID);
  const [query, setQuery] = useState('');

  const visiblePalettes = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return PALETTE_LIBRARIES.filter(
      (palette) => (group === ALL_GROUP_ID || palette.group === group) && matchesQuery(palette, keyword)
    );
  }, [group, query]);

  const applyPalette = (palette: LibraryPalette) => {
    const scheme = applyLibraryPalette({
      name: palette.name,
      colors: palette.colors.map((color) => ({ hex: color.hex, name: color.name }))
    });
    if (!scheme) {
      toast('这套配色没有可用颜色', 'error');
      return;
    }
    toast(`已将「${palette.name}」设为当前配色`, 'success');
  };

  const addAllColors = (palette: LibraryPalette) => {
    const { added, skipped } = addLibraryColors(
      palette.colors.map((color) => ({ hex: color.hex, name: color.name }))
    );
    if (added === 0) {
      toast(skipped > 0 ? '这些颜色已在颜色清单中' : '没有可加入的颜色', 'info');
      return;
    }
    toast(
      skipped > 0 ? `已加入颜色清单 ${added} 色，跳过 ${skipped} 色重复` : `已整套加入颜色清单 ${added} 色`,
      'success'
    );
  };

  return (
    <div className="palette-library-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">配色库</h1>
          <p className="page-desc">内置中国色、马卡龙、马克笔、艺术、莫兰迪、复古、霓虹、自然、波普与奶油配色方案，整套取用或加入颜色清单。</p>
        </div>
        <span className="palette-library-count">{visiblePalettes.length} 套</span>
      </div>

      <div className="palette-library-toolbar">
        <div className="palette-library-groups" role="group" aria-label="配色分组">
          {GROUP_CHIPS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`palette-library-chip ${group === item.id ? 'is-active' : ''}`}
              aria-pressed={group === item.id}
              onClick={() => setGroup(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
        <input
          className="input palette-library-search"
          type="search"
          value={query}
          placeholder="搜索方案名、色名或 HEX"
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {visiblePalettes.length ? (
        <div className="palette-library-grid">
          {visiblePalettes.map((palette) => (
            <article key={palette.id} className="palette-library-card">
              <div className="palette-library-bar" aria-hidden="true">
                {palette.colors.map((color, index) => (
                  <span
                    key={`${palette.id}-bar-${index}`}
                    style={{ background: color.hex }}
                    title={`${color.name} ${color.hex}`}
                  />
                ))}
              </div>

              <div className="palette-library-head">
                <div>
                  <h2 className="palette-library-name">{palette.name}</h2>
                  {palette.description ? (
                    <p className="palette-library-desc">{palette.description}</p>
                  ) : null}
                </div>
                <span className="palette-library-size">{palette.colors.length} 色</span>
              </div>

              <ul className="palette-library-colors">
                {palette.colors.map((color, index) => (
                  <li key={`${palette.id}-color-${index}`}>
                    <span className="palette-library-dot" style={{ background: color.hex }} />
                    <span className="palette-library-color-name">{color.name}</span>
                    <code className="palette-library-hex">{color.hex}</code>
                  </li>
                ))}
              </ul>

              <div className="palette-library-actions">
                <button className="btn btn-sm btn-primary" type="button" onClick={() => applyPalette(palette)}>
                  用作当前配色
                </button>
                <button className="btn btn-sm" type="button" onClick={() => addAllColors(palette)}>
                  整套加入颜色清单
                </button>
                <CopyButton text={hexOf(palette)} label="复制 HEX" />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="palette-library-empty">
          <strong>没有匹配的配色方案</strong>
          <span>换个分组或搜索词试试。</span>
        </div>
      )}
    </div>
  );
}