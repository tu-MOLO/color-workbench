import { useEffect, useState } from 'react';
import { useApp } from '../store';
import type { PaletteRole } from '../lib/types';
import { HARMONY_LABELS, PALETTE_ROLES, ROLE_LABELS } from '../lib/types';
import { contrastHex } from '../lib/contrast';
import { describeColorError } from '../lib/color';
import { savePalette } from '../lib/storage';
import { CopyButton } from './ui';

const inkOn = (hex: string) => (contrastHex(hex, '#000000') >= contrastHex(hex, '#FFFFFF') ? '#0A0A0A' : '#FFFFFF');

export default function PalettePanel() {
  const {
    palette,
    activeRole,
    setActiveRole,
    paletteOptions,
    updateRole,
    setPrimaryColor,
    commitPalette,
    applyPalette,
    renamePalette,
    generateOptions,
    addFavorite,
    toast
  } = useApp();
  const [nameDraft, setNameDraft] = useState(palette.name);
  const [editingName, setEditingName] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [locked, setLocked] = useState<PaletteRole[]>(palette.meta?.lockedRoles ?? []);
  const [roleDraft, setRoleDraft] = useState(() => palette.roles[activeRole]);
  const [roleError, setRoleError] = useState<string | null>(null);

  useEffect(() => {
    setNameDraft(palette.name);
  }, [palette.name]);

  useEffect(() => {
    setRoleDraft(palette.roles[activeRole]);
    setRoleError(null);
  }, [activeRole, palette.roles[activeRole]]);

  useEffect(() => {
    setLocked(palette.meta?.lockedRoles ?? []);
  }, [palette.id]);

  const toggleLock = (role: PaletteRole) => {
    const next = locked.includes(role) ? locked.filter((item) => item !== role) : [...locked, role];
    setLocked(next);
    commitPalette({
      ...palette,
      updatedAt: Date.now(),
      meta: { ...palette.meta, lockedRoles: next }
    });
  };

  const setActiveRoleColor = (hex: string) => {
    if (activeRole === 'primary') setPrimaryColor(hex);
    else updateRole(activeRole, hex);
  };

  const options = showAll ? paletteOptions : paletteOptions.slice(0, 4);
  const textRatio = contrastHex(palette.roles.text, palette.roles.background);
  const primaryRatio = contrastHex(palette.roles.primary, palette.roles.background);

  const commitName = () => {
    renamePalette(nameDraft);
    setEditingName(false);
    toast('方案名称已更新', 'success');
  };

  const handleGenerate = (count: number) => {
    generateOptions(count, locked);
    setShowAll(count > 4);
    toast(
      `已基于主色 ${palette.roles.primary} 生成 ${count} 套候选${locked.length ? `，锁定 ${locked.length} 个角色` : ''}`,
      'success'
    );
  };

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h3 className="card-title">智能配色方案</h3>
          <p className="card-sub">
            当前方案：{palette.name} · 主色 {palette.roles.primary} · 修复与取色都会实时写入这里
          </p>
        </div>
        <div className="flex wrap">
          <button className="btn btn-sm" onClick={() => handleGenerate(4)}>重新生成 4 套</button>
          <button className="btn btn-sm" onClick={() => handleGenerate(6)}>重新生成 6 套</button>
        </div>
      </div>

      <div className="palette-hero">
        <div
          className="palette-hero-main"
          style={{ background: palette.roles.primary, color: inkOn(palette.roles.primary) }}
        >
          <div>
            {editingName ? (
              <input
                className="input"
                autoFocus
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                onBlur={commitName}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') commitName();
                  if (event.key === 'Escape') {
                    setNameDraft(palette.name);
                    setEditingName(false);
                  }
                }}
                style={{ maxWidth: 320, background: 'rgba(255,255,255,0.16)', borderColor: 'rgba(255,255,255,0.3)', color: 'inherit' }}
              />
            ) : (
              <button
                className="hero-title"
                onClick={() => setEditingName(true)}
                title="点击重命名"
                style={{ background: 'transparent', border: 0, color: 'inherit', padding: 0, textAlign: 'left' }}
              >
                {palette.name}
              </button>
            )}
            <div className="hero-meta" style={{ marginTop: 6 }}>
              {HARMONY_LABELS[palette.harmony]} · 主色 {palette.roles.primary} · 文字/背景 {textRatio.toFixed(2)}:1
            </div>
          </div>
          <div className="flex wrap">
            <CopyButton text={palette.roles.primary} label="复制主色" style={{ color: 'inherit', borderColor: 'rgba(255,255,255,0.26)' }} />
            <button
              className="btn btn-sm"
              style={{ background: 'rgba(255,255,255,0.16)', borderColor: 'rgba(255,255,255,0.28)', color: 'inherit' }}
              onClick={() => { void addFavorite(); }}
            >
              收藏方案
            </button>
            <button
              className="btn btn-sm"
              style={{ background: 'rgba(255,255,255,0.16)', borderColor: 'rgba(255,255,255,0.28)', color: 'inherit' }}
              onClick={async () => {
                await savePalette(palette);
                toast('方案已保存到本地', 'success');
              }}
            >
              本地保存
            </button>
          </div>
        </div>
        <div
          className="palette-hero-side"
          style={{ background: palette.roles.background, color: palette.roles.text }}
        >
          <div style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', opacity: 0.6 }}>实时预览</div>
          <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.25 }}>让每一种颜色都有依据</div>
          <div style={{ fontSize: 11, opacity: 0.72, lineHeight: 1.55 }}>
            文字与背景对比度 {textRatio.toFixed(2)}:1，主色 {primaryRatio.toFixed(2)}:1。
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
            <span
              style={{
                background: palette.roles.primary,
                color: inkOn(palette.roles.primary),
                padding: '6px 11px',
                borderRadius: 6,
                fontSize: 11,
                fontWeight: 600
              }}
            >
              主要操作
            </span>
            <span
              style={{
                background: palette.roles.surface,
                color: palette.roles.text,
                padding: '6px 11px',
                borderRadius: 6,
                fontSize: 11,
                border: `1px solid ${palette.roles.text}22`
              }}
            >
              次要操作
            </span>
          </div>
        </div>
      </div>

      <div className="palette-bar mt-12">
        {PALETTE_ROLES.map((role) => (
          <div key={role} style={{ background: palette.roles[role] }} title={`${ROLE_LABELS[role]} ${palette.roles[role]}`} />
        ))}
      </div>

      <div className="role-grid mt-12">
        {PALETTE_ROLES.map((role) => (
          <button
            key={role}
            className={`role-cell ${activeRole === role ? 'selected' : ''}`}
            onClick={() => setActiveRole(role)}
            title={`编辑 ${ROLE_LABELS[role]}`}
          >
            <span className="role-color" style={{ background: palette.roles[role], display: 'block' }} />
            <span className="role-body">
              <span className="role-name">{ROLE_LABELS[role]}</span>
              <span className="role-hex">{palette.roles[role]}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="flex wrap mt-8">
        <span className="field-label">锁定角色</span>
        {PALETTE_ROLES.map((role) => {
          const active = locked.includes(role);
          return (
            <button
              key={role}
              className={`badge ${active ? 'ok' : ''}`}
              onClick={() => toggleLock(role)}
              title={active ? `取消锁定${ROLE_LABELS[role]}` : `锁定${ROLE_LABELS[role]}，重新生成时保持不变`}
              style={{ cursor: 'pointer', fontFamily: 'var(--sans)' }}
            >
              {active ? '◉' : '○'} {ROLE_LABELS[role]}
            </button>
          );
        })}
        <span className="tiny faint">
          {locked.length ? '锁定的角色在重新生成时保持当前色值' : '点击可锁定角色，避免重新生成时被替换'}
        </span>
      </div>

      <div className="flex between wrap mt-12" style={{ padding: '10px 12px', border: '1px solid var(--line)', borderRadius: 10, background: 'var(--bg-soft)' }}>
        <div className="flex">
          <span className="field-label">编辑角色</span>
          <strong style={{ fontSize: 12 }}>{ROLE_LABELS[activeRole]}</strong>
          <span className="tiny faint">修改会立即影响审查、渐变、图表与导出</span>
        </div>
        <div className="flex wrap">
          <input
            type="color"
            aria-label={`修改${ROLE_LABELS[activeRole]}颜色`}
            value={palette.roles[activeRole]}
            onChange={(event) => setActiveRoleColor(event.target.value.toUpperCase())}
            style={{ width: 34, height: 30, border: '1px solid var(--line)', borderRadius: 7, background: 'transparent', padding: 2 }}
          />
          <input
            className={`input mono ${roleError ? 'invalid' : ''}`}
            aria-label={`${ROLE_LABELS[activeRole]} HEX 色值`}
            aria-invalid={roleError ? true : undefined}
            value={roleDraft}
            onChange={(event) => {
              const value = event.target.value;
              setRoleDraft(value);
              if (/^#[0-9A-Fa-f]{6}$/.test(value)) {
                setRoleError(null);
                setActiveRoleColor(value.toUpperCase());
              } else {
                setRoleError(value.trim() ? describeColorError(value) : null);
              }
            }}
            onBlur={() => {
              setRoleDraft(palette.roles[activeRole]);
              setRoleError(null);
            }}
            spellCheck={false}
            autoComplete="off"
            style={{ width: 100 }}
          />
          {roleError ? <span className="form-error" style={{ maxWidth: 220, lineHeight: 1.3 }}>{roleError}</span> : null}
        </div>
      </div>

      <div className="section-divider">和谐方案候选 · 自动生成 · 基于 {options[0]?.sourceColor ?? palette.roles.primary}</div>
      <div className="option-list">
        {options.map((option) => {
          const optionText = contrastHex(option.roles.text, option.roles.background);
          const optionPrimary = contrastHex(option.roles.primary, option.roles.background);
          return (
            <button
              key={option.id}
              className="option-card"
              onClick={() => {
                applyPalette(option, 'candidate');
                toast(`已应用「${option.name}」为当前方案`, 'success');
              }}
            >
              <div className="option-name">
                <span>{option.name}</span>
                <span className={`badge ${optionText >= 4.5 ? 'ok' : 'warn'}`}>{optionText.toFixed(1)}:1</span>
              </div>
              <div className="option-strip">
                {PALETTE_ROLES.map((role) => (
                  <i key={role} style={{ background: option.roles[role] }} title={`${ROLE_LABELS[role]} ${option.roles[role]}`} />
                ))}
              </div>
              <div className="tiny faint mt-8">
                {HARMONY_LABELS[option.harmony]} · 主色对背景 {optionPrimary.toFixed(2)}:1
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}