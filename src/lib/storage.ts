import type {
  AppMode,
  AppSettings,
  BackupFile,
  BoardColor,
  CalendarEntry,
  ColorGroup,
  FavoriteItem,
  PaintingBoard,
  Palette,
  PaletteRole,
  Scheme,
  SchemeColor,
  SchemeRole,
  StoredImage
} from './types';
import { hexToRgb } from './color';
import { makeThumbnail } from './extract';
import { HARMONY_LABELS } from './types';
import { SCHEME_ROLE_ORDER } from './scheme';

const DB_NAME = 'color-workbench';
const DB_VERSION = 2;
const SETTINGS_KEY = 'cw.settings';
const ACTIVE_PALETTE_KEY = 'cw.activePalette';
const ACTIVE_BOARD_KEY = 'cw.activeBoard';
const STAGING_KEY = 'cw.staging';
const SCHEMES_KEY = 'cw.schemes';
const ACTIVE_SCHEME_KEY = 'cw.activeSchemeId';


export type IaMode = 'minimal' | 'classic';

export type StoreName = 'palettes' | 'favorites' | 'calendar' | 'images' | 'boards' | 'kv';

let dbPromise: Promise<IDBDatabase | null> | null = null;
let memoryMode = false;
const memory = new Map<StoreName, Map<string, unknown>>();

for (const name of ['palettes', 'favorites', 'calendar', 'images', 'boards', 'kv'] as StoreName[]) {
  memory.set(name, new Map());
}

function memoryStore(name: StoreName): Map<string, unknown> {
  return memory.get(name)!;
}

export function isMemoryMode(): boolean {
  return memoryMode;
}

function initDB(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (!('indexedDB' in window)) {
        memoryMode = true;
        resolve(null);
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('palettes')) {
          db.createObjectStore('palettes', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('favorites')) {
          const store = db.createObjectStore('favorites', { keyPath: 'id' });
          store.createIndex('fingerprint', 'fingerprint', { unique: false });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
        if (!db.objectStoreNames.contains('calendar')) {
          const store = db.createObjectStore('calendar', { keyPath: 'id' });
          store.createIndex('date', 'date', { unique: false });
        }
        if (!db.objectStoreNames.contains('images')) {
          db.createObjectStore('images', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('boards')) {
          db.createObjectStore('boards', { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        memoryMode = true;
        resolve(null);
      };
      request.onblocked = () => {
        memoryMode = true;
        resolve(null);
      };
    } catch {
      memoryMode = true;
      resolve(null);
    }
  });
  return dbPromise;
}

async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await initDB();
  if (!db) return Array.from(memoryStore(store).values()) as T[];
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const request = tx.objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result as T[]);
    request.onerror = () => reject(request.error);
  });
}

async function getOne<T>(store: StoreName, key: string): Promise<T | undefined> {
  const db = await initDB();
  if (!db) return memoryStore(store).get(key) as T | undefined;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const request = tx.objectStore(store).get(key);
    request.onsuccess = () => resolve(request.result as T | undefined);
    request.onerror = () => reject(request.error);
  });
}

function normalizeStorageError(error: DOMException | null): Error {
  if (error?.name === 'QuotaExceededError') {
    return new Error('本地存储空间不足，请清理图片或导出备份后重试');
  }
  return new Error(error?.message || '本地存储写入失败');
}

async function putOne<T>(store: StoreName, value: T, key?: string): Promise<void> {
  const db = await initDB();
  if (!db) {
    const storeMap = memoryStore(store);
    const k = key ?? (value as { id?: string }).id ?? `k-${Date.now()}`;
    storeMap.set(k, value);
    return;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    if (key) tx.objectStore(store).put(value, key);
    else tx.objectStore(store).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(normalizeStorageError(tx.error));
    tx.onabort = () => reject(normalizeStorageError(tx.error));
  });
}

