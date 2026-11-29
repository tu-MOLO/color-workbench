import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react';
import type {
  AppMode,
  BoardColorSource,
  CvdType,
  FavoriteItem,
  PaintingBoard,
  Palette,
  PaletteRole,
  PaletteSource,
  BoardColor,
  Scheme,
  StagingColor,
  ThemeMode
} from './lib/types';
import {
  addColors,
  boardFingerprint,
  createBoard,
  pushBoardVersion,
  removeBoardVersion as removeBoardVersionRecord,
  renameBoard as renameBoardRecord,
  restoreBoardVersion as restoreBoardVersionRecord,
  type BoardColorInput
} from './lib/board';
import { SCHEME_ROLE_ORDER } from './lib/scheme';
import { buildRoles, generatePaletteOptions, makePalette } from './lib/harmony';
import { fileToBitmap } from './lib/extract';
import { normalizeHex } from './lib/color';
import {
  fingerprintOf,
  findFavoriteByFingerprint,
  isMemoryMode,
  listBoards,
  listFavorites,
  loadActiveBoard,
  loadActivePalette,
  loadActiveSchemeId,
  loadIaMode,
  loadSchemes,
  loadSettings,
  loadStaging,
  removeBoard as removeBoardRecord,
  removeFavorite as removeFavoriteRecord,
  saveActiveBoard,
  saveActivePalette,
  saveActiveSchemeId,
  saveBoard,
  saveFavorite,
  saveIaMode,
  saveSchemes,
  saveSettings,
  saveStaging,
  type IaMode
} from './lib/storage';

export type { IaMode };

export const DESIGN_TABS = ['workbench', 'charts', 'gradient', 'wheel', 'favorites', 'calendar', 'settings'];
export const PAINTING_TABS = ['scheme', 'pick', 'palette', 'library', 'settings'];
export const PAINTING_HIDDEN_TABS: string[] = [];
/** 素材库空间：不属于设计/绘画模式，只由 activeTab 表达。 */
export const LIBRARY_TABS = ['swatches', 'palettes', 'transfer'];

const LEGACY_PAINTING_TAB_MAP: Record<string, string> = {
  paint: 'pick',
  board: 'palette',
  mixer: 'palette',
  tools: 'scheme',
  'board-favorites': 'library',
  diary: 'library',
  mood: 'scheme'
};

const SCHEME_LIMIT = 50;

/** 取色页交给方案页的一次性意图；消费即失效，不写色板、不落存储。 */
export interface SchemeSeed {
  id: string;
  baseHex: string;
  extracted: string[];
  label: string;
  createdAt: number;
}

function resolvePaintingTab(tab?: string): string {
  if (!tab) return 'scheme';
  const mapped = LEGACY_PAINTING_TAB_MAP[tab];
  if (mapped) return mapped;
  return PAINTING_TABS.includes(tab) ? tab : 'scheme';
}

export interface ToastItem {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'error';
}

export interface StagingInput {
  hex: string;
  name?: string;
  tags?: string[];
  locked?: boolean;
  source?: BoardColorSource;
}

export interface LibraryColorInput {
  hex: string;
  name?: string;
  tags?: string[];
}

