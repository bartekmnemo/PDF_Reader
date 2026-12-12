import type {
  DocumentAnnotations,
  LibraryDocumentMeta,
  ReaderPreferences,
  ReadingProgress,
} from '../types/reader';
import { DEFAULT_PREFERENCES } from './themes';

const PREFS_KEY = 'folio_preferences_v1';
const PROGRESS_KEY = 'folio_progress_v1';
const LIBRARY_KEY = 'folio_library_meta_v1';
const ANNOTATIONS_KEY = 'folio_annotations_v1';
const IDB_NAME = 'folio_pdf_store_v1';
const IDB_STORE = 'pdfs';
const MAX_STORED_DOCS = 12;

export function computeDocumentId(fileName: string, fileSize: number, lastModified: number): string {
  const raw = `${fileName}::${fileSize}::${lastModified}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `doc_${(hash >>> 0).toString(36)}_${fileSize.toString(36)}`;
}

export function loadPreferences(): ReaderPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<ReaderPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      readerFontSize: clampNumber(parsed.readerFontSize ?? DEFAULT_PREFERENCES.readerFontSize, 14, 28),
      readerLineHeight: clampNumber(parsed.readerLineHeight ?? DEFAULT_PREFERENCES.readerLineHeight, 1.4, 2.2),
      readerLetterSpacing: clampNumber(
        parsed.readerLetterSpacing ?? DEFAULT_PREFERENCES.readerLetterSpacing,
        -0.01,
        0.06
      ),
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs: ReaderPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadProgressMap(): Record<string, ReadingProgress> {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, ReadingProgress>;
  } catch {
    return {};
  }
}

export function getDocumentProgress(docId: string): ReadingProgress | null {
  const map = loadProgressMap();
  return map[docId] ?? null;
}

export function saveDocumentProgress(progress: ReadingProgress): void {
  try {
    const map = loadProgressMap();
    map[progress.docId] = progress;
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(map));

    // Keep library metadata lastPage in sync
    const docs = loadLibraryMeta();
    const idx = docs.findIndex((d) => d.id === progress.docId);
    if (idx !== -1) {
      docs[idx] = {
        ...docs[idx],
        lastPage: progress.page,
        lastOpenedAt: progress.updatedAt,
      };
      saveLibraryMeta(docs);
    }
  } catch {
    // Ignore quota issues
  }
}

export function loadLibraryMeta(): LibraryDocumentMeta[] {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LibraryDocumentMeta[];
    return Array.isArray(parsed) ? parsed.sort((a, b) => b.lastOpenedAt - a.lastOpenedAt) : [];
  } catch {
    return [];
  }
}

export function saveLibraryMeta(docs: LibraryDocumentMeta[]): void {
  try {
    const sorted = [...docs].sort((a, b) => b.lastOpenedAt - a.lastOpenedAt).slice(0, MAX_STORED_DOCS);
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(sorted));
  } catch {
    // Ignore quota issues
  }
}

function openPdfDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function savePdfBinary(docId: string, data: Uint8Array): Promise<boolean> {
  const db = await openPdfDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const copy = new Uint8Array(data.byteLength);
      copy.set(data);
      tx.objectStore(IDB_STORE).put(copy.buffer, docId);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function loadPdfBinary(docId: string): Promise<Uint8Array | null> {
  const db = await openPdfDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(docId);
      req.onsuccess = () => {
        db.close();
        const result = req.result;
        if (result instanceof ArrayBuffer) {
          resolve(new Uint8Array(result));
        } else if (result instanceof Uint8Array) {
          resolve(result);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function deletePdfBinary(docId: string): Promise<void> {
  const db = await openPdfDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(docId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function upsertLibraryDocument(meta: LibraryDocumentMeta, binary: Uint8Array): Promise<LibraryDocumentMeta[]> {
  const current = loadLibraryMeta();
  const filtered = current.filter((d) => d.id !== meta.id);
  const next = [meta, ...filtered];
  const trimmed = next.slice(0, MAX_STORED_DOCS);
  const evicted = next.slice(MAX_STORED_DOCS);

  saveLibraryMeta(trimmed);
  await savePdfBinary(meta.id, binary);

  for (const oldDoc of evicted) {
    await deletePdfBinary(oldDoc.id);
  }
  return trimmed;
}

export async function removeLibraryDocument(docId: string): Promise<LibraryDocumentMeta[]> {
  const next = loadLibraryMeta().filter((d) => d.id !== docId);
  saveLibraryMeta(next);
  await deletePdfBinary(docId);
  try {
    const progress = loadProgressMap();
    delete progress[docId];
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // ignore
  }
  return next;
}

export async function clearAllLocalLibrary(): Promise<void> {
  const docs = loadLibraryMeta();
  saveLibraryMeta([]);
  try {
    localStorage.removeItem(PROGRESS_KEY);
  } catch {
    // ignore
  }
  for (const doc of docs) {
    await deletePdfBinary(doc.id);
  }
}

export function loadDocumentAnnotations(docId: string): DocumentAnnotations {
  try {
    const raw = localStorage.getItem(ANNOTATIONS_KEY);
    if (!raw) return { bookmarks: [], highlights: [] };
    const map = JSON.parse(raw) as Record<string, DocumentAnnotations>;
    const entry = map[docId];
    if (!entry) return { bookmarks: [], highlights: [] };
    return {
      bookmarks: Array.isArray(entry.bookmarks) ? entry.bookmarks : [],
      highlights: Array.isArray(entry.highlights) ? entry.highlights : [],
    };
  } catch {
    return { bookmarks: [], highlights: [] };
  }
}

export function saveDocumentAnnotations(docId: string, annotations: DocumentAnnotations): void {
  try {
    const raw = localStorage.getItem(ANNOTATIONS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, DocumentAnnotations>) : {};
    map[docId] = annotations;
    localStorage.setItem(ANNOTATIONS_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
}

function clampNumber(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}