async function deleteOne(store: StoreName, key: string): Promise<void> {
  const db = await initDB();
  if (!db) {
    memoryStore(store).delete(key);
    return;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function clearStore(store: StoreName): Promise<void> {
  const db = await initDB();
  if (!db) {
    memoryStore(store).clear();
    return;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function fingerprintOf(colors: string[]): string {
  const str = colors.map((c) => c.toUpperCase()).join('|');
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export async function listPalettes(): Promise<Palette[]> {
  return (await getAll<Palette>('palettes')).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function savePalette(palette: Palette): Promise<void> {
  await putOne('palettes', palette);
}

export async function removePalette(id: string): Promise<void> {
  await deleteOne('palettes', id);
}

export async function listBoards(): Promise<PaintingBoard[]> {
  return (await getAll<PaintingBoard>('boards')).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveBoard(board: PaintingBoard): Promise<void> {
  await putOne('boards', board);
}

export async function removeBoard(id: string): Promise<void> {
  await deleteOne('boards', id);
}

export async function listFavorites(): Promise<FavoriteItem[]> {
  const items = await getAll<FavoriteItem>('favorites');
  return items.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
}

export async function findFavoriteByFingerprint(fingerprint: string): Promise<FavoriteItem | undefined> {
  const items = await getAll<FavoriteItem>('favorites');
  return items.find((item) => item.fingerprint === fingerprint);
}

export async function saveFavorite(item: FavoriteItem): Promise<void> {
  await putOne('favorites', item);
}

export async function removeFavorite(id: string): Promise<void> {
  await deleteOne('favorites', id);
}

export async function listCalendar(): Promise<CalendarEntry[]> {
  const items = await getAll<CalendarEntry>('calendar');
  return items.sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt);
}

export async function saveCalendarEntry(entry: CalendarEntry): Promise<void> {
  await putOne('calendar', entry);
}

export async function removeCalendarEntry(id: string): Promise<void> {
  await deleteOne('calendar', id);
}

export async function saveImage(image: StoredImage): Promise<void> {
  await ensureStorageCapacity(image.size);
  await putOne('images', image);
}

export async function getImage(id: string): Promise<StoredImage | undefined> {
  return getOne<StoredImage>('images', id);
}

export async function listImages(): Promise<StoredImage[]> {
  return getAll<StoredImage>('images');
}

export async function removeImage(id: string): Promise<void> {
  await deleteOne('images', id);
}

export function loadActivePalette(): Palette | null {
  try {
    const raw = localStorage.getItem(ACTIVE_PALETTE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Palette;
    return isValidPalette(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveActivePalette(palette: Palette): void {
  try {
    localStorage.setItem(ACTIVE_PALETTE_KEY, JSON.stringify(palette));
  } catch {
    /* localStorage may be disabled or full */
  }
}

export function loadActiveBoard(): PaintingBoard | null {
  try {
    const raw = localStorage.getItem(ACTIVE_BOARD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PaintingBoard;
    return sanitizeBoard(parsed) ?? null;
  } catch {
    return null;
  }
}

export function saveActiveBoard(board: PaintingBoard): void {
  try {
    localStorage.setItem(ACTIVE_BOARD_KEY, JSON.stringify(board));
  } catch {
    /* localStorage may be disabled or full */
  }
}

export function loadStaging<T>(): T[] {
  try {
    const raw = localStorage.getItem(STAGING_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function saveStaging(items: unknown[]): void {
  try {
    localStorage.setItem(STAGING_KEY, JSON.stringify(items));
  } catch {
    /* ignore */
  }
}

const HARMONY_KEYS = Object.keys(HARMONY_LABELS) as Array<Scheme['relation']>;

function sanitizeScheme(value: unknown): Scheme | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<Scheme>;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (!Array.isArray(raw.colors)) return null;
  const now = Date.now();
  const colors: SchemeColor[] = [];
  raw.colors.forEach((item, index) => {
    if (!item || typeof item !== 'object') return;
    const source = item as Partial<SchemeColor>;
    const hex = typeof source.hex === 'string' ? source.hex.toUpperCase() : '';
    if (!HEX_PATTERN.test(hex)) return;
    if (!SCHEME_ROLE_ORDER.includes(source.role as SchemeRole)) return;
    colors.push({
      id: typeof source.id === 'string' && source.id ? source.id : `scheme-color-${now}-${index}`,
      hex,
      role: source.role as SchemeRole,
      name: typeof source.name === 'string' && source.name.trim() ? source.name.slice(0, 60) : hex,
      locked: !!source.locked,
      source: source.source && typeof source.source === 'object' ? source.source : undefined
    });
  });
  if (!colors.length) return null;
  const baseHex = typeof raw.baseHex === 'string' ? raw.baseHex.toUpperCase() : '';
  return {
    id: raw.id,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.slice(0, 60) : '未命名方案',
    baseHex: HEX_PATTERN.test(baseHex) ? baseHex : colors[0].hex,
    relation: HARMONY_KEYS.includes(raw.relation as Scheme['relation'])
      ? (raw.relation as Scheme['relation'])
      : 'analogous',
    colors,
    note: typeof raw.note === 'string' ? raw.note.slice(0, 400) : undefined,
    createdAt: Number.isFinite(raw.createdAt) ? Number(raw.createdAt) : now,
    updatedAt: Number.isFinite(raw.updatedAt) ? Number(raw.updatedAt) : now
  };
}

export function loadSchemes(): Scheme[] {
  try {
    const raw = localStorage.getItem(SCHEMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeScheme)
      .filter((scheme): scheme is Scheme => scheme !== null);
  } catch {
    return [];
  }
}

/** 返回 false 表示 localStorage 不可写，调用方应转入内存模式。 */
export function saveSchemes(schemes: Scheme[]): boolean {
  try {
    localStorage.setItem(SCHEMES_KEY, JSON.stringify(schemes));
    return true;
  } catch {
    return false;
  }
}

export function loadActiveSchemeId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_SCHEME_KEY);
  } catch {
    return null;
  }
}

export function saveActiveSchemeId(id: string | null): boolean {
  try {
    if (id) localStorage.setItem(ACTIVE_SCHEME_KEY, id);
    else localStorage.removeItem(ACTIVE_SCHEME_KEY);
    return true;
  } catch {
    return false;
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        theme: parsed.theme ?? 'dark',
        lastTab: parsed.lastTab ?? 'workbench',
        lastPaintingTab: parsed.lastPaintingTab ?? 'scheme',
        appMode: parsed.appMode === 'painting' ? 'painting' : 'design',
        exportTemplate: parsed.exportTemplate ?? 'classic',
        schemaVersion: parsed.schemaVersion ?? 2,
        sidebarCollapsed:
          typeof parsed.sidebarCollapsed === 'boolean' ? parsed.sidebarCollapsed : undefined,
        lastLibraryTab:
          typeof parsed.lastLibraryTab === 'string' ? parsed.lastLibraryTab : undefined
      };
    }
  } catch {
    /* ignore */
  }
  return {
    theme: 'dark',
    lastTab: 'workbench',
    lastPaintingTab: 'scheme',
    appMode: 'design',
    exportTemplate: 'classic',
    schemaVersion: 2
  };
}

export function saveSettings(settings: AppSettings): void {
  let iaMode: unknown;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) iaMode = (JSON.parse(raw) as { iaMode?: unknown }).iaMode;
  } catch {
    iaMode = undefined;
  }
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...settings, iaMode }));
  } catch {
    /* storage may be full or disabled */
  }
}

export function loadIaMode(): IaMode {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return 'minimal';
    return (JSON.parse(raw) as { iaMode?: unknown }).iaMode === 'classic' ? 'classic' : 'minimal';
  } catch {
    return 'minimal';
  }
}

/** 返回 false 表示 localStorage 不可写，调用方应转入内存模式。 */
export function saveIaMode(mode: IaMode): boolean {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    const current = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...current, iaMode: mode }));
    return true;
  } catch {
    return false;
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function buildBackup(includeImages: boolean): Promise<BackupFile> {
  const [palettes, favorites, calendar, boards] = await Promise.all([
    listPalettes(),
    listFavorites(),
    listCalendar(),
    listBoards()
  ]);
  const backup: BackupFile = {
    app: 'color-workbench',
    version: 2,
    exportedAt: new Date().toISOString(),
    data: { palettes, favorites, calendar, boards, settings: loadSettings() }
  };
  if (includeImages) {
    const images = await listImages();
    backup.images = [];
    for (const image of images) {
      try {
        backup.images.push({ id: image.id, mime: image.mime, dataUrl: await blobToDataUrl(image.blob) });
      } catch {
        /* skip unreadable image */
      }
    }
  }
  return backup;
}

export function downloadBackup(backup: BackupFile, filename = `color-workbench-backup-${new Date().toISOString().slice(0, 10)}.json`): void {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const response = await fetch(dataUrl);
  return await response.blob();
}

function isValidPalette(value: unknown): value is Palette {
  if (!value || typeof value !== 'object') return false;
  const palette = value as Palette;
  if (!palette.id || !palette.roles) return false;
  const roles = palette.roles as unknown as Record<string, string>;
  return ['background', 'surface', 'text', 'primary', 'accent'].every((role) => {
    const hex = roles[role];
    return typeof hex === 'string' && !!hexToRgb(hex);
  });
}

const PALETTE_ROLE_KEYS: PaletteRole[] = ['background', 'surface', 'text', 'primary', 'accent'];
const HEX_PATTERN = /^#[0-9A-Fa-f]{6}$/;

function sanitizePaletteMeta(meta: unknown): Palette['meta'] | undefined {
  if (!meta || typeof meta !== 'object') return undefined;
  const source = meta as NonNullable<Palette['meta']>;
  const fixLog = Array.isArray(source.fixLog)
    ? source.fixLog
        .filter((entry) => entry && HEX_PATTERN.test(String(entry.before)) && HEX_PATTERN.test(String(entry.after)))
        .map((entry) => ({
          at: Number.isFinite(entry.at) ? entry.at : Date.now(),
          role: PALETTE_ROLE_KEYS.includes(entry.role) ? entry.role : 'text',
          label: String(entry.label ?? '').slice(0, 120),
          before: String(entry.before),
          after: String(entry.after),
          beforeRatio: Number.isFinite(entry.beforeRatio) ? entry.beforeRatio : 0,
          afterRatio: Number.isFinite(entry.afterRatio) ? entry.afterRatio : 0,
          deltaE: Number.isFinite(entry.deltaE) ? entry.deltaE : 0,
          hueShift: Number.isFinite(entry.hueShift) ? entry.hueShift : 0
        }))
    : undefined;
  const lockedRoles = Array.isArray(source.lockedRoles)
    ? source.lockedRoles.filter((role) => PALETTE_ROLE_KEYS.includes(role))
    : undefined;
  return { ...source, fixLog, lockedRoles };
}

export function sanitizeBoard(value: unknown): PaintingBoard | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<PaintingBoard>;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (!Array.isArray(raw.colors)) return null;
  const now = Date.now();
  const usedIds = new Set<string>();
  const colors: BoardColor[] = [];

  raw.colors.forEach((item, index) => {
    if (!item || typeof item !== 'object') return;
    const source = item as Partial<BoardColor>;
    const hex = typeof source.hex === 'string' ? source.hex : '';
    if (!HEX_PATTERN.test(hex)) return;
    let id = typeof source.id === 'string' && source.id ? source.id : `color-import-${now}-${index}`;
    if (usedIds.has(id)) id = `${id}-${index}`;
    usedIds.add(id);
    colors.push({
      id,
      hex: hex.toUpperCase(),
      name: typeof source.name === 'string' ? source.name.slice(0, 60) || hex.toUpperCase() : hex.toUpperCase(),
      tags: Array.isArray(source.tags)
        ? source.tags.filter((tag): tag is string => typeof tag === 'string').slice(0, 8)
        : [],
      note: typeof source.note === 'string' ? source.note.slice(0, 400) : undefined,
      locked: !!source.locked,
      source: source.source && typeof source.source === 'object' ? source.source : undefined,
      createdAt: Number.isFinite(source.createdAt) ? Number(source.createdAt) : now
    });
  });

  const groups: ColorGroup[] = Array.isArray(raw.groups)
    ? raw.groups
        .filter((group): group is ColorGroup => !!group && typeof group === 'object' && typeof group.id === 'string')
        .map((group, index) => ({
          id: group.id || `group-import-${now}-${index}`,
          name: typeof group.name === 'string' ? group.name.slice(0, 60) : `色组 ${index + 1}`,
          colorIds: Array.isArray(group.colorIds)
            ? Array.from(new Set(group.colorIds.filter((id): id is string => usedIds.has(id))))
            : []
        }))
    : [];

  const versions = Array.isArray(raw.versions)
    ? raw.versions
        .filter((version) => !!version && typeof version === 'object' && typeof version.id === 'string')
        .map((version, index) => {
          const snapshot = sanitizeBoard({
            id: version.id,
            name: version.name,
            colors: version.colors,
            groups: version.groups
          });
          if (!snapshot) return null;
          return {
            id: snapshot.id || `version-import-${now}-${index}`,
            name: snapshot.name,
            colors: snapshot.colors,
            groups: snapshot.groups,
            createdAt: Number.isFinite(version.createdAt) ? Number(version.createdAt) : now
          };
        })
        .filter((version): version is NonNullable<typeof version> => !!version)
    : [];

  return {
    id: raw.id,
    name: typeof raw.name === 'string' ? raw.name.slice(0, 60) || '未命名色板' : '未命名色板',
    colors,
    groups,
    versions,
    moodNote: typeof raw.moodNote === 'string' ? raw.moodNote.slice(0, 200) : undefined,
    createdAt: Number.isFinite(raw.createdAt) ? Number(raw.createdAt) : now,
    updatedAt: Number.isFinite(raw.updatedAt) ? Number(raw.updatedAt) : now
  };
}