interface AppContextValue {
  selectedColor: string;
  activeRole: PaletteRole;
  theme: ThemeMode;
  appMode: AppMode;
  palette: Palette;
  paletteOptions: Palette[];
  board: PaintingBoard;
  boards: PaintingBoard[];
  staging: StagingColor[];
  schemes: Scheme[];
  activeScheme: Scheme | null;
  schemeDirty: boolean;
  schemeSeed: SchemeSeed | null;
  iaMode: IaMode;
  sidebarCollapsed: boolean;
  focusColorId: string | null;
  bitmap: ImageBitmap | null;
  imageUrl: string | null;
  imageName: string | null;
  cvdType: CvdType;
  activeTab: string;
  favorites: FavoriteItem[];
  toasts: ToastItem[];
  memoryMode: boolean;
  selectColor: (hex: string) => void;
  setActiveRole: (role: PaletteRole) => void;
  setTheme: (mode: ThemeMode) => void;
  setAppMode: (mode: AppMode) => void;
  applyPalette: (palette: Palette, source?: PaletteSource) => void;
  updateRole: (role: PaletteRole, hex: string) => void;
  setPrimaryColor: (hex: string, rebuild?: boolean) => void;
  renamePalette: (name: string) => void;
  commitPalette: (palette: Palette) => void;
  generateOptions: (count?: number, lockedRoles?: PaletteRole[]) => Palette[];
  commitBoard: (board: PaintingBoard) => void;
  renameBoard: (name: string) => void;
  createNewBoard: (name?: string) => PaintingBoard;
  switchBoard: (id: string) => Promise<void>;
  deleteBoard: (id: string) => Promise<void>;
  reloadBoards: () => Promise<void>;
  saveBoardVersion: (name?: string) => void;
  restoreBoardVersion: (id: string) => void;
  deleteBoardVersion: (id: string) => void;
  addStaging: (inputs: StagingInput[]) => void;
  renameStaging: (id: string, name: string) => void;
  removeStaging: (ids: string[]) => void;
  clearStaging: () => void;
  commitStaging: (ids: string[], groupId?: string) => number;
  applyScheme: (scheme: Scheme) => { added: number; skipped: number };
  addLibraryColors: (inputs: LibraryColorInput[]) => { added: number; skipped: number };
  applyLibraryPalette: (input: {
    name: string;
    colors: Array<{ hex: string; name: string }>;
  }) => Scheme | null;
  syncBoardToScheme: (scheme: Scheme) => void;
  saveScheme: (scheme: Scheme) => void;
  deleteScheme: (id: string) => void;
  setActiveScheme: (id: string) => void;
  setIaMode: (mode: IaMode) => void;
  setSidebarCollapsed: (next: boolean) => void;
  toggleSidebar: () => void;
  openColorInPalette: (id: string) => void;
  clearFocusColor: () => void;
  startSchemeFromColors: (colors: string[], label?: string) => void;
  consumeSchemeSeed: () => SchemeSeed | null;
  addBoardFavorite: (name?: string) => Promise<boolean>;
  applyBoardFavorite: (item: FavoriteItem) => void;
  loadImageFile: (file: File) => Promise<void>;
  clearImage: () => void;
  setCvdType: (type: CvdType) => void;
  setActiveTab: (tab: string) => void;
  toast: (message: string, tone?: ToastItem['tone']) => void;
  addFavorite: (name?: string) => Promise<boolean>;
  deleteFavorite: (id: string) => Promise<void>;
  reloadFavorites: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const INITIAL_COLOR = '#FF6B35';
const DEFAULT_BOARD_NAME = '我的绘画色板';

export function AppProvider({ children }: { children: ReactNode }) {
  const initialSettings = useMemo(() => loadSettings(), []);
  const [theme, setThemeState] = useState<ThemeMode>(initialSettings.theme);
  const [appMode, setAppModeState] = useState<AppMode>(initialSettings.appMode);
  const [activeRole, setActiveRole] = useState<PaletteRole>('primary');
  const [palette, setPalette] = useState<Palette>(() => {
    const saved = loadActivePalette();
    if (saved) {
      return { ...saved, meta: { ...saved.meta, source: saved.meta?.source ?? 'manual' } };
    }
    const generated = makePalette(INITIAL_COLOR, 'analogous');
    return { ...generated, name: '日落橙 · 类似色', meta: { ...generated.meta, source: 'default' } };
  });
  const selectedColor = palette.roles[activeRole];
  const [optionCount, setOptionCount] = useState(4);
  const [paletteOptions, setPaletteOptions] = useState<Palette[]>(() =>
    generatePaletteOptions(palette.roles.primary, 4, {
      lockedRoles: palette.meta?.lockedRoles ?? [],
      previous: palette.roles
    })
  );
  const lastPrimaryRef = useRef(palette.roles.primary);

  const [board, setBoard] = useState<PaintingBoard>(() => {
    const saved = loadActiveBoard();
    return saved ?? createBoard(DEFAULT_BOARD_NAME);
  });
  const [boards, setBoards] = useState<PaintingBoard[]>([]);
  const [staging, setStaging] = useState<StagingColor[]>(() => loadStaging<StagingColor>());
  const stagingSeq = useRef(0);

  const [schemes, setSchemes] = useState<Scheme[]>(() => loadSchemes());
  const [activeSchemeId, setActiveSchemeId] = useState<string | null>(() => {
    const stored = loadActiveSchemeId();
    return stored ?? null;
  });
  const [schemeSeed, setSchemeSeed] = useState<SchemeSeed | null>(null);
  const schemeSeedRef = useRef<SchemeSeed | null>(null);

  const [iaMode, setIaModeState] = useState<IaMode>(() => loadIaMode());
  const [sidebarCollapsed, setSidebarCollapsedState] = useState<boolean>(
    () =>
      initialSettings.sidebarCollapsed ??
      (typeof window === 'undefined' ? false : window.innerWidth <= 720)
  );
  const [focusColorId, setFocusColorId] = useState<string | null>(null);

  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string | null>(null);
  const [cvdType, setCvdType] = useState<CvdType>('deuteranopia');
  const [activeTab, setActiveTabState] = useState(
    initialSettings.appMode === 'painting'
      ? resolvePaintingTab(initialSettings.lastPaintingTab)
      : DESIGN_TABS.includes(initialSettings.lastTab)
        ? initialSettings.lastTab
        : 'workbench'
  );
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [memoryMode, setMemoryMode] = useState(false);
  const toastId = useRef(0);
  const objectUrl = useRef<string | null>(null);

  const activeScheme = useMemo<Scheme | null>(() => {
    if (!schemes.length) return null;
    return schemes.find((scheme) => scheme.id === activeSchemeId) ?? schemes[0];
  }, [schemes, activeSchemeId]);

  const schemeDirty = useMemo(() => {
    if (!activeScheme) return board.colors.length > 0;
    const covered = new Set(activeScheme.colors.map((color) => color.hex.toUpperCase()));
    return board.colors.some((color) => !covered.has(color.hex.toUpperCase()));
  }, [activeScheme, board.colors]);

  const toast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    toastId.current += 1;
    const id = toastId.current;
    setToasts((list) => [...list.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((list) => list.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const reloadFavorites = useCallback(async () => {
    try {
      setFavorites(await listFavorites());
      setMemoryMode(isMemoryMode());
    } catch {
      setMemoryMode(true);
    }
  }, []);

  const reloadBoards = useCallback(async () => {
    try {
      const list = await listBoards();
      if (!list.some((item) => item.id === board.id)) {
        await saveBoard(board);
        setBoards([board, ...list]);
      } else {
        setBoards(list.map((item) => (item.id === board.id ? board : item)));
      }
    } catch {
      setBoards([board]);
    }
  }, [board]);

  useEffect(() => {
    void reloadFavorites();
    void reloadBoards();
    return () => {
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    };
    // 首次挂载加载本地资料；后续 board 变化由独立持久化 effect 处理。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    saveStaging(staging);
  }, [staging]);

  useEffect(() => {
    if (!saveSchemes(schemes)) setMemoryMode(true);
  }, [schemes]);

  useEffect(() => {
    if (!saveActiveSchemeId(activeScheme?.id ?? null)) setMemoryMode(true);
  }, [activeScheme?.id]);

  const updateRole = useCallback((role: PaletteRole, hex: string) => {
    setPalette((current) => ({
      ...current,
      roles: { ...current.roles, [role]: hex.toUpperCase() },
      updatedAt: Date.now(),
      meta: { ...current.meta, manuallyEdited: true, source: 'manual' }
    }));
  }, []);

  const setPrimaryColor = useCallback((hex: string, rebuild = true) => {
    const primary = hex.toUpperCase();
    const lockedRoles = palette.meta?.lockedRoles ?? [];
    const harmony = palette.harmony === 'custom' ? 'analogous' : palette.harmony;
    const previous = { ...palette.roles, primary };
    const roles = rebuild
      ? buildRoles(primary, harmony, { lockedRoles, previous }).roles
      : { ...palette.roles, primary };

    setPalette({
      ...palette,
      roles,
      updatedAt: Date.now(),
      meta: { ...palette.meta, manuallyEdited: true, source: 'manual' }
    });
    setActiveRole('primary');

    if (rebuild) {
      lastPrimaryRef.current = primary;
      setPaletteOptions(
        generatePaletteOptions(primary, optionCount, {
          lockedRoles,
          previous: roles
        })
      );
    }
  }, [palette, optionCount]);

  const selectColor = useCallback((hex: string) => {
    if (activeRole === 'primary') setPrimaryColor(hex);
    else updateRole(activeRole, hex);
  }, [activeRole, setPrimaryColor, updateRole]);

  const applyPalette = useCallback((next: Palette, source: PaletteSource = 'manual') => {
    lastPrimaryRef.current = next.roles.primary;
    setPalette({
      ...next,
      updatedAt: Date.now(),
      meta: { ...next.meta, source }
    });
    if (source !== 'candidate') {
      setPaletteOptions(
        generatePaletteOptions(next.roles.primary, optionCount, {
          lockedRoles: next.meta?.lockedRoles ?? [],
          previous: next.roles
        })
      );
    }
    setActiveRole('primary');
  }, [optionCount]);

  const commitPalette = useCallback((next: Palette) => {
    setPalette(next);
  }, []);

  const renamePalette = useCallback((name: string) => {
    setPalette((current) => ({
      ...current,
      name: name.trim() || '未命名方案',
      updatedAt: Date.now()
    }));
  }, []);

  const generateOptions = useCallback(
    (count = optionCount, lockedRoles: PaletteRole[] = []) => {
      setOptionCount(count);
      const options = generatePaletteOptions(palette.roles.primary, count, {
        lockedRoles,
        previous: palette.roles
      });
      setPaletteOptions(options);
      return options;
    },
    [palette.roles, optionCount]
  );

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    saveSettings({ ...loadSettings(), theme: mode });
  }, []);

  const setActiveTab = useCallback((tab: string) => {
    setActiveTabState(tab);
    // 库 tab 不是模式的页面记录，写回会覆盖设计/绘画上次停留的页面。
    if (LIBRARY_TABS.includes(tab)) return;
    const current = loadSettings();
    saveSettings({
      ...current,
      appMode,
      lastTab: appMode === 'design' ? tab : current.lastTab,
      lastPaintingTab: appMode === 'painting' ? tab : current.lastPaintingTab
    });
  }, [appMode]);

  const setIaMode = useCallback((mode: IaMode) => {
    setIaModeState(mode);
    if (!saveIaMode(mode)) setMemoryMode(true);
  }, []);

  const setSidebarCollapsed = useCallback((next: boolean) => {
    setSidebarCollapsedState(next);
    saveSettings({ ...loadSettings(), sidebarCollapsed: next });
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed(!sidebarCollapsed);
  }, [sidebarCollapsed, setSidebarCollapsed]);

  const openColorInPalette = useCallback((id: string) => {
    setFocusColorId(id);
    setActiveTab('palette');
  }, [setActiveTab]);

  const clearFocusColor = useCallback(() => setFocusColorId(null), []);

  const startSchemeFromColors = useCallback((colors: string[], label?: string) => {
    const seen = new Set<string>();
    const normalized: string[] = [];
    for (const raw of colors) {
      const hex = normalizeHex(raw);
      if (!hex) continue;
      const upper = hex.toUpperCase();
      if (seen.has(upper)) continue;
      seen.add(upper);
      normalized.push(upper);
      if (normalized.length >= 12) break;
    }
    if (!normalized.length) return;
    const seed: SchemeSeed = {
      id: `seed-${Date.now()}`,
      baseHex: normalized[0],
      extracted: normalized,
      label: label?.trim() || '参考取色',
      createdAt: Date.now()
    };
    // ref 与 state 各持一份：consumeSchemeSeed 需要同步返回并立即失效。
    schemeSeedRef.current = seed;
    setSchemeSeed(seed);
    setActiveTab('scheme');
  }, [setActiveTab]);

  const consumeSchemeSeed = useCallback((): SchemeSeed | null => {
    const seed = schemeSeedRef.current;
    schemeSeedRef.current = null;
    setSchemeSeed(null);
    return seed;
  }, []);

  const setAppMode = useCallback((mode: AppMode) => {
    const current = loadSettings();
    const nextTab =
      mode === 'painting'
        ? resolvePaintingTab(current.lastPaintingTab)
        : DESIGN_TABS.includes(current.lastTab)
          ? current.lastTab
          : 'workbench';
    setAppModeState(mode);
    setActiveTabState(nextTab);
    saveSettings({
      ...current,
      appMode: mode,
      lastTab: mode === 'design' ? nextTab : current.lastTab,
      lastPaintingTab: mode === 'painting' ? nextTab : current.lastPaintingTab
    });
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved =
        theme === 'system' ? (media.matches ? 'dark' : 'light') : theme;
      document.documentElement.dataset.theme = resolved;
      document.documentElement.style.colorScheme = resolved;
    };
    apply();
    if (theme === 'system') {
      media.addEventListener('change', apply);
      return () => media.removeEventListener('change', apply);
    }
  }, [theme]);

  useEffect(() => {
    if (lastPrimaryRef.current === palette.roles.primary && paletteOptions.length === optionCount) return;
    lastPrimaryRef.current = palette.roles.primary;
    const timer = window.setTimeout(() => {
      setPaletteOptions(
        generatePaletteOptions(palette.roles.primary, optionCount, {
          lockedRoles: palette.meta?.lockedRoles ?? [],
          previous: palette.roles
        })
      );
    }, 220);
    return () => window.clearTimeout(timer);
  }, [palette.roles.primary, palette.roles, palette.meta?.lockedRoles, optionCount, paletteOptions.length]);

  useEffect(() => {
    const timer = window.setTimeout(() => saveActivePalette(palette), 250);
    return () => window.clearTimeout(timer);
  }, [palette]);

  useEffect(() => {
    saveActiveBoard(board);
    const timer = window.setTimeout(() => {
      void saveBoard(board);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [board]);

  useEffect(() => {
    setBoards((list) => {
      if (!list.length) return list;
      return list.some((item) => item.id === board.id)
        ? list.map((item) => (item.id === board.id ? board : item))
        : [board, ...list];
    });
  }, [board]);

  const commitBoard = useCallback((next: PaintingBoard) => {
    setBoard({ ...next, updatedAt: Date.now() });
  }, []);

  const renameBoard = useCallback((name: string) => {
    setBoard((current) => renameBoardRecord(current, name));
    toast('色板名称已更新', 'success');
  }, [toast]);

  const createNewBoard = useCallback((name?: string) => {
    const next = createBoard(name?.trim() || `新色板 ${new Date().toLocaleDateString('zh-CN')}`);
    setBoard(next);
    setBoards((list) => [next, ...list]);
    void saveBoard(next);
    saveActiveBoard(next);
    toast(`已新建「${next.name}」`, 'success');
    return next;
  }, [toast]);

  const switchBoard = useCallback(async (id: string) => {
    try {
      const list = await listBoards();
      const target = list.find((item) => item.id === id) ?? boards.find((item) => item.id === id);
      if (!target) {
        toast('找不到该色板', 'error');
        return;
      }
      setBoard(target);
      saveActiveBoard(target);
      toast(`已切换到「${target.name}」`, 'success');
    } catch {
      toast('切换色板失败', 'error');
    }
  }, [boards, toast]);

  const deleteBoard = useCallback(async (id: string) => {
    await removeBoardRecord(id);
    const remaining = boards.filter((item) => item.id !== id);
    setBoards(remaining);
    if (board.id === id) {
      const next = createBoard(DEFAULT_BOARD_NAME);
      setBoard(next);
      setBoards([next, ...remaining]);
      saveActiveBoard(next);
      void saveBoard(next);
    }
    toast('色板已删除', 'success');
  }, [board.id, boards, toast]);

  const saveBoardVersion = useCallback((name?: string) => {
    setBoard((current) => pushBoardVersion(current, name));
    toast('已保存版本快照', 'success');
  }, [toast]);

  const restoreBoardVersion = useCallback((id: string) => {
    setBoard((current) => restoreBoardVersionRecord(current, id));
    toast('已恢复到该版本', 'success');
  }, [toast]);

  const deleteBoardVersion = useCallback((id: string) => {
    setBoard((current) => removeBoardVersionRecord(current, id));
    toast('版本快照已删除', 'success');
  }, [toast]);

  const addStaging = useCallback((inputs: StagingInput[]) => {
    setStaging((current) => {
      const next = current.slice();
      for (const input of inputs) {
        const hex = input.hex.toUpperCase();
        if (!/^#[0-9A-F]{6}$/.test(hex)) continue;
        if (next.some((item) => item.hex === hex)) continue;
        stagingSeq.current += 1;
        next.push({
          id: `stage-${Date.now()}-${stagingSeq.current}`,
          hex,
          name: input.name?.trim() || `取色 ${next.length + 1}`,
          tags: input.tags ?? [],
          locked: input.locked ?? false,
          source: input.source,
          createdAt: Date.now()
        });
      }
      return next;
    });
  }, []);

  const renameStaging = useCallback((id: string, name: string) => {
    setStaging((list) =>
      list.map((item) => (item.id === id ? { ...item, name: name.trim() || item.hex } : item))
    );
  }, []);

  const removeStaging = useCallback((ids: string[]) => {
    const target = new Set(ids);
    setStaging((list) => list.filter((item) => !target.has(item.id)));
  }, []);

  const clearStaging = useCallback(() => setStaging([]), []);

  const commitStaging = useCallback((ids: string[], groupId?: string) => {
    const items = staging.filter((item) => ids.includes(item.id));
    if (!items.length) return 0;
    const next = addColors(
      board,
      items.map((item) => ({
        hex: item.hex,
        name: item.name,
        tags: item.tags,
        locked: item.locked,
        source: item.source
      })),
      groupId
    );
    setBoard(next.board);
    const target = new Set(ids);
    setStaging((list) => list.filter((item) => !target.has(item.id)));
    toast(
      groupId
        ? `已把 ${items.length} 个颜色加入色板与色组`
        : `已把 ${items.length} 个颜色加入色板`,
      'success'
    );
    return items.length;
  }, [board, staging, toast]);

  const applyScheme = useCallback((scheme: Scheme) => {
    const existing = new Set(board.colors.map((color) => color.hex.toUpperCase()));
    const inputs: StagingInput[] = [];
    let skipped = 0;
    for (const color of scheme.colors) {
      const hex = color.hex.toUpperCase();
      if (existing.has(hex)) {
        skipped += 1;
        continue;
      }
      existing.add(hex);
      inputs.push({
        hex,
        name: color.name,
        tags: [color.role],
        locked: color.locked,
        source: color.source
      });
    }
    if (inputs.length) setBoard(addColors(board, inputs).board);
    setActiveSchemeId(scheme.id);
    if (!saveActiveSchemeId(scheme.id)) setMemoryMode(true);
    return { added: inputs.length, skipped };
  }, [board]);

  const syncBoardToScheme = useCallback((scheme: Scheme) => {
    setBoard((current) => {
      const previous = new Map(current.colors.map((color) => [color.id, color.createdAt]));
      const colors: BoardColor[] = scheme.colors.map((color) => ({
        id: color.id,
        hex: color.hex,
        name: color.name,
        tags: [color.role],
        locked: color.locked,
        source: color.source,
        createdAt: previous.get(color.id) ?? Date.now()
      }));
      const ids = new Set(colors.map((color) => color.id));
      return {
        ...current,
        colors,
        groups: current.groups.map((group) => ({
          ...group,
          colorIds: group.colorIds.filter((id) => ids.has(id))
        })),
        updatedAt: Date.now()
      };
    });
  }, []);

  const saveScheme = useCallback((scheme: Scheme) => {
    setSchemes((current) => {
      const exists = current.some((item) => item.id === scheme.id);
      let next = exists
        ? current.map((item) => (item.id === scheme.id ? scheme : item))
        : [scheme, ...current];
      if (next.length > SCHEME_LIMIT) {
        const oldest = next.reduce((min, item) => (item.createdAt < min.createdAt ? item : min), next[0]);
        next = next.filter((item) => item.id !== oldest.id);
      }
      return next;
    });
  }, []);

  const deleteScheme = useCallback((id: string) => {
    const next = schemes.filter((scheme) => scheme.id !== id);
    setSchemes(next);
    if (activeSchemeId === id) {
      const fallback = next[0]?.id ?? null;
      setActiveSchemeId(fallback);
      saveActiveSchemeId(fallback);
    }
  }, [schemes, activeSchemeId]);

  const setActiveScheme = useCallback((id: string) => {
    if (!schemes.some((scheme) => scheme.id === id)) return;
    setActiveSchemeId(id);
    if (!saveActiveSchemeId(id)) setMemoryMode(true);
  }, [schemes]);

  const addLibraryColors = useCallback(
    (inputs: LibraryColorInput[]) => {
      const existing = new Set(board.colors.map((color) => color.hex.toUpperCase()));
      const accepted: BoardColorInput[] = [];
      let skipped = 0;
      for (const input of inputs) {
        const hex = normalizeHex(input.hex)?.toUpperCase();
        if (!hex || existing.has(hex)) {
          skipped += 1;
          continue;
        }
        existing.add(hex);
        accepted.push({ hex, name: input.name?.trim() || hex, tags: input.tags ?? [] });
      }
      if (!accepted.length) return { added: 0, skipped };
      setBoard(addColors(board, accepted).board);
      return { added: accepted.length, skipped };
    },
    [board]
  );

  const applyLibraryPalette = useCallback(
    (input: { name: string; colors: Array<{ hex: string; name: string }> }) => {
      const valid: Array<{ hex: string; name: string }> = [];
      for (const color of input.colors) {
        const hex = normalizeHex(color.hex)?.toUpperCase();
        if (!hex) continue;
        valid.push({ hex, name: color.name.trim() || hex });
      }
      if (!valid.length) return null;

      const now = Date.now();
      const scheme: Scheme = {
        id: `lib-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: input.name.trim() || '库配色',
        baseHex: valid[0].hex,
        relation: 'custom',
        colors: valid.map((color, index) => ({
          id: `lib-color-${now.toString(36)}-${index}`,
          hex: color.hex,
          role: SCHEME_ROLE_ORDER[index % SCHEME_ROLE_ORDER.length],
          name: color.name,
          locked: false
        })),
        createdAt: now,
        updatedAt: now
      };

      saveScheme(scheme);
      // 新 id 尚不在 schemes state 中，setActiveScheme 的校验会失败，故直接写入。
      setActiveSchemeId(scheme.id);
      if (!saveActiveSchemeId(scheme.id)) setMemoryMode(true);
      setAppMode('painting');
      setActiveTab('scheme');
      return scheme;
    },
    [saveScheme, setAppMode, setActiveTab]
  );

  const loadImageFile = useCallback(async (file: File) => {
    if (!/^image\//.test(file.type)) throw new Error('请选择 PNG / JPEG / WebP 等图片文件');
    if (file.size > 20 * 1024 * 1024) throw new Error('图片超过 20MB，请压缩后重试');
    const nextBitmap = await fileToBitmap(file);
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    const url = URL.createObjectURL(file);
    objectUrl.current = url;
    setBitmap(nextBitmap);
    setImageUrl(url);
    setImageName(file.name);
  }, []);

  const clearImage = useCallback(() => {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
    setBitmap(null);
    setImageUrl(null);
    setImageName(null);
  }, []);

  const addFavorite = useCallback(
    async (name?: string) => {
      const colors = [palette.roles.background, palette.roles.surface, palette.roles.text, palette.roles.primary, palette.roles.accent];
      const fingerprint = fingerprintOf(colors);
      const existing = await findFavoriteByFingerprint(fingerprint);
      if (existing) {
        toast(`该配色已收藏（${existing.name}），未重复保存`, 'info');
        return false;
      }
      const now = Date.now();
      const item: FavoriteItem = {
        id: `fav-${now}-${Math.floor(Math.random() * 1000)}`,
        name: (name ?? palette.name).trim() || '未命名配色',
        colors,
        roles: { ...palette.roles },
        fingerprint,
        pinned: false,
        tags: [],
        kind: 'palette',
        createdAt: now,
        updatedAt: now
      };
      await saveFavorite(item);
      await reloadFavorites();
      toast('已加入收藏夹', 'success');
      return true;
    },
    [palette, reloadFavorites, toast]
  );

  const addBoardFavorite = useCallback(
    async (name?: string) => {
      if (!board.colors.length) {
        toast('色板还没有颜色，先取色或混色', 'info');
        return false;
      }
      const fingerprint = boardFingerprint(board);
      const existing = favorites.find(
        (item) => item.kind === 'board' && item.fingerprint === fingerprint
      );
      if (existing) {
        toast(`该色组已收藏（${existing.name}），未重复保存`, 'info');
        return false;
      }
      const now = Date.now();
      const item: FavoriteItem = {
        id: `fav-board-${now}-${Math.floor(Math.random() * 1000)}`,
        name: (name ?? board.name).trim() || '未命名色组',
        colors: board.colors.map((color) => color.hex),
        fingerprint,
        pinned: false,
        tags: [],
        kind: 'board',
        boardColors: board.colors.map((color) => ({ ...color })),
        boardGroups: board.groups.map((group) => ({ ...group, colorIds: [...group.colorIds] })),
        createdAt: now,
        updatedAt: now
      };
      await saveFavorite(item);
      await reloadFavorites();
      toast('已收藏为参考色组', 'success');
      return true;
    },
    [board, favorites, reloadFavorites, toast]
  );

  const applyBoardFavorite = useCallback((item: FavoriteItem) => {
    if (!item.boardColors?.length) {
      toast('该收藏没有色组数据', 'error');
      return;
    }
    const next = createBoard(item.name);
    next.colors = item.boardColors.map((color) => ({ ...color, id: color.id }));
    next.groups = (item.boardGroups ?? []).map((group) => ({
      ...group,
      colorIds: group.colorIds.filter((id) => next.colors.some((color) => color.id === id))
    }));
    setBoard(next);
    setBoards((list) => [next, ...list.filter((boardItem) => boardItem.id !== next.id)]);
    saveActiveBoard(next);
    void saveBoard(next);
    toast(`已载入参考色组「${item.name}」`, 'success');
  }, [toast]);

  const deleteFavorite = useCallback(
    async (id: string) => {
      await removeFavoriteRecord(id);
      await reloadFavorites();
      toast('已删除收藏', 'success');
    },
    [reloadFavorites, toast]
  );

  const value: AppContextValue = {
    selectedColor,
    activeRole,
    theme,
    appMode,
    palette,
    paletteOptions,
    board,
    boards,
    staging,
    schemes,
    activeScheme,
    schemeDirty,
    schemeSeed,
    iaMode,
    sidebarCollapsed,
    focusColorId,
    bitmap,
    imageUrl,
    imageName,
    cvdType,
    activeTab,
    favorites,
    toasts,
    memoryMode,
    selectColor,
    setActiveRole,
    setTheme,
    setAppMode,
    applyPalette,
    updateRole,
    setPrimaryColor,
    renamePalette,
    commitPalette,
    generateOptions,
    commitBoard,
    renameBoard,
    createNewBoard,
    switchBoard,
    deleteBoard,
    reloadBoards,
    saveBoardVersion,
    restoreBoardVersion,
    deleteBoardVersion,
    addStaging,
    renameStaging,
    removeStaging,
    clearStaging,
    commitStaging,
    applyScheme,
    addLibraryColors,
    applyLibraryPalette,
    syncBoardToScheme,
    saveScheme,
    deleteScheme,
    setActiveScheme,
    setIaMode,
    setSidebarCollapsed,
    toggleSidebar,
    openColorInPalette,
    clearFocusColor,
    startSchemeFromColors,
    consumeSchemeSeed,
    addBoardFavorite,
    applyBoardFavorite,
    loadImageFile,
    clearImage,
    setCvdType,
    setActiveTab,
    toast,
    addFavorite,
    deleteFavorite,
    reloadFavorites
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp 必须在 AppProvider 内使用');
  return context;
}