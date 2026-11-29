import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../store';
import { addGroup } from '../lib/board';
import type { BoardColorSource } from '../lib/types';

export const sourceLabel = (source?: BoardColorSource): string => {
  if (!source) return '手动 / 导入';
  if (source.kind === 'rect' && source.region) {
    return `框选 ${source.region.w.toFixed(1)}×${source.region.h.toFixed(1)}%${source.ratio !== undefined ? ` · 占比 ${source.ratio}%` : ''}`;
  }
  if (source.kind === 'point' || source.kind === 'grid') {
    return `${source.kind === 'grid' ? '网格' : '像素'} (${(source.x ?? 0).toFixed(1)}%, ${(source.y ?? 0).toFixed(1)}%)`;
  }
  if (source.kind === 'pad') return '色盘取色';
  if (source.kind === 'mix') return '混色结果';
  if (source.kind === 'ladder') return '色阶结果';
  return '手动 / 导入';
};

export default function ReferenceStaging() {
  const {
    staging,
    board,
    commitBoard,
    renameStaging,
    removeStaging,
    clearStaging,
    commitStaging,
    setActiveTab,
    toast
  } = useApp();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [groupId, setGroupId] = useState('');
  const [newGroup, setNewGroup] = useState('');

  useEffect(() => {
    setSelectedIds((ids) => ids.filter((id) => staging.some((item) => item.id === id)));
    if (groupId && !board.groups.some((group) => group.id === groupId)) setGroupId('');
  }, [staging, board.groups, groupId]);

  const selected = useMemo(
    () => (selectedIds.length ? selectedIds : staging.map((item) => item.id)),
    [selectedIds, staging]
  );

  const toggle = (id: string) => {
    setSelectedIds((ids) =>
      ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]
    );
  };

  const addToBoard = (withGroupId?: string) => {
    if (!staging.length) return;
    commitStaging(selected, withGroupId || groupId || undefined);
    setSelectedIds([]);
  };

  const createGroupAndAdd = () => {
    const name = newGroup.trim();
    if (!name) {
      toast('请先输入色组名称', 'info');
      return;
    }
    const result = addGroup(board, name, []);
    commitBoard(result.board);
    commitStaging(selected, result.group.id);
    setNewGroup('');
    setGroupId(result.group.id);
  };

  return (
    <section className="card staging-card">
      <div className="card-head">
        <div>
          <h3 className="card-title">参考暂存区</h3>
          <p className="card-sub">取色、混色、色阶先到这里，未点「加入色板」不会改色板</p>
        </div>
        <span className="badge">{staging.length} 个待定颜色</span>
      </div>

      {!staging.length ? (
        <div className="empty-state">
          还没有暂存颜色。到左侧图片上吸管取色、框选或网格采样，或在混色台生成颜色。
        </div>
      ) : (
        <>
          <div className="flex between wrap">
            <label className="flex tiny muted" style={{ cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={selectedIds.length === staging.length && staging.length > 0}
                onChange={(event) =>
                  setSelectedIds(event.target.checked ? staging.map((item) => item.id) : [])
                }
              />
              全选（{selectedIds.length || staging.length}/{staging.length}）
            </label>
            <button className="btn btn-sm btn-ghost" onClick={clearStaging}>清空暂存</button>
          </div>

          <div className="staging-list mt-8">
            {staging.map((item) => (
              <div className={`staging-item ${selectedIds.includes(item.id) ? 'selected' : ''}`} key={item.id}>
                <input
                  type="checkbox"
                  checked={selectedIds.includes(item.id)}
                  onChange={() => toggle(item.id)}
                  aria-label={`选择 ${item.name}`}
                />
                <span className="staging-swatch" style={{ background: item.hex }} />
                <div className="staging-body">
                  <input
                    className="input staging-name"
                    value={item.name}
                    onChange={(event) => renameStaging(item.id, event.target.value)}
                    aria-label="颜色名称"
                    maxLength={24}
                  />
                  <span className="tiny faint mono">{item.hex} · {sourceLabel(item.source)}</span>
                </div>
                <button
                  className="icon-btn"
                  aria-label={`移除 ${item.name}`}
                  onClick={() => removeStaging([item.id])}
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <div className="flex wrap mt-12">
            <select className="select" value={groupId} onChange={(event) => setGroupId(event.target.value)} style={{ width: 150 }}>
              <option value="">不加入色组</option>
              {board.groups.map((group) => (
                <option key={group.id} value={group.id}>{group.name}</option>
              ))}
            </select>
            <button className="btn btn-sm btn-primary" onClick={() => addToBoard()} disabled={!selected.length}>
              加入色板{selected.length ? `（${selected.length}）` : ''}
            </button>
          </div>

          <div className="flex wrap mt-8">
            <input
              className="input"
              value={newGroup}
              onChange={(event) => setNewGroup(event.target.value)}
              placeholder="新色组名称，如「角色 B」"
              maxLength={24}
              style={{ width: 160 }}
            />
            <button className="btn btn-sm" onClick={createGroupAndAdd} disabled={!newGroup.trim()}>
              新建色组并加入
            </button>
          </div>
          <p className="tiny faint mt-8">
            加色板时可一并加入已有色组；同一颜色可属于多个色组。若要直接管理当前色板，去
            <button className="link-btn" onClick={() => setActiveTab('board')}>自由色板</button>。
          </p>
        </>
      )}
    </section>
  );
}