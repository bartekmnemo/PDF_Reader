import React, { useEffect, useRef, useState } from 'react';
import {
  AlignJustify,
  AlignLeft,
  ArrowLeft,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Crop,
  Eye,
  FileText,
  Maximize2,
  Minus,
  PanelLeft,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Square,
} from 'lucide-react';
import type {
  PageColorMode,
  PageLayoutMode,
  ReaderColumnWidth,
  ReaderFontFamily,
  ReaderFontWeight,
  ReaderParagraphSpacing,
  ReaderPreferences,
  ReaderTextAlign,
  ReadingMode,
} from '../types/reader';
import { DEFAULT_PREFERENCES } from '../utils/themes';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeSwitcher } from './ThemeSwitcher';

interface ReaderToolbarProps {
  title: string;
  currentPage: number;
  totalPages: number;
  mode: ReadingMode;
  zoom: number;
  sidebarOpen: boolean;
  focusMode: boolean;
  toolbarVisible: boolean;
  isCurrentPageBookmarked: boolean;
  preferences: ReaderPreferences;
  onBackToLibrary: () => void;
  onToggleSidebar: () => void;
  onOpenSearch: () => void;
  onToggleBookmark: () => void;
  onToggleFocusMode: () => void;
  onModeChange: (mode: ReadingMode) => void;
  onPageChange: (page: number) => void;
  onZoomChange: (zoom: number) => void;
  onFitWidth: () => void;
  onPreferencesChange: (patch: Partial<ReaderPreferences>) => void;
}

const PAGE_COLOR_OPTIONS: { id: PageColorMode; label: string; hint: string }[] = [
  { id: 'themed', label: 'Dopasowany', hint: 'Kartka stapia się z motywem' },
  { id: 'soft-dim', label: 'Ochrona zdjęć', hint: 'Naturalne barwy, bez rażącej bieli' },
  { id: 'original', label: 'Oryginał', hint: 'Klasyczna biała kartka PDF' },
];

const READER_FONT_OPTIONS: { id: ReaderFontFamily; label: string; sampleFont: string }[] = [
  { id: 'serif', label: 'Source Serif', sampleFont: 'var(--font-serif)' },
  { id: 'lora', label: 'Lora', sampleFont: 'var(--font-lora)' },
  { id: 'sans', label: 'Plus Jakarta', sampleFont: 'var(--font-sans)' },
  { id: 'atkinson', label: 'Atkinson', sampleFont: 'var(--font-atkinson)' },
  { id: 'mono', label: 'JetBrains', sampleFont: 'var(--font-mono)' },
];

