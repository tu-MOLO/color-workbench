import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store';
import type { CalendarEntry, FavoriteItem, Palette, PaletteRole, PaletteRole as Role } from '../lib/types';
import { PALETTE_ROLES, ROLE_LABELS, HARMONY_LABELS } from '../lib/types';
import {
  clearAllData,
  getImage,
  listCalendar,
  removeCalendarEntry,
  removeFavorite as removeFavoriteRecord,
  removeImage,
  saveCalendarEntry,
  saveFavorite,
  storageEstimate
} from '../lib/storage';
import { paletteToJson } from '../lib/export';
import { downloadText } from '../lib/export';
import { contrastHex } from '../lib/contrast';
import { buildRoles } from '../lib/harmony';
import { hexToRgb, rgbToOklch } from '../lib/color';
import { Dot, EmptyState, Modal, CopyButton } from './ui';

function rolesFromColors(colors: string[]): Record<PaletteRole, string> {
  const list = colors.length >= 5 ? colors.slice(0, 5) : [...colors, ...colors, ...colors, ...colors, ...colors].slice(0, 5);
  return {
    background: list[0],
    surface: list[1],
    text: list[2] ?? list[0],
    primary: list[3] ?? list[0],
    accent: list[4] ?? list[0]
  };
}

function toPalette(item: FavoriteItem, template: Palette): Palette {
  const roles = item.roles ?? rolesFromColors(item.colors);
  return {
    ...template,
    id: `favorite-${item.id}`,
    name: item.name,
    roles,
    harmony: 'custom',
    sourceColor: roles.primary,
    updatedAt: Date.now()
  };
}

