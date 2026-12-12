export type ThemeId = 'graphite' | 'nord' | 'warm-night' | 'sepia';

export type PageColorMode = 'themed' | 'soft-dim' | 'original';

export type ReadingMode = 'original' | 'reader';

export type PageLayoutMode = 'single' | 'spread';

export type ReaderFontFamily = 'serif' | 'lora' | 'sans' | 'atkinson' | 'mono';

export type ReaderColumnWidth = 'narrow' | 'medium' | 'wide' | 'full';

export type ReaderTextAlign = 'left' | 'justify';

export type ReaderFontWeight = 400 | 500 | 600;

export type ReaderParagraphSpacing = 'compact' | 'normal' | 'relaxed';

export type SidebarTab = 'outline' | 'search' | 'notes';

export type HighlightColor = 'amber' | 'mint' | 'sky' | 'rose';

export interface ReaderPreferences {
  theme: ThemeId;
  pageColorMode: PageColorMode;
  pageLayout: PageLayoutMode;
  cropMargins: boolean;
  smartCopy: boolean;
  readerFont: ReaderFontFamily;
  readerFontSize: number; // 14..28
  readerLineHeight: number; // 1.4..2.2
  readerLetterSpacing: number; // -0.01..0.06 (em)
  readerFontWeight: ReaderFontWeight;
  readerTextAlign: ReaderTextAlign;
  readerParagraphSpacing: ReaderParagraphSpacing;
  readerColumnWidth: ReaderColumnWidth;
}

export interface PageBookmark {
  id: string;
  page: number;
  label: string;
  createdAt: number;
}

export interface TextHighlight {
  id: string;
  page: number;
  text: string;
  note: string;
  color: HighlightColor;
  createdAt: number;
}

export interface DocumentAnnotations {
  bookmarks: PageBookmark[];
  highlights: TextHighlight[];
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
