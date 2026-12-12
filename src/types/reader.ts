export type ThemeId = 'graphite' | 'nord' | 'warm-night' | 'sepia';

export type PageColorMode = 'themed' | 'soft-dim' | 'original';

export type ReadingMode = 'original' | 'reader';

export type ReaderFontFamily = 'serif' | 'sans' | 'mono';

export type ReaderColumnWidth = 'narrow' | 'medium' | 'wide';

export type SidebarTab = 'outline' | 'search';

export interface ReaderPreferences {
  theme: ThemeId;
  pageColorMode: PageColorMode;
  smartCopy: boolean;
  readerFont: ReaderFontFamily;
  readerFontSize: number; // 15..24
  readerLineHeight: number; // 1.5..2.0
  readerColumnWidth: ReaderColumnWidth;
}

export interface ReadingProgress {
  docId: string;
  page: number;
  zoom: number;
  mode: ReadingMode;
  updatedAt: number;
}

export interface LibraryDocumentMeta {
  id: string;
  title: string;
  fileName: string;
  fileSize: number;
  pageCount: number;
  lastPage: number;
  lastOpenedAt: number;
  thumbnailDataUrl: string | null;
  isDemo?: boolean;
}

export interface OutlineNode {
  id: string;
  title: string;
  page: number | null;
  items: OutlineNode[];
}

export interface TextRunInput {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
  hasEOL: boolean;
}

export type ReflowBlockKind = 'heading1' | 'heading2' | 'paragraph' | 'list-item';

export interface ReflowBlock {
  id: string;
  page: number;
  kind: ReflowBlockKind;
  text: string;
}

export interface PageTextData {
  page: number;
  rawText: string;
  cleanText: string;
  blocks: ReflowBlock[];
}

export interface SearchMatch {
  id: string;
  page: number;
  matchIndexOnPage: number;
  snippetBefore: string;
  matchedText: string;
  snippetAfter: string;
}

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  shortDesc: string;
  isDark: boolean;
  bgHex: string;
  surfaceHex: string;
  fgHex: string;
  accentHex: string;
  /** CSS filter applied to PDF page canvas in 'themed' mode */
  canvasFilter: string;
  /** CSS mix-blend-mode applied to PDF canvas in 'themed' mode */
  canvasBlendMode: 'normal' | 'lighten' | 'multiply' | 'screen';
  /** Tinted page substrate behind canvas in 'themed' mode */
  paperBgHex: string;
}
