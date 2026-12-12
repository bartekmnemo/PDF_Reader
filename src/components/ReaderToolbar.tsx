import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  Maximize2,
  Minus,
  PanelLeft,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  PageColorMode,
  ReaderColumnWidth,
  ReaderFontFamily,
  ReaderPreferences,
  ReadingMode,
} from '../types/reader';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeSwitcher } from './ThemeSwitcher';

interface ReaderToolbarProps {
  title: string;
  currentPage: number;
  totalPages: number;
  mode: ReadingMode;
  zoom: number;
  sidebarOpen: boolean;
  preferences: ReaderPreferences;
  onBackToLibrary: () => void;
  onToggleSidebar: () => void;
  onOpenSearch: () => void;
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

export const ReaderToolbar: React.FC<ReaderToolbarProps> = ({
  title,
  currentPage,
  totalPages,
  mode,
  zoom,
  sidebarOpen,
  preferences,
  onBackToLibrary,
  onToggleSidebar,
  onOpenSearch,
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

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-3 sm:px-4">
      {/* Left: Back, Sidebar Toggle, Document Title */}
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onBackToLibrary}
          aria-label="Wróć do biblioteki"
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Biblioteka</span>
        </button>

        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarOpen ? 'Ukryj panel boczny' : 'Pokaż spis treści i wyszukiwanie'}
          aria-pressed={sidebarOpen}
          className={`rounded-lg p-2 transition-colors shrink-0 cursor-pointer ${
            sidebarOpen
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]'
          }`}
        >
          <PanelLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <span
          title={title}
          className="hidden md:block max-w-[170px] xl:max-w-[260px] truncate text-xs font-semibold text-[var(--fg)]"
        >
          {title}
        </span>
      </div>

      {/* Center: Mode Switcher + Page Navigation + Zoom */}
      <div className="flex items-center gap-2 sm:gap-3">
        <div
          role="group"
          aria-label="Tryb czytania"
          className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-0.5"
        >
          <button
            type="button"
            aria-pressed={mode === 'original'}
            onClick={() => onModeChange('original')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'original'
                ? 'bg-[var(--surface)] text-[var(--fg)]'
                : 'text-[var(--muted)] hover:text-[var(--fg)]'
            }`}
          >
            <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Oryginał</span>
          </button>
          <button
            type="button"
            aria-pressed={mode === 'reader'}
            onClick={() => onModeChange('reader')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            aria-label="Poprzednia strona"
            className="rounded-lg p-1.5 text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-1 font-mono text-xs tabular-nums text-[var(--muted)]">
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
              className="w-10 rounded-md border border-[var(--border)] bg-[var(--bg)] py-1 text-center text-xs text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
            />
            <span className="whitespace-nowrap">/ {totalPages}</span>
          </div>

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            aria-label="Następna strona"
            className="rounded-lg p-1.5 text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Zoom controls (Original PDF mode, desktop) */}
        {mode === 'original' && (
          <div className="hidden lg:flex items-center gap-1 border-l border-[var(--border)] pl-3">
            <button
              type="button"
              disabled={zoom <= 0.6}
              onClick={() => onZoomChange(Math.max(0.6, Number((zoom - 0.15).toFixed(2))))}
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

      {/* Right: Search Trigger + Appearance Popover */}
      <div className="relative flex items-center gap-1.5" ref={popoverRef}>
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Szukaj w dokumencie"
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden xl:inline">Szukaj</span>
        </button>

        <button
          type="button"
          aria-expanded={settingsOpen}
          aria-haspopup="dialog"
          onClick={() => setSettingsOpen((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            settingsOpen
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] hover:bg-[var(--surface-hover)]'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Wygląd</span>
        </button>

        {settingsOpen && (
          <div
            role="dialog"
            aria-label="Ustawienia wyglądu i czytania"
            className="absolute right-0 top-12 z-50 w-[310px] sm:w-[340px] max-h-[82vh] overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-4 shadow-2xl space-y-5"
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

            {/* PDF Page Color Mode */}
            {mode === 'original' && (
              <div className="border-t border-[var(--border)] pt-4">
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

                {/* Mobile Zoom Controls */}
                <div className="mt-4 flex items-center justify-between lg:hidden">
                  <span className="text-xs font-medium text-[var(--fg-secondary)]">Powiększenie</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onZoomChange(Math.max(0.6, Number((zoom - 0.15).toFixed(2))))}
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

            {/* Reader View Typography Controls */}
            {mode === 'reader' && (
              <div className="border-t border-[var(--border)] pt-4 space-y-4">
                <div>
                  <p className="mb-2 text-xs font-semibold text-[var(--fg)]">Krój pisma (Reader View)</p>
                  <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Krój pisma">
                    {(
                      [
                        { id: 'serif', label: 'Szeryfowa', font: 'var(--font-serif)' },
                        { id: 'sans', label: 'Bezszeryf.', font: 'var(--font-sans)' },
                        { id: 'mono', label: 'Mono', font: 'var(--font-mono)' },
                      ] as { id: ReaderFontFamily; label: string; font: string }[]
                    ).map((f) => {
                      const active = preferences.readerFont === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => onPreferencesChange({ readerFont: f.id })}
                          style={{ fontFamily: f.font }}
                          className={`rounded-lg border px-2 py-2 text-xs font-medium transition-colors cursor-pointer ${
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

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label htmlFor="reader-font-size" className="font-medium text-[var(--fg-secondary)]">
                      Rozmiar tekstu
                    </label>
                    <span className="font-mono tabular-nums text-[var(--fg)]">
                      {preferences.readerFontSize} px
                    </span>
                  </div>
                  <input
                    id="reader-font-size"
                    type="range"
                    min={15}
                    max={24}
                    step={1}
                    value={preferences.readerFontSize}
                    onChange={(e) => onPreferencesChange({ readerFontSize: Number(e.target.value) })}
                    className="w-full accent-[var(--accent)] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label htmlFor="reader-line-height" className="font-medium text-[var(--fg-secondary)]">
                      Interlinia
                    </label>
                    <span className="font-mono tabular-nums text-[var(--fg)]">
                      {preferences.readerLineHeight.toFixed(2)}
                    </span>
                  </div>
                  <input
                    id="reader-line-height"
                    type="range"
                    min={1.5}
                    max={2.0}
                    step={0.05}
                    value={preferences.readerLineHeight}
                    onChange={(e) => onPreferencesChange({ readerLineHeight: Number(e.target.value) })}
                    className="w-full accent-[var(--accent)] cursor-pointer"
                  />
                </div>

                <div>
                  <p className="mb-2 text-xs font-medium text-[var(--fg-secondary)]">Szerokość kolumny</p>
                  <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Szerokość kolumny">
                    {(
                      [
                        { id: 'narrow', label: 'Wąska' },
                        { id: 'medium', label: 'Średnia' },
                        { id: 'wide', label: 'Szeroka' },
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
                          className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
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

            {/* Smart Copy Toggle */}
            <div className="border-t border-[var(--border)] pt-4">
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