export async function importBackupFile(
  file: File,
  strategy: 'merge' | 'overwrite' = 'merge'
): Promise<{ palettes: number; favorites: number; calendar: number; images: number; boards: number }> {
  const text = await file.text();
  let parsed: BackupFile;
  try {
    parsed = JSON.parse(text) as BackupFile;
  } catch {
    throw new Error('JSON 解析失败，文件可能已损坏');
  }
  if (
    parsed.app !== 'color-workbench' ||
    (parsed.version !== 1 && parsed.version !== 2) ||
    !parsed.data
  ) {
    throw new Error('备份格式或版本不兼容（支持 color-workbench v1 / v2）');
  }
  if (strategy === 'overwrite') {
    await Promise.all(
      ['palettes', 'favorites', 'calendar', 'images', 'boards'].map((store) =>
        clearStore(store as StoreName)
      )
    );
  }
  let palettes = 0, favorites = 0, calendar = 0, images = 0, boards = 0;
  for (const palette of parsed.data.palettes ?? []) {
    if (isValidPalette(palette)) {
      await savePalette({ ...palette, meta: sanitizePaletteMeta(palette.meta) });
      palettes++;
    }
  }
  for (const favorite of parsed.data.favorites ?? []) {
    const hasColors =
      Array.isArray(favorite.colors) && favorite.colors.every((c) => !!hexToRgb(c));
    const hasBoard = Array.isArray(favorite.boardColors) && favorite.boardColors.length > 0;
    if (favorite && (hasColors || hasBoard)) {
      await saveFavorite({
        ...favorite,
        fingerprint:
          favorite.fingerprint ||
          fingerprintOf(favorite.colors?.length ? favorite.colors : (favorite.boardColors ?? []).map((c) => c.hex))
      });
      favorites++;
    }
  }
  for (const entry of parsed.data.calendar ?? []) {
    if (entry && entry.date && Array.isArray(entry.colors)) {
      await saveCalendarEntry({
        ...entry,
        boardColors: Array.isArray(entry.boardColors)
          ? entry.boardColors.filter((c) => c && HEX_PATTERN.test(String(c.hex)))
          : undefined
      });
      calendar++;
    }
  }
  for (const board of parsed.data.boards ?? []) {
    const sanitized = sanitizeBoard(board);
    if (sanitized) {
      await saveBoard(sanitized);
      boards++;
    }
  }
  for (const image of parsed.images ?? []) {
    try {
      const blob = await dataUrlToBlob(image.dataUrl);
      const meta = await makeThumbnail(blob);
      await saveImage({
        id: image.id,
        blob,
        thumb: meta.thumb,
        width: meta.width,
        height: meta.height,
        mime: image.mime || blob.type,
        size: blob.size,
        createdAt: Date.now()
      });
      images++;
    } catch {
      /* skip broken image or insufficient quota */
    }
  }
  if (parsed.data.settings) saveSettings(parsed.data.settings);
  return { palettes, favorites, calendar, images, boards };
}

