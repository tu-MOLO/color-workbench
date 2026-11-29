import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store';
import type { BoardColor, CalendarEntry, Scheme } from '../lib/types';
import { HARMONY_LABELS } from '../lib/types';
import { createBoardColor } from '../lib/board';
import { downloadText } from '../lib/export';
import {
  getImage,
  listCalendar,
  removeCalendarEntry,
  removeImage,
  saveCalendarEntry
} from '../lib/storage';
import { hexToRgb, normalizeHex, rgbToOklch } from '../lib/color';
import { EmptyState } from '../components/ui';
import './library.css';

type LibraryView = 'scheme' | 'record';

const VIEWS: Array<{ id: LibraryView; label: string }> = [
  { id: 'scheme', label: '配色' },
  { id: 'record', label: '记录' }
];

const PINNED_KEY = 'color-workbench:library-pinned-schemes';

const loadPinnedIds = (): string[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(PINNED_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
};

const persistPinnedIds = (ids: string[]) => {
  try {
    localStorage.setItem(PINNED_KEY, JSON.stringify(ids));
  } catch {
    // 存储不可写时仅保留本次会话的置顶顺序
  }
};

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const MOOD_LABELS: Record<number, string> = { 1: '低落', 2: '平静', 3: '一般', 4: '不错', 5: '愉悦' };
const MOOD_COLORS: Record<number, string> = { 1: '#8B6BFF', 2: '#5B9BD5', 3: '#9AA4B0', 4: '#F2B84B', 5: '#6EE7A8' };

const chromaOf = (hex: string): number => {
  const rgb = hexToRgb(hex);
  return rgb ? rgbToOklch(rgb).c : 0;
};

const focusColorOf = (entry: CalendarEntry): string | null => {
  const list = entry.boardColors?.length
    ? entry.boardColors.map((color) => color.hex)
    : entry.colors;
  if (!list.length) return null;
  return [...list].sort((a, b) => chromaOf(b) - chromaOf(a))[0];
};

const colorsOfEntry = (entry: CalendarEntry): BoardColor[] => {
  if (entry.boardColors?.length) return entry.boardColors.map((color) => ({ ...color }));
  return entry.colors.map((hex, index) =>
    createBoardColor({ hex, name: `色 ${index + 1}` })
  );
};

function SchemeLibraryView() {
  const { schemes, applyScheme, saveScheme, deleteScheme, setActiveTab, toast } = useApp();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'recent' | 'name' | 'pinned'>('recent');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pinnedIds, setPinnedIds] = useState<string[]>(loadPinnedIds);

  const list = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    const filtered = schemes.filter((scheme) => {
      if (!keyword) return true;
      return (
        scheme.name.toLowerCase().includes(keyword) ||
        (scheme.note ?? '').toLowerCase().includes(keyword) ||
        scheme.colors.some(
          (color) => color.hex.toLowerCase().includes(keyword) || color.name.toLowerCase().includes(keyword)
        )
      );
    });
    return filtered.sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name, 'zh-CN');
      if (sort === 'pinned') {
        return Number(pinnedIds.includes(b.id)) - Number(pinnedIds.includes(a.id)) || b.updatedAt - a.updatedAt;
      }
      return b.updatedAt - a.updatedAt;
    });
  }, [schemes, query, sort, pinnedIds]);

  const displayNames = useMemo(() => {
    const seen = new Map<string, number>();
    const names = new Map<string, string>();
    for (const item of [...schemes].sort((a, b) => a.createdAt - b.createdAt)) {
      const count = (seen.get(item.name) ?? 0) + 1;
      seen.set(item.name, count);
      names.set(item.id, count > 1 ? `${item.name} (${count})` : item.name);
    }
    return names;
  }, [schemes]);

  const rename = (item: Scheme) => {
    const name = nameDraft.trim() || '未命名配色';
    if (schemes.some((other) => other.id !== item.id && other.name === name)) {
      toast('已存在同名配色，将以 (2) 后缀区分', 'info');
    }
    saveScheme({ ...item, name, updatedAt: Date.now() });
    setRenamingId(null);
    toast('配色名称已更新', 'success');
  };

  const togglePin = (item: Scheme) => {
    setPinnedIds((ids) => {
      const next = ids.includes(item.id) ? ids.filter((id) => id !== item.id) : [item.id, ...ids];
      persistPinnedIds(next);
      return next;
    });
  };

  const useScheme = (item: Scheme) => {
    const { added, skipped } = applyScheme(item);
    setActiveTab('scheme');
    toast(
      added
        ? `已应用「${item.name}」，新增 ${added} 色${skipped ? `，跳过 ${skipped} 色` : ''}`
        : `「${item.name}」的颜色都已在色板中`,
      added ? 'success' : 'info'
    );
  };

  const exportScheme = (item: Scheme) => {
    downloadText(
      JSON.stringify(
        { app: 'color-workbench', kind: 'schemes', exportedAt: new Date().toISOString(), scheme: item },
        null,
        2
      ),
      `${item.name}.json`,
      'application/json'
    );
  };

  const batchDelete = () => {
    if (!selectedIds.length) return;
    if (!window.confirm(`确认删除 ${selectedIds.length} 套配色？该操作不可撤销。`)) return;
    selectedIds.forEach((id) => deleteScheme(id));
    setSelectedIds([]);
    toast(`已删除 ${selectedIds.length} 套配色`, 'success');
  };

  const batchExport = () => {
    if (!selectedIds.length) return;
    const items = schemes.filter((item) => selectedIds.includes(item.id));
    downloadText(
      JSON.stringify(
        { app: 'color-workbench', kind: 'schemes', exportedAt: new Date().toISOString(), items },
        null,
        2
      ),
      `schemes-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json'
    );
    toast(`已导出 ${items.length} 套配色`, 'success');
  };

  return (
    <div>
      <div className="card">
        <div className="flex between wrap">
          <div className="flex wrap">
            <input
              className="input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索名称、HEX 或颜色名"
              style={{ width: 240 }}
            />
            <select className="select" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} style={{ width: 150 }}>
              <option value="recent">最近更新</option>
              <option value="name">名称排序</option>
              <option value="pinned">置顶优先</option>
            </select>
          </div>
          <div className="flex wrap">
            <span className="tiny faint">{list.length} 套</span>
            <button className="btn btn-sm" onClick={batchExport} disabled={!selectedIds.length}>批量导出</button>
            <button className="btn btn-sm btn-danger" onClick={batchDelete} disabled={!selectedIds.length}>
              批量删除 {selectedIds.length ? `(${selectedIds.length})` : ''}
            </button>
          </div>
        </div>

        <div className="fav-grid mt-16">
          {list.map((item) => {
            const colors = item.colors;
            const pinned = pinnedIds.includes(item.id);
            return (
              <div className="fav-card" key={item.id}>
                <div className="fav-colors" style={{ height: colors.length > 6 ? 110 : 84 }}>
                  {colors.length
                    ? colors.slice(0, 8).map((color) => (
                        <i key={color.id} style={{ background: color.hex }} title={`${color.role} ${color.hex}`} />
                      ))
                    : <i style={{ background: 'var(--panel-3)' }} />}
                </div>
                <div className="fav-body">
                  <div className="fav-title">
                    {renamingId === item.id ? (
                      <input
                        className="input"
                        autoFocus
                        value={nameDraft}
                        onChange={(event) => setNameDraft(event.target.value)}
                        onBlur={() => rename(item)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') rename(item);
                          if (event.key === 'Escape') setRenamingId(null);
                        }}
                        style={{ minHeight: 28, fontSize: 12 }}
                      />
                    ) : (
                      <span className="flex" style={{ gap: 6 }}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(item.id)}
                          onChange={(event) => {
                            setSelectedIds((ids) => event.target.checked ? [...ids, item.id] : ids.filter((id) => id !== item.id));
                          }}
                          aria-label={`选择 ${item.name}`}
                        />
                        {displayNames.get(item.id) ?? item.name}
                        {pinned ? <span className="badge">置顶</span> : null}
                      </span>
                    )}
                    <button className="icon-btn" title="置顶 / 取消置顶" onClick={() => togglePin(item)}>★</button>
                  </div>
                  <div className="fav-meta">
                    {colors.length} 色 · {HARMONY_LABELS[item.relation]}
                  </div>
                  <div className="tiny faint" style={{ lineHeight: 1.5 }}>
                    {colors.slice(0, 4).map((color) => `${color.role} ${color.hex}`).join(' · ') || '无颜色'}
                  </div>
                  <div className="fav-actions">
                    <button className="btn btn-sm btn-primary" onClick={() => useScheme(item)}>
                      用这套
                    </button>
                    <button
                      className="btn btn-sm btn-ghost"
                      onClick={() => { setRenamingId(item.id); setNameDraft(item.name); }}
                    >
                      重命名
                    </button>
                    <button className="btn btn-sm btn-ghost" onClick={() => exportScheme(item)}>导出</button>
                    <button className="btn btn-sm btn-ghost" onClick={() => deleteScheme(item.id)}>删除</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {!list.length ? (
        <div className="card">
          <EmptyState>
            {schemes.length ? '没有匹配的配色，试试放宽搜索。' : '还没有保存的配色。在配色页保存一套后，这里会按时间陈列。'}
          </EmptyState>
        </div>
      ) : null}
    </div>
  );
}

function RecordLibraryView() {
  const { board, toast } = useApp();
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [selectedDate, setSelectedDate] = useState(dateKey(today));
  const [title, setTitle] = useState('');
  const [mood, setMood] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [note, setNote] = useState('');
  const [dayColors, setDayColors] = useState<BoardColor[]>([]);
  const [imageId, setImageId] = useState<string | undefined>();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [manualHex, setManualHex] = useState('#7A8B99');
  const [manualName, setManualName] = useState('');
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
    if (!id) {
      setImageUrl(null);
      return;
    }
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
      setDayColors(colorsOfEntry(entry));
      setImageId(entry.imageId);
      void loadEntryImage(entry.imageId);
    } else {
      setTitle('');
      setMood(3);
      setNote('');
      setDayColors([]);
      setImageId(undefined);
      void loadEntryImage(undefined);
    }
    return () => {
      if (thumbUrl.current) {
        URL.revokeObjectURL(thumbUrl.current);
        thumbUrl.current = null;
      }
    };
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
        entry.colors.some((color) => color.toLowerCase().includes(keyword)) ||
        (entry.boardColors ?? []).some(
          (color) => color.name.toLowerCase().includes(keyword) || color.hex.toLowerCase().includes(keyword)
        )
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
    const validColors = dayColors.filter((color) => !!hexToRgb(color.hex));
    const entry: CalendarEntry = {
      id: existing?.id ?? `cal-${Date.now()}`,
      date: selectedDate,
      mood,
      moodNote: note.slice(0, 200),
      title: title.slice(0, 40),
      colors: validColors.map((color) => color.hex),
      boardColors: validColors,
      imageId,
      createdAt: existing?.createdAt ?? Date.now(),
      updatedAt: Date.now()
    };
    await saveCalendarEntry(entry);
    await loadEntries();
    toast(`记录已保存：${validColors.length} 色`, 'success');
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

  const addColor = (color: BoardColor) => {
    setDayColors((list) => {
      if (list.some((item) => item.hex === color.hex)) {
        toast(`${color.hex} 已在当日色组中`, 'info');
        return list;
      }
      return [...list, color];
    });
  };

  const toggleBoardColor = (color: BoardColor) => {
    setDayColors((list) => {
      if (list.some((item) => item.hex === color.hex)) {
        return list.filter((item) => item.hex !== color.hex);
      }
      return [
        ...list,
        createBoardColor({
          hex: color.hex,
          name: color.name,
          tags: color.tags,
          source: color.source
        })
      ];
    });
  };

  const addManual = () => {
    const hex = normalizeHex(manualHex);
    if (!hex) {
      toast('HEX 需为 #RRGGBB', 'error');
      return;
    }
    addColor(
      createBoardColor({
        hex,
        name: manualName.trim() || '记录色',
        tags: ['记录'],
        source: { kind: 'manual' }
      })
    );
    setManualName('');
  };

  const deleteImage = async () => {
    if (!imageId) return;
    await removeImage(imageId);
    setImageId(undefined);
    await loadEntryImage(undefined);
    toast('照片已移除', 'success');
  };

  return (
    <div className="calendar-layout">
      <div className="card">
        <div className="card-head">
          <div>
            <h3 className="card-title">月历</h3>
            <p className="card-sub">点选日期查看或编辑当天记录</p>
          </div>
          <div className="flex wrap">
            <button className="btn btn-sm" onClick={() => { if (month === 0) { setYear(year - 1); setMonth(11); } else setMonth(month - 1); }}>上月</button>
            <span className="mono" style={{ minWidth: 110, textAlign: 'center' }}>{year} / {String(month + 1).padStart(2, '0')}</span>
            <button className="btn btn-sm" onClick={() => { if (month === 11) { setYear(year + 1); setMonth(0); } else setMonth(month + 1); }}>下月</button>
          </div>
        </div>

        <div className="calendar-grid mt-12">
          {['日', '一', '二', '三', '四', '五', '六'].map((name) => <div className="calendar-dow" key={name}>{name}</div>)}
          {cells.map((cell) => {
            if (!cell.day) return <div key={cell.key} className="calendar-day empty" />;
            const entry = entries.find((item) => item.date === cell.key);
            const focus = entry ? focusColorOf(entry) : null;
            return (
              <button
                key={cell.key}
                className={`calendar-day ${selectedDate === cell.key ? 'selected' : ''} ${cell.key === dateKey(today) ? 'today' : ''}`}
                style={
                  focus
                    ? {
                        background: `linear-gradient(180deg, ${focus}33, ${focus}0F)`,
                        borderTop: `3px solid ${focus}`
                      }
                    : undefined
                }
                onClick={() => setSelectedDate(cell.key)}
              >
                <span className="day-num">{cell.day}</span>
                {entry ? (
                  <>
                    <span className="calendar-dots">
                      {(entry.boardColors?.length ? entry.boardColors.map((color) => color.hex) : entry.colors)
                        .slice(0, 5)
                        .map((color, index) => <i key={`${color}-${index}`} style={{ background: color }} />)}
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
            <span className="badge">{dayColors.length} 色</span>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="library-record-title">标题</label>
            <input id="library-record-title" className="input" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="今天的一句话" maxLength={40} />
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
            <label className="field-label" htmlFor="library-record-note">文字记录</label>
            <textarea id="library-record-note" className="textarea" value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} placeholder="不超过 200 字" />
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <h3 className="card-title">当日色组</h3>
              <p className="card-sub">任意数量颜色与名称，可来自当前色板或手动添加</p>
            </div>
            <span className="badge">{dayColors.length}</span>
          </div>
          <div className="flex wrap">
            <button
              className="btn btn-sm"
              onClick={() => {
                if (!board.colors.length) {
                  toast('当前色板还没有颜色', 'info');
                  return;
                }
                setDayColors(board.colors.map((color) => createBoardColor({
                  hex: color.hex,
                  name: color.name,
                  tags: color.tags,
                  source: color.source
                })));
                toast(`已导入当前色板 ${board.colors.length} 色`, 'success');
              }}
            >
              导入当前色板
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => setDayColors([])} disabled={!dayColors.length}>清空</button>
          </div>

          {board.colors.length ? (
            <div className="diary-source-chips mt-8">
              {board.colors.map((color) => {
                const active = dayColors.some((item) => item.hex === color.hex);
                return (
                  <button
                    key={color.id}
                    className={`mix-color-chip ${active ? 'active' : ''}`}
                    onClick={() => toggleBoardColor(color)}
                    title={`${active ? '从当日色组移除' : '加入当日色组'} ${color.hex}`}
                  >
                    <i style={{ background: color.hex }} />
                    <span>{color.name}</span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {dayColors.length ? (
            <div className="diary-color-list mt-12">
              {dayColors.map((color) => (
                <div className="diary-color-row" key={color.id}>
                  <span className="diary-color-swatch" style={{ background: color.hex }} />
                  <input
                    className="input"
                    value={color.name}
                    onChange={(event) => {
                      const name = event.target.value;
                      setDayColors((list) =>
                        list.map((item) => (item.id === color.id ? { ...item, name } : item))
                      );
                    }}
                    maxLength={24}
                    aria-label="颜色名称"
                  />
                  <span className="mono tiny faint">{color.hex}</span>
                  <button
                    className="icon-btn"
                    onClick={() => setDayColors((list) => list.filter((item) => item.id !== color.id))}
                    aria-label={`移除 ${color.name}`}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state mt-12">当日还没有颜色。导入当前色板、点上方色卡，或手动添加。</div>
          )}

          <div className="flex wrap mt-12">
            <input
              type="color"
              value={manualHex}
              onChange={(event) => setManualHex(event.target.value.toUpperCase())}
              aria-label="手动颜色"
              style={{ width: 38, height: 32, border: '1px solid var(--line)', borderRadius: 7, background: 'transparent', padding: 2 }}
            />
            <input
              className="input mono"
              value={manualHex}
              onChange={(event) => setManualHex(event.target.value.toUpperCase())}
              style={{ width: 105 }}
              aria-label="手动 HEX"
            />
            <input
              className="input"
              value={manualName}
              onChange={(event) => setManualName(event.target.value)}
              placeholder="颜色名称"
              maxLength={24}
              style={{ width: 130 }}
            />
            <button className="btn btn-sm" onClick={addManual}>加入当日色组</button>
          </div>
        </div>

        <div className="card">
          {imageUrl ? (
            <div style={{ position: 'relative' }}>
              <img src={imageUrl} alt="当天参考图" style={{ width: '100%', maxHeight: 340, objectFit: 'contain', borderRadius: 10, border: '1px solid var(--line)', display: 'block', background: 'var(--bg-soft)' }} />
              <button className="btn btn-sm btn-danger" style={{ position: 'absolute', right: 8, top: 8 }} onClick={() => { void deleteImage(); }}>移除照片</button>
            </div>
          ) : (
            <p className="tiny faint">
              参考图从「取色」页写入记录；在图片区域点击「写入记录」即可带上当天图片与色组。
            </p>
          )}
          <div className="flex between mt-16">
            <button className="btn btn-sm btn-danger" onClick={() => { void deleteEntry(); }} disabled={!entries.some((item) => item.date === selectedDate)}>删除记录</button>
            <button className="btn btn-primary" onClick={() => { void saveEntry(); }}>保存到记录</button>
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
              placeholder="搜索标题 / 文字 / 颜色名 / HEX"
              style={{ width: 200 }}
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
            <input type="date" className="input" value={fromDate} onChange={(event) => setFromDate(event.target.value)} aria-label="起始日期" style={{ width: 138 }} />
            <span className="tiny faint">至</span>
            <input type="date" className="input" value={toDate} onChange={(event) => setToDate(event.target.value)} aria-label="结束日期" style={{ width: 138 }} />
            <button className="btn btn-sm btn-ghost" onClick={() => { setQuery(''); setFilterMood('all'); setFromDate(''); setToDate(''); }}>重置</button>
          </div>
          {filteredEntries.length ? (
            <table className="plain mt-8">
              <thead><tr><th>日期</th><th>心情</th><th>标题 / 色组</th><th /></tr></thead>
              <tbody>
                {filteredEntries.slice(0, 20).map((entry) => (
                  <tr key={entry.id}>
                    <td className="mono">{entry.date}</td>
                    <td style={{ color: MOOD_COLORS[entry.mood] }}>{MOOD_LABELS[entry.mood]}</td>
                    <td>
                      <div className="tiny">{entry.title || entry.moodNote || '—'}</div>
                      <span className="calendar-dots">
                        {(entry.boardColors?.length ? entry.boardColors.map((color) => color.hex) : entry.colors)
                          .slice(0, 5)
                          .map((color, index) => <i key={`${color}-${index}`} style={{ background: color }} />)}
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
  );
}

export default function LibraryPage() {
  const [view, setView] = useState<LibraryView>('scheme');

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">我的</h1>
          <p className="page-desc">
            保存的配色都在这里，点「用这套」把颜色带到色板继续细化；记录按日期沉淀每日色组、参考图与心情。
          </p>
        </div>
        <div className="head-actions">
          <div className="segmented library-switch">
            {VIEWS.map((item) => (
              <button
                key={item.id}
                className={view === item.id ? 'active' : ''}
                onClick={() => setView(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {view === 'scheme' ? <SchemeLibraryView /> : <RecordLibraryView />}
    </div>
  );
}