export const ReaderToolbar: React.FC<ReaderToolbarProps> = ({
  title,
  currentPage,
  totalPages,
  mode,
  zoom,
  sidebarOpen,
  focusMode,
  toolbarVisible,
  isCurrentPageBookmarked,
  preferences,
  onBackToLibrary,
  onToggleSidebar,
  onOpenSearch,
  onToggleBookmark,
  onToggleFocusMode,
  onModeChange,
  onPageChange,
  onZoomChange,
  onFitWidth,
  onPreferencesChange,
}) => {
  const [pageInput, setPageInput] = useState(String(currentPage));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  useEffect(() => {
    if (!settingsOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [settingsOpen]);

  const commitPageInput = () => {
    const parsed = parseInt(pageInput, 10);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= totalPages) {
      onPageChange(parsed);
    } else {
      setPageInput(String(currentPage));
    }
  };

  const resetReaderTypography = () => {
    onPreferencesChange({
      readerFont: DEFAULT_PREFERENCES.readerFont,
      readerFontSize: DEFAULT_PREFERENCES.readerFontSize,
      readerLineHeight: DEFAULT_PREFERENCES.readerLineHeight,
      readerLetterSpacing: DEFAULT_PREFERENCES.readerLetterSpacing,
      readerFontWeight: DEFAULT_PREFERENCES.readerFontWeight,
      readerTextAlign: DEFAULT_PREFERENCES.readerTextAlign,
      readerParagraphSpacing: DEFAULT_PREFERENCES.readerParagraphSpacing,
      readerColumnWidth: DEFAULT_PREFERENCES.readerColumnWidth,
    });
  };

  const isHiddenInFocus = focusMode && !toolbarVisible && !settingsOpen;

  return (
    <header
      data-focus-hidden={isHiddenInFocus ? 'true' : 'false'}
      className={`${
        focusMode ? 'fixed inset-x-0 top-0' : 'sticky top-0'
      } z-30 flex h-14 shrink-0 items-center justify-between gap-1 sm:gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-2 sm:px-4 transition-all duration-200 ${
        isHiddenInFocus
          ? '-translate-y-full opacity-0 pointer-events-none'
          : 'translate-y-0 opacity-100'
      }`}
    >
      {/* Left: Back, Sidebar Toggle, Document Title */}
      <div className="flex min-w-0 items-center gap-0.5 sm:gap-2">
        <button
          type="button"
          onClick={onBackToLibrary}
          aria-label="Wróć do biblioteki"
          className="inline-flex items-center gap-1.5 rounded-lg p-1.5 sm:px-2 sm:py-1.5 text-xs font-medium text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Biblioteka</span>
        </button>

        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarOpen ? 'Ukryj panel boczny' : 'Pokaż spis treści, wyszukiwanie i notatki'}
          aria-pressed={sidebarOpen}
          className={`rounded-lg p-1.5 sm:p-2 transition-colors shrink-0 cursor-pointer ${
            sidebarOpen
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]'
          }`}
        >
          <PanelLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <span
          title={title}
          className="hidden xl:block max-w-[220px] truncate text-xs font-semibold text-[var(--fg)]"
        >
          {title}
        </span>
      </div>

      {/* Center: Mode Switcher + Page Navigation + Zoom */}
      <div className="flex items-center gap-1 sm:gap-3">
        <div
          role="group"
          aria-label="Tryb czytania"
          className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-0.5"
        >
          <button
            type="button"
            aria-pressed={mode === 'original'}
            onClick={() => onModeChange('original')}
            className={`inline-flex items-center gap-1 sm:gap-1.5 rounded-md px-2 sm:px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'original'
                ? 'bg-[var(--surface)] text-[var(--fg)]'
                : 'text-[var(--muted)] hover:text-[var(--fg)]'
            }`}
          >
            <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">PDF</span>
            <span className="hidden sm:inline">Oryginał</span>
          </button>
          <button
            type="button"
            aria-pressed={mode === 'reader'}
            onClick={() => onModeChange('reader')}
            className={`inline-flex items-center gap-1 sm:gap-1.5 rounded-md px-2 sm:px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'reader'
                ? 'bg-[var(--surface)] text-[var(--fg)]'
                : 'text-[var(--muted)] hover:text-[var(--fg)]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Reader</span>
            <span className="hidden sm:inline">Reader View</span>
          </button>
        </div>

        {/* Page navigation */}
        <div className="flex items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            aria-label="Poprzednia strona"
            className="rounded-lg p-1 sm:p-1.5 text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-0.5 sm:gap-1 font-mono text-xs tabular-nums text-[var(--muted)]">
            <label htmlFor="folio-page-input" className="sr-only">
              Numer strony
            </label>
            <input
              id="folio-page-input"
              type="text"
              inputMode="numeric"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={commitPageInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  commitPageInput();
                  (e.target as HTMLInputElement).blur();
                }
              }}
              className="w-8 sm:w-10 rounded-md border border-[var(--border)] bg-[var(--bg)] py-1 text-center text-xs text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
            />
            <span className="whitespace-nowrap">/{totalPages}</span>
          </div>

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            aria-label="Następna strona"
            className="rounded-lg p-1 sm:p-1.5 text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Zoom controls (Original PDF mode, desktop) */}
        {mode === 'original' && (
          <div className="hidden lg:flex items-center gap-1 border-l border-[var(--border)] pl-3">
            <button
              type="button"
              disabled={zoom <= 0.5}
              onClick={() => onZoomChange(Math.max(0.5, Number((zoom - 0.15).toFixed(2))))}
              aria-label="Pomniejsz stronę"
              className="rounded-lg p-1.5 text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] disabled:opacity-40 cursor-pointer"
            >
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="w-11 text-center font-mono text-xs tabular-nums text-[var(--fg-secondary)]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              disabled={zoom >= 2.4}
              onClick={() => onZoomChange(Math.min(2.4, Number((zoom + 0.15).toFixed(2))))}
              aria-label="Powiększ stronę"
              className="rounded-lg p-1.5 text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onFitWidth}
              aria-label="Dopasuj szerokość strony"
              title="Dopasuj szerokość"
              className="rounded-lg p-1.5 text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Right: Bookmark, Focus Mode, Search, Appearance Popover */}
      <div className="relative flex items-center gap-0.5 sm:gap-1" ref={popoverRef}>
        <button
          type="button"
          onClick={onToggleBookmark}
          aria-pressed={isCurrentPageBookmarked}
          aria-label={
            isCurrentPageBookmarked
              ? `Usuń zakładkę ze strony ${currentPage}`
              : `Dodaj zakładkę na stronie ${currentPage}`
          }
          title="Zakładka (D)"
          className={`rounded-lg p-1.5 sm:p-2 transition-colors shrink-0 cursor-pointer ${
            isCurrentPageBookmarked
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]'
          }`}
        >
          <Bookmark
            className={`h-4 w-4 ${isCurrentPageBookmarked ? 'fill-current' : ''}`}
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={onToggleFocusMode}
          aria-pressed={focusMode}
          aria-label={focusMode ? 'Wyłącz tryb skupienia' : 'Włącz tryb pełnego skupienia'}
          title="Tryb skupienia (F)"
          className={`hidden sm:inline-flex items-center gap-1.5 rounded-lg p-2 transition-colors shrink-0 cursor-pointer ${
            focusMode
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]'
          }`}
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Szukaj w dokumencie"
          title="Szukaj (Ctrl+F)"
          className="hidden md:inline-flex items-center gap-1.5 rounded-lg p-2 text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] transition-colors shrink-0 cursor-pointer"
        >
          <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          aria-expanded={settingsOpen}
          aria-haspopup="dialog"
          aria-label="Wygląd i ustawienia"
          onClick={() => setSettingsOpen((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-lg border p-1.5 sm:px-3 sm:py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            settingsOpen
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] hover:bg-[var(--surface-hover)]'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Wygląd</span>
        </button>

        {settingsOpen && (
          <div
            role="dialog"
            aria-label="Ustawienia wyglądu, układu i typografii"
            className="absolute right-0 top-12 z-50 w-[320px] sm:w-[360px] max-h-[82vh] overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-4 shadow-2xl space-y-5"
          >
            {/* Theme Selector */}
            <div>
              <p className="mb-2 text-xs font-semibold text-[var(--fg)]">Motyw kolorystyczny</p>
              <ThemeSwitcher
                currentTheme={preferences.theme}
                onChange={(theme) => onPreferencesChange({ theme })}
                layout="grid"
              />
            </div>

            {/* Original PDF Controls: Color mode, Spread Layout, Margin Auto-Crop */}
            {mode === 'original' && (
              <div className="border-t border-[var(--border)] pt-4 space-y-4">
                <div>
                  <p className="mb-2 text-xs font-semibold text-[var(--fg)]">Kolory kartki PDF</p>
                  <div className="space-y-1.5" role="radiogroup" aria-label="Tryb kolorów kartki PDF">
                    {PAGE_COLOR_OPTIONS.map((opt) => {
                      const active = preferences.pageColorMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => onPreferencesChange({ pageColorMode: opt.id })}
                          className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-hover)]'
                          }`}
                        >
                          <span className="text-xs font-medium text-[var(--fg)]">{opt.label}</span>
                          <span className="text-[11px] text-[var(--muted)]">{opt.hint}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Page Layout: Single vs Two-Page Spread */}
                <div>
                  <p className="mb-2 text-xs font-semibold text-[var(--fg)]">Układ stron</p>
                  <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Układ stron PDF">
                    {(
                      [
                        { id: 'single', label: 'Pojedyncza', Icon: Square },
                        { id: 'spread', label: 'Dwustronicowy', Icon: Columns2 },
                      ] as { id: PageLayoutMode; label: string; Icon: typeof Square }[]
                    ).map(({ id, label, Icon }) => {
                      const active = preferences.pageLayout === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => onPreferencesChange({ pageLayout: id })}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]'
                              : 'border-[var(--border)] bg-[var(--bg)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Margin Auto-Crop Switch */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2">
                    <Crop className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-semibold text-[var(--fg)]">Przytnij białe marginesy</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--muted)]">
                        Automatycznie usuwa puste obrzeża stron PDF dla większego tekstu.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.cropMargins}
                    aria-label="Przełącz automatyczne przycinanie marginesów"
                    onClick={() => onPreferencesChange({ cropMargins: !preferences.cropMargins })}
                    className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      preferences.cropMargins ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-[var(--bg)] transition-transform ${
                        preferences.cropMargins ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {/* Mobile Zoom Controls */}
                <div className="flex items-center justify-between lg:hidden">
                  <span className="text-xs font-medium text-[var(--fg-secondary)]">Powiększenie</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onZoomChange(Math.max(0.5, Number((zoom - 0.15).toFixed(2))))}
                      aria-label="Pomniejsz stronę"
                      className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-1.5 text-[var(--fg)] cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="w-11 text-center font-mono text-xs tabular-nums">
                      {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => onZoomChange(Math.min(2.4, Number((zoom + 0.15).toFixed(2))))}
                      aria-label="Powiększ stronę"
                      className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-1.5 text-[var(--fg)] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Expanded Reader View Typography Studio */}
            {mode === 'reader' && (
              <div className="border-t border-[var(--border)] pt-4 space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[var(--fg)]">Typografia (Reader View)</p>
                  <button
                    type="button"
                    onClick={resetReaderTypography}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--muted)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Resetuj</span>
                  </button>
                </div>

                {/* 5 Curated Font Families */}
                <div>
                  <p className="mb-2 text-[11px] font-medium text-[var(--muted)]">Krój czcionki</p>
                  <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Krój czcionki">
                    {READER_FONT_OPTIONS.map((f) => {
                      const active = preferences.readerFont === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => onPreferencesChange({ readerFont: f.id })}
                          style={{ fontFamily: f.sampleFont }}
                          className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]'
                              : 'border-[var(--border)] bg-[var(--bg)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)]'
                          }`}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Font Size with Quick A- / A+ Buttons + Slider */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label htmlFor="reader-font-size" className="font-medium text-[var(--fg-secondary)]">
                      Rozmiar tekstu
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={preferences.readerFontSize <= 14}
                        onClick={() =>
                          onPreferencesChange({ readerFontSize: Math.max(14, preferences.readerFontSize - 1) })
                        }
                        aria-label="Zmniejsz czcionkę"
                        className="rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--fg)] hover:bg-[var(--surface-hover)] disabled:opacity-40 cursor-pointer"
                      >
                        A−
                      </button>
                      <span className="w-11 text-center font-mono tabular-nums text-[var(--fg)]">
                        {preferences.readerFontSize} px
                      </span>
                      <button
                        type="button"
                        disabled={preferences.readerFontSize >= 28}
                        onClick={() =>
                          onPreferencesChange({ readerFontSize: Math.min(28, preferences.readerFontSize + 1) })
                        }
                        aria-label="Powiększ czcionkę"
                        className="rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--fg)] hover:bg-[var(--surface-hover)] disabled:opacity-40 cursor-pointer"
                      >
                        A+
                      </button>
                    </div>
                  </div>
                  <input
                    id="reader-font-size"
                    type="range"
                    min={14}
                    max={28}
                    step={1}
                    value={preferences.readerFontSize}
                    onChange={(e) => onPreferencesChange({ readerFontSize: Number(e.target.value) })}
                    className="w-full accent-[var(--accent)] cursor-pointer"
                  />
                </div>

                {/* Font Weight + Alignment Row */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="mb-1.5 text-[11px] font-medium text-[var(--muted)]">Grubość tekstu</p>
                    <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Grubość tekstu">
                      {(
                        [
                          { id: 400, label: '400' },
                          { id: 500, label: '500' },
                          { id: 600, label: '600' },
                        ] as { id: ReaderFontWeight; label: string }[]
                      ).map((w) => {
                        const active = preferences.readerFontWeight === w.id;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => onPreferencesChange({ readerFontWeight: w.id })}
                            className={`rounded-md border py-1.5 text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
                              active
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)] font-semibold'
                                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)]'
                            }`}
                          >
                            {w.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-[11px] font-medium text-[var(--muted)]">Wyrównanie</p>
                    <div className="grid grid-cols-2 gap-1" role="radiogroup" aria-label="Wyrównanie tekstu">
                      {(
                        [
                          { id: 'left', label: 'Lewo', Icon: AlignLeft },
                          { id: 'justify', label: 'Justuj', Icon: AlignJustify },
                        ] as { id: ReaderTextAlign; label: string; Icon: typeof AlignLeft }[]
                      ).map(({ id, label, Icon }) => {
                        const active = preferences.readerTextAlign === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => onPreferencesChange({ readerTextAlign: id })}
                            className={`inline-flex items-center justify-center gap-1 rounded-md border py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                              active
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]'
                                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)]'
                            }`}
                          >
                            <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Line Height & Letter Spacing */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <label htmlFor="reader-line-height" className="text-[var(--muted)]">
                        Interlinia
                      </label>
                      <span className="font-mono tabular-nums text-[var(--fg)]">
                        {preferences.readerLineHeight.toFixed(2)}
                      </span>
                    </div>
                    <input
                      id="reader-line-height"
                      type="range"
                      min={1.4}
                      max={2.2}
                      step={0.05}
                      value={preferences.readerLineHeight}
                      onChange={(e) => onPreferencesChange({ readerLineHeight: Number(e.target.value) })}
                      className="w-full accent-[var(--accent)] cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <label htmlFor="reader-letter-spacing" className="text-[var(--muted)]">
                        Odstęp liter
                      </label>
                      <span className="font-mono tabular-nums text-[var(--fg)]">
                        {preferences.readerLetterSpacing >= 0 ? '+' : ''}
                        {preferences.readerLetterSpacing.toFixed(2)}em
                      </span>
                    </div>
                    <input
                      id="reader-letter-spacing"
                      type="range"
                      min={-0.01}
                      max={0.06}
                      step={0.01}
                      value={preferences.readerLetterSpacing}
                      onChange={(e) => onPreferencesChange({ readerLetterSpacing: Number(e.target.value) })}
                      className="w-full accent-[var(--accent)] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Paragraph Spacing */}
                <div>
                  <p className="mb-1.5 text-[11px] font-medium text-[var(--muted)]">Odstęp między akapitami</p>
                  <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Odstęp między akapitami">
                    {(
                      [
                        { id: 'compact', label: 'Zwarty' },
                        { id: 'normal', label: 'Standard' },
                        { id: 'relaxed', label: 'Luźny' },
                      ] as { id: ReaderParagraphSpacing; label: string }[]
                    ).map((s) => {
                      const active = preferences.readerParagraphSpacing === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => onPreferencesChange({ readerParagraphSpacing: s.id })}
                          className={`rounded-lg border py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]'
                              : 'border-[var(--border)] bg-[var(--bg)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)]'
                          }`}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Column Width */}
                <div>
                  <p className="mb-1.5 text-[11px] font-medium text-[var(--muted)]">Szerokość kolumny</p>
                  <div className="grid grid-cols-4 gap-1" role="radiogroup" aria-label="Szerokość kolumny">
                    {(
                      [
                        { id: 'narrow', label: 'Wąska' },
                        { id: 'medium', label: 'Średnia' },
                        { id: 'wide', label: 'Szeroka' },
                        { id: 'full', label: 'Pełna' },
                      ] as { id: ReaderColumnWidth; label: string }[]
                    ).map((w) => {
                      const active = preferences.readerColumnWidth === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => onPreferencesChange({ readerColumnWidth: w.id })}
                          className={`rounded-lg border py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]'
                              : 'border-[var(--border)] bg-[var(--bg)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)]'
                          }`}
                        >
                          {w.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Focus Mode Mobile Trigger + Smart Copy Toggle */}
            <div className="border-t border-[var(--border)] pt-4 space-y-3.5">
              <div className="flex items-center justify-between sm:hidden">
                <span className="text-xs font-semibold text-[var(--fg)]">Tryb skupienia</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={focusMode}
                  onClick={() => {
                    onToggleFocusMode();
                    setSettingsOpen(false);
                  }}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    focusMode ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-[var(--bg)] transition-transform ${
                      focusMode ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[var(--fg)]">Inteligentne kopiowanie</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--muted)]">
                    Automatycznie usuwa twarde entery i łączy wyrazy z dywizem przy Ctrl+C.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.smartCopy}
                  aria-label="Przełącz inteligentne kopiowanie"
                  onClick={() => onPreferencesChange({ smartCopy: !preferences.smartCopy })}
                  className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    preferences.smartCopy ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-[var(--bg)] transition-transform ${
                      preferences.smartCopy ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Optional PWA install button inside menu */}
            <div className="empty:hidden border-t border-[var(--border)] pt-3">
              <PWAInstallButton compact />
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