export function FavoritesPage() {
  const { favorites, palette, applyPalette, deleteFavorite, reloadFavorites, addFavorite, toast } = useApp();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'recent' | 'name' | 'pinned'>('recent');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [newName, setNewName] = useState('');

  const list = useMemo(() => {
    const filtered = favorites.filter((item) => {
      if (item.kind === 'board') return false;
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || item.colors.some((color) => color.toLowerCase().includes(q));
    });
    return filtered.sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name, 'zh-CN');
      if (sort === 'pinned') return Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt;
      return b.updatedAt - a.updatedAt;
    });
  }, [favorites, query, sort]);

  const displayNames = useMemo(() => {
    const seen = new Map<string, number>();
    const names = new Map<string, string>();
    for (const item of [...favorites]
      .filter((entry) => entry.kind !== 'board')
      .sort((a, b) => a.createdAt - b.createdAt)) {
      const count = (seen.get(item.name) ?? 0) + 1;
      seen.set(item.name, count);
      names.set(item.id, count > 1 ? `${item.name} (${count})` : item.name);
    }
    return names;
  }, [favorites]);

  const rename = async (item: FavoriteItem) => {
    const name = nameDraft.trim() || '未命名配色';
    if (favorites.some((other) => other.id !== item.id && other.name === name)) {
      toast('已存在同名收藏，将以 (2) 后缀区分', 'info');
    }
    await saveFavorite({ ...item, name, updatedAt: Date.now() });
    await reloadFavorites();
    setRenamingId(null);
    toast('收藏名称已更新', 'success');
  };

  const togglePin = async (item: FavoriteItem) => {
    await saveFavorite({ ...item, pinned: !item.pinned, updatedAt: Date.now() });
    await reloadFavorites();
  };

  const batchDelete = async () => {
    if (!selectedIds.length) return;
    if (!window.confirm(`确认删除 ${selectedIds.length} 项收藏？该操作不可撤销。`)) return;
    await Promise.all(selectedIds.map((id) => removeFavoriteRecord(id)));
    await reloadFavorites();
    setSelectedIds([]);
    toast(`已删除 ${selectedIds.length} 项收藏`, 'success');
  };

  const batchExport = () => {
    if (!selectedIds.length) return;
    const items = favorites
      .filter((item) => selectedIds.includes(item.id))
      .map((item) => ({ ...item, palette: toPalette(item, palette) }));
    const payload = {
      app: 'color-workbench',
      kind: 'favorites',
      exportedAt: new Date().toISOString(),
      items
    };
    downloadText(
      JSON.stringify(payload, null, 2),
      `favorites-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json'
    );
    toast(`已导出 ${items.length} 项收藏`, 'success');
  };

  const batchPin = async () => {
    if (!selectedIds.length) return;
    const now = Date.now();
    await Promise.all(
      favorites
        .filter((item) => selectedIds.includes(item.id))
        .map((item) => saveFavorite({ ...item, pinned: true, updatedAt: now }))
    );
    await reloadFavorites();
    toast(`已置顶 ${selectedIds.length} 项收藏`, 'success');
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">配色收藏夹</h1>
          <p className="page-desc">收藏、命名、重命名与批量管理。重复配色会按色值指纹自动拦截。</p>
        </div>
        <div className="head-actions">
          <input
            className="input"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="收藏当前方案，输入名称"
            style={{ width: 210 }}
            maxLength={40}
          />
          <button className="btn btn-primary" onClick={async () => { await addFavorite(newName || undefined); setNewName(''); }}>
            收藏当前方案
          </button>
        </div>
      </div>

      <div className="card">
        <div className="flex between wrap">
          <div className="flex wrap">
            <input
              className="input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索名称或 HEX"
              style={{ width: 240 }}
            />
            <select className="select" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} style={{ width: 150 }}>
              <option value="recent">最近更新</option>
              <option value="name">名称排序</option>
              <option value="pinned">置顶优先</option>
            </select>
          </div>
          <div className="flex wrap">
            <span className="tiny faint">{list.length} 项</span>
            <button className="btn btn-sm" onClick={batchExport} disabled={!selectedIds.length}>批量导出</button>
            <button className="btn btn-sm" onClick={() => { void batchPin(); }} disabled={!selectedIds.length}>批量置顶</button>
            <button className="btn btn-sm btn-danger" onClick={() => { void batchDelete(); }} disabled={!selectedIds.length}>
              批量删除 {selectedIds.length ? `(${selectedIds.length})` : ''}
            </button>
          </div>
        </div>

        <div className="fav-grid mt-16">
          {list.map((item) => (
            <div className="fav-card" key={item.id}>
              <div className="fav-colors">
                {(item.roles ? PALETTE_ROLES.map((role) => item.roles![role]) : item.colors).map((color, index) => (
                  <i key={`${color}-${index}`} style={{ background: color }} />
                ))}
              </div>
              <div className="fav-body">
                <div className="fav-title">
                  {renamingId === item.id ? (
                    <input
                      className="input"
                      autoFocus
                      value={nameDraft}
                      onChange={(event) => setNameDraft(event.target.value)}
                      onBlur={() => { void rename(item); }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') void rename(item);
                        if (event.key === 'Escape') setRenamingId(null);
                      }}
                      style={{ minHeight: 28, fontSize: 12 }}
                    />
                  ) : (
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(item.id)}
                        onChange={(event) => {
                          setSelectedIds((ids) => event.target.checked ? [...ids, item.id] : ids.filter((id) => id !== item.id));
                        }}
                        aria-label={`选择 ${item.name}`}
                      />
                      {displayNames.get(item.id) ?? item.name}
                      {item.pinned ? <span className="badge">置顶</span> : null}
                    </span>
                  )}
                  <button className="icon-btn" title="置顶 / 取消置顶" onClick={() => { void togglePin(item); }}>★</button>
                </div>
                <div className="fav-meta">{item.colors.slice(0, 5).join(' · ')}</div>
                <div className="fav-actions">
                  <button className="btn btn-sm" onClick={() => { applyPalette(toPalette(item, palette), 'favorite'); toast(`已载入「${item.name}」`, 'success'); }}>
                    载入方案
                  </button>
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() => { setRenamingId(item.id); setNameDraft(item.name); }}
                  >
                    重命名
                  </button>
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() => downloadText(paletteToJson(toPalette(item, palette)), `${item.name}.json`, 'application/json')}
                  >
                    导出
                  </button>
                  <button className="btn btn-sm btn-ghost" onClick={() => { void deleteFavorite(item.id); }}>删除</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {!list.length ? (
        <div className="card">
          <EmptyState>还没有收藏。点击右上角「收藏当前方案」，或在配色方案卡片中收藏。</EmptyState>
        </div>
      ) : null}
    </div>
  );
}

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const MOOD_LABELS: Record<number, string> = { 1: '低落', 2: '平静', 3: '一般', 4: '不错', 5: '愉悦' };
const MOOD_COLORS: Record<number, string> = { 1: '#8B6BFF', 2: '#5B9BD5', 3: '#9AA4B0', 4: '#F2B84B', 5: '#6EE7A8' };

export function CalendarPage() {
  const { selectedColor, palette, applyPalette, toast } = useApp();
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [selectedDate, setSelectedDate] = useState(dateKey(today));
  const [title, setTitle] = useState('');
  const [mood, setMood] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [note, setNote] = useState('');
  const [colors, setColors] = useState<string[]>([]);
  const [imageId, setImageId] = useState<string | undefined>();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filterMood, setFilterMood] = useState<'all' | 1 | 2 | 3 | 4 | 5>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const thumbUrl = useRef<string | null>(null);


  const loadEntries = async () => {
    setEntries(await listCalendar());
  };

  useEffect(() => {
    void loadEntries();
  }, []);

  const loadEntryImage = async (id: string | undefined) => {
    if (thumbUrl.current) URL.revokeObjectURL(thumbUrl.current);
    thumbUrl.current = null;
    if (!id) { setImageUrl(null); return; }
    const image = await getImage(id);
    if (image) {
      const url = URL.createObjectURL(image.thumb);
      thumbUrl.current = url;
      setImageUrl(url);
    } else {
      setImageUrl(null);
    }
  };

  useEffect(() => {
    const entry = entries.find((item) => item.date === selectedDate);
    if (entry) {
      setTitle(entry.title ?? '');
      setMood(entry.mood);
      setNote(entry.moodNote ?? '');
      setColors(entry.colors);
      setImageId(entry.imageId);
      void loadEntryImage(entry.imageId);
    } else {
      setTitle('');
      setMood(3);
      setNote('');
      setColors([]);
      setImageId(undefined);
      void loadEntryImage(undefined);
    }
  }, [selectedDate, entries]);

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: Array<{ day: number | null; key: string }> = [];
  for (let i = 0; i < firstDay; i++) cells.push({ day: null, key: `empty-${i}` });
  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({ day, key });
  }

  const filteredEntries = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (filterMood !== 'all' && entry.mood !== filterMood) return false;
      if (fromDate && entry.date < fromDate) return false;
      if (toDate && entry.date > toDate) return false;
      if (!keyword) return true;
      return (
        entry.date.includes(keyword) ||
        (entry.title ?? '').toLowerCase().includes(keyword) ||
        (entry.moodNote ?? '').toLowerCase().includes(keyword) ||
        entry.colors.some((color) => color.toLowerCase().includes(keyword))
      );
    });
  }, [entries, query, filterMood, fromDate, toDate]);

  const jumpToEntry = (date: string) => {
    const [targetYear, targetMonth] = date.split('-').map(Number);
    setYear(targetYear);
    setMonth(targetMonth - 1);
    setSelectedDate(date);
  };

  const saveEntry = async () => {
    const existing = entries.find((item) => item.date === selectedDate);
    const entry: CalendarEntry = {
      id: existing?.id ?? `cal-${Date.now()}`,
      date: selectedDate,
      mood,
      moodNote: note.slice(0, 200),
      title: title.slice(0, 40),
      colors,
      imageId,
      createdAt: existing?.createdAt ?? Date.now(),
      updatedAt: Date.now()
    };
    await saveCalendarEntry(entry);
    await loadEntries();
    toast('日历记录已保存', 'success');
  };

  const deleteEntry = async () => {
    const existing = entries.find((item) => item.date === selectedDate);
    if (!existing) return;
    if (!window.confirm(`删除 ${selectedDate} 的记录？`)) return;
    await removeCalendarEntry(existing.id);
    if (existing.imageId) await removeImage(existing.imageId);
    await loadEntries();
    toast('记录已删除', 'success');
  };


  const addColor = (hex: string) => {
    setColors((list) => (list.includes(hex) || list.length >= 12 ? list : [...list, hex]));
  };

  const loadEntryPalette = () => {
    if (!colors.length) return;
    const unique = Array.from(new Set(colors));
    const byChroma = [...unique].sort(
      (a, b) => rgbToOklch(hexToRgb(b)!).c - rgbToOklch(hexToRgb(a)!).c
    );
    const primary = unique[3] ?? byChroma[0] ?? unique[0];
    const accent = unique[4] ?? byChroma.find((color) => color !== primary) ?? primary;
    const generated = buildRoles(primary, 'analogous', {
      lockedRoles: ['primary', 'accent'],
      previous: {
        background: '#FFFFFF',
        surface: '#F5F5F5',
        text: '#111111',
        primary,
        accent
      }
    });
    applyPalette(
      {
        ...palette,
        id: `calendar-${selectedDate}`,
        name: `日历 · ${selectedDate}`,
        roles: generated.roles,
        harmony: 'custom',
        sourceColor: primary,
        updatedAt: Date.now(),
        meta: { ...palette.meta, manuallyEdited: true }
      },
      'calendar'
    );
    toast('已载入日历色卡为当前方案', 'success');
  };

  const deleteImage = async () => {
    if (!imageId) return;
    await removeImage(imageId);
    setImageId(undefined);
    await loadEntryImage(undefined);
    toast('照片已移除', 'success');
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">色彩日历</h1>
          <p className="page-desc">把每天的照片、色卡与心情绑定到日期。数据保存在浏览器 IndexedDB，可随备份导出。</p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={() => { if (month === 0) { setYear(year - 1); setMonth(11); } else setMonth(month - 1); }}>上月</button>
          <span className="mono" style={{ minWidth: 110, textAlign: 'center' }}>{year} / {String(month + 1).padStart(2, '0')}</span>
          <button className="btn" onClick={() => { if (month === 11) { setYear(year + 1); setMonth(0); } else setMonth(month + 1); }}>下月</button>
        </div>
      </div>

      <div className="calendar-layout">
        <div className="card">
          <div className="calendar-grid">
            {['日', '一', '二', '三', '四', '五', '六'].map((name) => <div className="calendar-dow" key={name}>{name}</div>)}
            {cells.map((cell) => {
              if (!cell.day) return <div key={cell.key} className="calendar-day empty" />;
              const entry = entries.find((item) => item.date === cell.key);
              const trendColor = entry
                ? entry.colors[3] ??
                  [...entry.colors].sort(
                    (a, b) => rgbToOklch(hexToRgb(b)!).c - rgbToOklch(hexToRgb(a)!).c
                  )[0]
                : null;
              return (
                <button
                  key={cell.key}
                  className={`calendar-day ${selectedDate === cell.key ? 'selected' : ''} ${cell.key === dateKey(today) ? 'today' : ''}`}
                  style={
                    trendColor
                      ? {
                          background: `linear-gradient(180deg, ${trendColor}33, ${trendColor}0F)`,
                          borderTop: `3px solid ${trendColor}`
                        }
                      : undefined
                  }
                  onClick={() => setSelectedDate(cell.key)}
                >
                  <span className="day-num">{cell.day}</span>
                  {entry ? (
                    <>
                      <span className="calendar-dots">
                        {entry.colors.slice(0, 5).map((color, index) => <i key={`${color}-${index}`} style={{ background: color }} />)}
                      </span>
                      <span className="mood" style={{ color: MOOD_COLORS[entry.mood] }}>{MOOD_LABELS[entry.mood]}</span>
                    </>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="calendar-stack">
          <div className="card">
            <div className="card-head">
              <div>
                <h3 className="card-title">{selectedDate}</h3>
                <p className="card-sub">{entries.some((item) => item.date === selectedDate) ? '编辑当天记录' : '新建当天记录'}</p>
              </div>

            </div>

            <div className="field">
              <label className="field-label" htmlFor="cal-title">标题</label>
              <input id="cal-title" className="input" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="今天的一句话" maxLength={40} />
            </div>

            <div className="field mt-12">
              <label className="field-label">心情</label>
              <div className="segmented" style={{ flexWrap: 'wrap' }}>
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    className={mood === value ? 'active' : ''}
                    onClick={() => setMood(value as 1 | 2 | 3 | 4 | 5)}
                    style={mood === value ? { color: MOOD_COLORS[value] } : undefined}
                  >
                    {MOOD_LABELS[value]}
                  </button>
                ))}
              </div>
            </div>

            <div className="field mt-12">
              <label className="field-label" htmlFor="cal-note">心情记录</label>
              <textarea id="cal-note" className="textarea" value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} placeholder="不超过 200 字" />
            </div>

            <div className="field mt-12">
              <label className="field-label">当天色卡 · {colors.length}/12</label>
              <div className="flex wrap">
                <button className="btn btn-sm" onClick={() => PALETTE_ROLES.forEach((role) => addColor(palette.roles[role]))}>加入当前方案</button>
                <button className="btn btn-sm btn-ghost" onClick={() => addColor(selectedColor)}>加入当前色</button>
                <button className="btn btn-sm btn-primary" onClick={loadEntryPalette} disabled={!colors.length}>载入为当前方案</button>
              </div>
              {colors.length ? (
                <div className="swatch-row mt-8">
                  {colors.map((color) => (
                    <span key={color} className="chip">
                      <span className="dot" style={{ background: color }} />
                      {color}
                      <button
                        className="icon-btn"
                        style={{ width: 16, height: 16, fontSize: 11 }}
                        onClick={() => setColors((list) => list.filter((item) => item !== color))}
                        aria-label={`移除 ${color}`}
                      >×</button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            {imageUrl ? (
              <div className="mt-12" style={{ position: 'relative' }}>
                <img src={imageUrl} alt="当天照片" style={{ width: '100%', maxHeight: 340, objectFit: 'contain', borderRadius: 10, border: '1px solid var(--line)', display: 'block', background: 'var(--bg-soft)' }} />
                <button className="btn btn-sm btn-danger" style={{ position: 'absolute', right: 8, top: 8 }} onClick={() => { void deleteImage(); }}>移除照片</button>
              </div>
            ) : (
              <p className="tiny faint mt-12">
                照片从工作台「照片取色」导入，日历不再单独提供上传入口。
              </p>
            )}

            <div className="flex between mt-16">
              <button className="btn btn-sm btn-danger" onClick={deleteEntry} disabled={!entries.some((item) => item.date === selectedDate)}>删除记录</button>
              <button className="btn btn-primary" onClick={saveEntry}>保存到日历</button>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h3 className="card-title">记录检索</h3>
              <span className="tiny faint">{filteredEntries.length} / {entries.length} 条</span>
            </div>
            <div className="flex wrap">
              <input
                className="input"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索标题 / 备注 / HEX / 日期"
                style={{ width: 190 }}
              />
              <select
                className="select"
                value={String(filterMood)}
                onChange={(event) => {
                  const value = event.target.value;
                  setFilterMood(value === 'all' ? 'all' : (Number(value) as 1 | 2 | 3 | 4 | 5));
                }}
                style={{ width: 118 }}
              >
                <option value="all">全部心情</option>
                {[1, 2, 3, 4, 5].map((value) => (
                  <option key={value} value={value}>{MOOD_LABELS[value]}</option>
                ))}
              </select>
              <input
                type="date"
                className="input"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
                aria-label="起始日期"
                style={{ width: 138 }}
              />
              <span className="tiny faint">至</span>
              <input
                type="date"
                className="input"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
                aria-label="结束日期"
                style={{ width: 138 }}
              />
              <button
                className="btn btn-sm btn-ghost"
                onClick={() => { setQuery(''); setFilterMood('all'); setFromDate(''); setToDate(''); }}
              >
                重置
              </button>
            </div>
            {filteredEntries.length ? (
              <table className="plain mt-8">
                <thead><tr><th>日期</th><th>心情</th><th>标题 / 色卡</th><th /></tr></thead>
                <tbody>
                  {filteredEntries.slice(0, 20).map((entry) => (
                    <tr key={entry.id}>
                      <td className="mono">{entry.date}</td>
                      <td style={{ color: MOOD_COLORS[entry.mood] }}>{MOOD_LABELS[entry.mood]}</td>
                      <td>
                        <div className="tiny">{entry.title || entry.moodNote || '—'}</div>
                        <span className="calendar-dots">
                          {entry.colors.slice(0, 5).map((color, index) => <i key={`${color}-${index}`} style={{ background: color }} />)}
                        </span>
                      </td>
                      <td><button className="btn btn-sm btn-ghost" onClick={() => jumpToEntry(entry.date)}>查看</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <EmptyState>
                {entries.length ? '没有匹配的记录，试试放宽筛选条件。' : '还没有记录，选择一天开始记录。'}
              </EmptyState>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const { theme, setTheme, memoryMode, reloadFavorites, toast } = useApp();
  const [usage, setUsage] = useState<{ usage: number; quota: number } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  useEffect(() => {
    void storageEstimate().then(setUsage);
  }, []);

  const clear = async () => {
    if (confirmText !== 'DELETE') return;
    await clearAllData();
    await reloadFavorites();
    setConfirmOpen(false);
    setConfirmText('');
    toast('本地数据已清空', 'success');
  };

  const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">设置与数据</h1>
          <p className="page-desc">存储用量、备份与隐私。所有数据仅保存在本机浏览器，不上传服务器。</p>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h3 className="card-title">外观</h3>
            <p className="card-sub">主题偏好保存到本机，不会上传</p>
          </div>
          <span className="badge">{theme === 'system' ? '跟随系统' : theme === 'light' ? '浅色' : '深色'}</span>
        </div>
        <div className="segmented">
          <button className={theme === 'dark' ? 'active' : ''} onClick={() => setTheme('dark')}>深色</button>
          <button className={theme === 'light' ? 'active' : ''} onClick={() => setTheme('light')}>浅色</button>
          <button className={theme === 'system' ? 'active' : ''} onClick={() => setTheme('system')}>跟随系统</button>
        </div>
        <p className="tiny faint mt-8">主题只改变工作台界面；方案色、审查结果与导出内容不受影响。</p>
      </section>

      <div className="grid-2 mt-16">
        <section className="card">
          <div className="card-head">
            <h3 className="card-title">本地存储</h3>
            <span className={`badge ${memoryMode ? 'warn' : 'ok'}`}>{memoryMode ? '内存降级模式' : 'IndexedDB 正常'}</span>
          </div>
          {memoryMode ? (
            <p className="small" style={{ color: 'var(--warn)' }}>
              当前浏览器无法使用 IndexedDB（可能处于无痕模式或被策略禁用），数据仅保存在内存中，关闭页面后会丢失。建议导出 JSON 备份。
            </p>
          ) : null}
          <div className="stat-row">
            <div className="stat">
              <div className="stat-label">已用空间</div>
              <div className="stat-value">{usage ? mb(usage.usage) : '—'}</div>
            </div>
            <div className="stat">
              <div className="stat-label">配额上限</div>
              <div className="stat-value">{usage ? mb(usage.quota) : '—'}</div>
            </div>
          </div>
          <p className="tiny faint mt-12">
            图片在写入前会压缩为最长边 1600px、WebP 0.82（失败回退 JPEG 0.85），目标单张 ≤ 800KB。建议图片总量不超过 100MB。
          </p>
        </section>

        <section className="card">
          <div className="card-head">
            <h3 className="card-title">隐私与算法说明</h3>
          </div>
          <ul className="small muted" style={{ paddingLeft: 18, lineHeight: 1.9, margin: 0 }}>
            <li>无网络请求、无埋点、无第三方脚本；图片只在内存与本地 Blob 中处理。</li>
            <li>对比度依据 WCAG 2.1；APCA 为参考值，不作为合规结论。</li>
            <li>色盲模拟采用 Machado et al. (2009) 矩阵，仅用于设计预览。</li>
            <li>CMYK 为设备无关近似值，印刷请以 ICC 打样为准。</li>
            <li>导出 PNG 不包含原始照片的 EXIF / GPS 元数据。</li>
          </ul>
        </section>
      </div>

      <section className="card mt-16">
        <div className="card-head">
          <div>
            <h3 className="card-title">数据处理</h3>
            <p className="card-sub">清空操作不可撤销，请先导出备份</p>
          </div>
          <button className="btn btn-danger" onClick={() => setConfirmOpen(true)}>清空本地数据</button>
        </div>
        <p className="tiny faint">
          清空范围：方案快照、收藏夹、日历记录、图片 Blob、UI 偏好。清空后刷新页面会恢复默认示例配色。
        </p>
      </section>

      <Modal
        open={confirmOpen}
        title="确认清空本地数据"
        description="此操作不可撤销。请输入 DELETE 以确认。"
        onClose={() => { setConfirmOpen(false); setConfirmText(''); }}
        actions={
          <>
            <button className="btn" onClick={() => { setConfirmOpen(false); setConfirmText(''); }}>取消</button>
            <button className="btn btn-danger" onClick={clear} disabled={confirmText !== 'DELETE'}>确认清空</button>
          </>
        }
      >
        <input className="input mono" value={confirmText} onChange={(event) => setConfirmText(event.target.value)} placeholder="DELETE" autoFocus />
      </Modal>
    </div>
  );
}