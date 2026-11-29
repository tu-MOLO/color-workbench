import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../store';
import {
  BOARD_DEFAULT_LIMIT,
  BOARD_SOFT_LIMIT,
  addGroup,
  aggregateBoard,
  removeGroup,
  renameGroup
} from '../lib/board';
import BoardGrid from '../components/BoardGrid';
import AddColorDrawer from '../components/AddColorDrawer';

export default function BoardPage() {
  const {
    board,
    boards,
    commitBoard,
    renameBoard,
    createNewBoard,
    switchBoard,
    deleteBoard,
    activeScheme,
    focusColorId,
    clearFocusColor,
    setActiveTab,
    toast
  } = useApp();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [nameDraft, setNameDraft] = useState(board.name);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [groupId, setGroupId] = useState('');
  const [newGroup, setNewGroup] = useState('');
  const [renamingGroupId, setRenamingGroupId] = useState<string | null>(null);
  const [groupNameDraft, setGroupNameDraft] = useState('');
  const [filterGroupId, setFilterGroupId] = useState('');

  useEffect(() => {
    setNameDraft(board.name);
    setSelectedIds((ids) => ids.filter((id) => board.colors.some((color) => color.id === id)));
    setFilterGroupId((id) => (board.groups.some((group) => group.id === id) ? id : ''));
    if (groupId && !board.groups.some((group) => group.id === groupId)) setGroupId('');
  }, [board.id, board.name, board.colors, board.groups, groupId]);

  useEffect(() => {
    if (!focusColorId) return;
    if (filterGroupId) {
      setFilterGroupId('');
      return;
    }
    let index = board.colors.findIndex((color) => color.id === focusColorId);
    if (index < 0) {
      // 方案颜色与写板后的颜色 id 不同，按当前配色的 hex 兜底反查
      const hex = activeScheme?.colors.find((color) => color.id === focusColorId)?.hex;
      if (hex) {
        const target = hex.toUpperCase();
        index = board.colors.findIndex((color) => color.hex.toUpperCase() === target);
      }
    }
    const card = index >= 0
      ? document.querySelectorAll<HTMLElement>('.board-color-card')[index] ?? null
      : null;
    if (!card) {
      clearFocusColor();
      return;
    }
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.style.outline = '2px solid var(--accent, #FF6B35)';
    card.style.outlineOffset = '2px';
    const timer = window.setTimeout(() => {
      card.style.outline = '';
      card.style.outlineOffset = '';
      clearFocusColor();
    }, 1500);
    return () => {
      window.clearTimeout(timer);
      card.style.outline = '';
      card.style.outlineOffset = '';
    };
    // 只按进入颜色清单时的焦点定位一次，避免清单内容变化打断 1.5s 高亮
  }, [focusColorId, filterGroupId, activeScheme, clearFocusColor]);

  const isEmpty = board.colors.length === 0;
  const aggregate = useMemo(() => aggregateBoard(board), [board]);
  const filterIds = filterGroupId
    ? board.groups.find((group) => group.id === filterGroupId)?.colorIds ?? []
    : undefined;

  const addSelectedToGroup = () => {
    if (!selectedIds.length) {
      toast('先勾选颜色', 'info');
      return;
    }
    if (!groupId) {
      toast('请选择目标色组', 'info');
      return;
    }
    const selected = new Set(selectedIds);
    commitBoard({
      ...board,
      groups: board.groups.map((group) =>
        group.id === groupId
          ? { ...group, colorIds: Array.from(new Set([...group.colorIds, ...selected])) }
          : group
      )
    });
    toast(`已把 ${selectedIds.length} 个颜色加入色组`, 'success');
  };

  const createGroup = () => {
    const name = newGroup.trim();
    if (!name) {
      toast('请输入色组名称', 'info');
      return;
    }
    const result = addGroup(board, name, selectedIds);
    commitBoard(result.board);
    setNewGroup('');
    setGroupId(result.group.id);
    if (selectedIds.length) setFilterGroupId(result.group.id);
    toast(`已新建色组「${name}」`, 'success');
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">颜色清单</h1>
          <p className="page-desc">颜色清单用于整理全部颜色：命名、标签、备注、锁定与色组；新增颜色走「添加颜色」，配色的颜色也来自这里。</p>
        </div>
        <div className="head-actions">
          <select
            className="select"
            value={board.id}
            onChange={(event) => { void switchBoard(event.target.value); }}
            style={{ width: 180 }}
            aria-label="切换颜色清单"
          >
            {boards.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
          <button className="btn" onClick={() => createNewBoard()}>新建颜色清单</button>
          <button
            className="btn btn-danger"
            onClick={() => {
              if (boards.length > 1) {
                if (!window.confirm(`删除颜色清单「${board.name}」？此操作不可撤销。`)) return;
                void deleteBoard(board.id);
              } else {
                toast('至少保留一份颜色清单；可先新建再删除当前清单', 'info');
              }
            }}
          >
            删除颜色清单
          </button>
          {isEmpty ? null : (
            <button className="btn btn-primary" onClick={() => setDrawerOpen(true)}>+ 添加颜色</button>
          )}
        </div>
      </div>

      {isEmpty ? (
        <section className="card">
          <h3 className="card-title">还没有颜色</h3>
          <p className="card-sub">先加几个颜色并写明用途，之后就能整理成色组或生成方案。</p>
          <div className="flex mt-12">
            <button className="btn btn-primary" onClick={() => setDrawerOpen(true)}>+ 添加颜色</button>
            <button className="btn" onClick={() => setActiveTab('pick')}>去取色</button>
          </div>
        </section>
      ) : (
        <>
          <section className="card">
            <div className="card-head">
              <div>
                <h3 className="card-title">当前颜色清单</h3>
                <p className="card-sub">
                  {board.colors.length} / {BOARD_DEFAULT_LIMIT} 建议 · 软上限 {BOARD_SOFT_LIMIT} · {board.groups.length} 个色组
                </p>
              </div>
              <span className={`badge ${board.colors.length > BOARD_DEFAULT_LIMIT ? 'warn' : 'ok'}`}>
                {board.colors.length > BOARD_SOFT_LIMIT ? '超过软上限' : board.colors.length > BOARD_DEFAULT_LIMIT ? '超过建议数量' : '数量适中'}
              </span>
            </div>
            <div className="flex">
              <input
                className="input"
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                maxLength={40}
                aria-label="颜色清单名称"
              />
              <button className="btn" onClick={() => renameBoard(nameDraft)}>保存名称</button>
            </div>
            <div className="stat-row mt-12">
              <div className="stat">
                <div className="stat-label">色相跨度</div>
                <div className="stat-value">{aggregate.hueSpan.toFixed(0)}°</div>
              </div>
              <div className="stat">
                <div className="stat-label">暖 / 冷</div>
                <div className="stat-value" style={{ fontSize: 14 }}>
                  {(aggregate.warmRatio * 100).toFixed(0)}% / {(aggregate.coolRatio * 100).toFixed(0)}%
                </div>
              </div>
              <div className="stat">
                <div className="stat-label">平均明度</div>
                <div className="stat-value">{aggregate.avgLightness.toFixed(2)}</div>
              </div>
            </div>
            <p className="tiny faint mt-12">{aggregate.moodText}</p>
          </section>

          <section className="card mt-16">
            <div className="card-head">
              <div>
                <h3 className="card-title">颜色</h3>
                <p className="card-sub">名称、用途标签、备注与锁定在卡片内直接编辑，拖拽可排序</p>
              </div>
              <select
                className="select"
                value={filterGroupId}
                onChange={(event) => setFilterGroupId(event.target.value)}
                style={{ width: 160 }}
                aria-label="按色组筛选"
              >
                <option value="">全部颜色</option>
                {board.groups.map((group) => (
                  <option key={group.id} value={group.id}>{group.name}（{group.colorIds.length}）</option>
                ))}
              </select>
            </div>

            <BoardGrid
              selectedIds={selectedIds}
              onSelectionChange={setSelectedIds}
              filterIds={filterIds}
            />
          </section>

          <section className="card mt-16">
            <div className="card-head">
              <h3 className="card-title">色组</h3>
              <span className="badge">{board.groups.length}</span>
            </div>

            <div className="flex wrap">
              <select
                className="select"
                value={groupId}
                onChange={(event) => setGroupId(event.target.value)}
                style={{ width: 150 }}
                aria-label="目标色组"
              >
                <option value="">目标色组</option>
                {board.groups.map((group) => (
                  <option key={group.id} value={group.id}>{group.name}</option>
                ))}
              </select>
              <button className="btn btn-sm" onClick={addSelectedToGroup} disabled={!selectedIds.length}>
                把选中颜色加入组
              </button>
              <input
                className="input"
                value={newGroup}
                onChange={(event) => setNewGroup(event.target.value)}
                placeholder="新色组名称"
                maxLength={24}
                style={{ width: 150 }}
              />
              <button className="btn btn-sm" onClick={createGroup} disabled={!newGroup.trim()}>新建组</button>
              <span className="tiny faint">{selectedIds.length} 个颜色已选</span>
            </div>

            {board.groups.length ? (
              <div className="group-list mt-12">
                {board.groups.map((group) => (
                  <div className="group-row" key={group.id}>
                    {renamingGroupId === group.id ? (
                      <input
                        className="input"
                        autoFocus
                        value={groupNameDraft}
                        onChange={(event) => setGroupNameDraft(event.target.value)}
                        onBlur={() => {
                          commitBoard(renameGroup(board, group.id, groupNameDraft));
                          setRenamingGroupId(null);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            commitBoard(renameGroup(board, group.id, groupNameDraft));
                            setRenamingGroupId(null);
                          }
                          if (event.key === 'Escape') setRenamingGroupId(null);
                        }}
                        style={{ minHeight: 30 }}
                      />
                    ) : (
                      <button className="group-name" onClick={() => setFilterGroupId(group.id)}>
                        {group.name}
                        <span className="tiny faint">{group.colorIds.length} 色</span>
                      </button>
                    )}
                    <div className="flex">
                      <button className="btn btn-sm btn-ghost" onClick={() => {
                        setRenamingGroupId(group.id);
                        setGroupNameDraft(group.name);
                      }}>重命名</button>
                      <button className="btn btn-sm btn-ghost" onClick={() => {
                        if (!window.confirm(`删除色组「${group.name}」？颜色本身会保留。`)) return;
                        commitBoard(removeGroup(board, group.id));
                        toast('色组已删除，颜色保留', 'success');
                      }}>删除</button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">还没有色组。可按场景、角色、材质分组，同一颜色可属于多个组。</div>
            )}
          </section>
        </>
      )}

      <AddColorDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  );
}