export async function clearAllData(): Promise<void> {
  await Promise.all(
    ['palettes', 'favorites', 'calendar', 'images', 'boards'].map((store) =>
      clearStore(store as StoreName)
    )
  );
  try {
    localStorage.removeItem(SETTINGS_KEY);
    localStorage.removeItem(ACTIVE_PALETTE_KEY);
    localStorage.removeItem(ACTIVE_BOARD_KEY);
    localStorage.removeItem(STAGING_KEY);
    localStorage.removeItem(SCHEMES_KEY);
    localStorage.removeItem(ACTIVE_SCHEME_KEY);

  } catch {
    /* ignore */
  }
}

export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  if (!navigator.storage?.estimate) return null;
  try {
    const estimate = await navigator.storage.estimate();
    return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 };
  } catch {
    return null;
  }
}
export async function ensureStorageCapacity(additionalBytes: number): Promise<void> {
  const estimate = await storageEstimate();
  if (!estimate || !estimate.quota) return;
  const available = estimate.quota - estimate.usage;
  const reserve = 5 * 1024 * 1024;
  if (available < additionalBytes + reserve) {
    throw new Error(
      `本地存储空间不足：剩余 ${(available / 1024 / 1024).toFixed(1)}MB，请清理图片或导出备份后重试`
    );
  }
}