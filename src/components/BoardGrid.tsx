import { useEffect, useState } from 'react';
import { useApp } from '../store';
import type { BoardColor } from '../lib/types';
import {
  groupMembershipOf,
  reorderColors,
  toggleColorLock,
  updateBoardColor
} from '../lib/board';
import { contrastHex } from '../lib/contrast';

const inkOn = (hex: string) =>
  contrastHex(hex, '#000000') >= contrastHex(hex, '#FFFFFF') ? '#0A0A0A' : '#FFFFFF';

interface BoardGridProps {
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
  filterIds?: string[];
  compact?: boolean;
}

function ColorCard({
  color,
  index,
  selected,
  onSelect,
  compact
}: {
  color: BoardColor;
  index: number;
  selected: boolean;
  onSelect: () => void;
  compact?: boolean;
}) {
  const { board, commitBoard } = useApp();
  const [name, setName] = useState(color.name);
  const [note, setNote] = useState(color.note ?? '');
  const [tagDraft, setTagDraft] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);

  useEffect(() => {
    setName(color.name);
    setNote(color.note ?? '');
  }, [color.id, color.name, color.note]);

  const commit = (patch: Partial<Omit<BoardColor, 'id' | 'createdAt'>>) => {
    commitBoard(updateBoardColor(board, color.id, patch));
  };

  const addTag = () => {
    const tag = tagDraft.trim();
    if (!tag || color.tags.includes(tag)) return;
    commit({ tags: [...color.tags, tag] });
    setTagDraft('');
  };

  const groups = groupMembershipOf(board, color.id);

  return (
    <div
      className={`board-color-card ${selected ? 'selected' : ''} ${compact ? 'compact' : ''}`}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData('text/plain', color.id);
        event.dataTransfer.effectAllowed = 'move';
      }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const fromId = event.dataTransfer.getData('text/plain');
        if (fromId && fromId !== color.id) {
          commitBoard(reorderColors(board, fromId, color.id));
        }
      }}
    >
      <div
        className="board-color-block"
        style={{ background: color.hex, color: inkOn(color.hex) }}
        title={`${color.name} ${color.hex}`}
      >
        <div className="board-color-top">
          <label className="board-select" title="选择此颜色">
            <input type="checkbox" checked={selected} onChange={onSelect} aria-label={`选择 ${color.name}`} />
          </label>
          <span className="board-color-index">{String(index + 1).padStart(2, '0')}</span>
          <button
            className={`board-lock ${color.locked ? 'on' : ''}`}
            onClick={() => commitBoard(toggleColorLock(board, color.id))}
            title={color.locked ? '解除锁定' : '锁定后不被建议或批量操作覆盖'}
            aria-label={color.locked ? '解除锁定' : '锁定颜色'}
          >
            {color.locked ? '◉' : '○'}
          </button>
        </div>
        <span className="board-hex mono">{color.hex}</span>
      </div>

      <div className="board-color-body">
        <input
          className="input board-name-input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => {
            if (name.trim() && name.trim() !== color.name) commit({ name: name.trim() });
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
          }}
          maxLength={24}
          aria-label="颜色名称"
        />

        {groups.length ? (
          <div className="board-groups">
            {groups.map((group) => (
              <span key={group.id} className="badge">{group.name}</span>
            ))}
          </div>
        ) : null}

        <div className="board-tags">
          {color.tags.map((tag) => (
            <span className="tag-chip" key={tag}>
              {tag}
              <button
                onClick={() => commit({ tags: color.tags.filter((item) => item !== tag) })}
                aria-label={`移除标签 ${tag}`}
              >
                ×
              </button>
            </span>
          ))}
          <input
            className="tag-input"
            value={tagDraft}
            onChange={(event) => setTagDraft(event.target.value)}
            onBlur={addTag}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                addTag();
              }
            }}
            placeholder="+ 标签"
            maxLength={10}
            aria-label="添加标签"
          />
        </div>

        {!compact ? (
          <>
            <button
              className="link-btn board-note-toggle"
              onClick={() => setNoteOpen((value) => !value)}
            >
              {noteOpen ? '收起备注' : color.note ? '查看备注' : '+ 备注'}
            </button>
            {noteOpen ? (
              <textarea
                className="textarea board-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                onBlur={() => commit({ note: note.trim() || undefined })}
                placeholder="用途、光线、材质说明…"
                maxLength={240}
              />
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

export default function BoardGrid({ selectedIds, onSelectionChange, filterIds, compact }: BoardGridProps) {
  const { board } = useApp();
  const visible = filterIds
    ? board.colors.filter((color) => filterIds.includes(color.id))
    : board.colors;

  if (!visible.length) {
    return (
      <div className="empty-state">
        {board.colors.length
          ? '当前色组还没有颜色。可在「自由色板」中把颜色加入该色组。'
          : '颜色清单还没有颜色。用吸管、框选、网格采样、混色或色阶加入第一组颜色。'}
      </div>
    );
  }

  const toggleSelection = (id: string) => {
    onSelectionChange(
      selectedIds.includes(id)
        ? selectedIds.filter((item) => item !== id)
        : [...selectedIds, id]
    );
  };

  return (
    <div className={`board-grid ${compact ? 'compact' : ''}`}>
      {visible.map((color, index) => (
        <ColorCard
          key={color.id}
          color={color}
          index={board.colors.findIndex((item) => item.id === color.id)}
          selected={selectedIds.includes(color.id)}
          onSelect={() => toggleSelection(color.id)}
          compact={compact}
        />
      ))}
    </div>
  );
}