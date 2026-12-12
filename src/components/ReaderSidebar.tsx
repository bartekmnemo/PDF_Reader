import React, { useEffect, useRef } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Highlighter,
  List,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  OutlineNode,
  PageBookmark,
  SearchMatch,
  SidebarTab,
  TextHighlight,
} from '../types/reader';
import { HIGHLIGHT_COLOR_META } from '../utils/annotations';

interface ReaderSidebarProps {
  isOpen: boolean;
  activeTab: SidebarTab;
  outline: OutlineNode[];
  totalPages: number;
  currentPage: number;
  bookmarks: PageBookmark[];
  highlights: TextHighlight[];
  searchQuery: string;
  searchMatches: SearchMatch[];
  activeMatchIndex: number;
  isIndexing: boolean;
  indexedPageCount: number;
  onClose: () => void;
  onTabChange: (tab: SidebarTab) => void;
  onJumpToPage: (page: number) => void;
  onSearchQueryChange: (query: string) => void;
  onSelectMatch: (index: number) => void;
  onNextMatch: () => void;
  onPrevMatch: () => void;
  onToggleBookmark: (page: number) => void;
  onUpdateBookmarkLabel: (id: string, label: string) => void;
  onRemoveBookmark: (id: string) => void;
  onUpdateHighlightNote: (id: string, note: string) => void;
  onRemoveHighlight: (id: string) => void;
  onExportMarkdown: () => void;
  onCopyMarkdown: () => void;
}

const OutlineList: React.FC<{
  nodes: OutlineNode[];
  depth: number;
  currentPage: number;
  onJumpToPage: (page: number) => void;
}> = ({ nodes, depth, currentPage, onJumpToPage }) => {
  return (
    <ul className="space-y-0.5">
      {nodes.map((node) => {
        const isCurrent = node.page !== null && node.page === currentPage;
        return (
          <li key={node.id}>
            <button
              type="button"
              disabled={node.page === null}
              onClick={() => {
                if (node.page !== null) onJumpToPage(node.page);
              }}
              style={{ paddingLeft: `${12 + depth * 14}px` }}
              className={`flex w-full items-baseline justify-between gap-2 rounded-lg py-2 pr-3 text-left text-xs transition-colors cursor-pointer disabled:opacity-50 ${
                isCurrent
                  ? 'bg-[var(--accent-soft)] font-semibold text-[var(--accent)]'
                  : 'text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]'
              }`}
            >
              <span className="truncate">{node.title}</span>
              {node.page !== null && (
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--muted)]">
                  {node.page}
                </span>
              )}
            </button>
            {node.items.length > 0 && (
              <OutlineList
                nodes={node.items}
                depth={depth + 1}
                currentPage={currentPage}
                onJumpToPage={onJumpToPage}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
};

export const ReaderSidebar: React.FC<ReaderSidebarProps> = ({
  isOpen,
  activeTab,
  outline,
  totalPages,
  currentPage,
  bookmarks,
  highlights,
  searchQuery,
  searchMatches,
  activeMatchIndex,
  isIndexing,
  indexedPageCount,
  onClose,
  onTabChange,
  onJumpToPage,
  onSearchQueryChange,
  onSelectMatch,
  onNextMatch,
  onPrevMatch,
  onToggleBookmark,
  onUpdateBookmarkLabel,
  onRemoveBookmark,
  onUpdateHighlightNote,
  onRemoveHighlight,
  onExportMarkdown,
  onCopyMarkdown,
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && activeTab === 'search') {
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 40);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  const totalAnnotations = bookmarks.length + highlights.length;
  const currentPageBookmarked = bookmarks.some((b) => b.page === currentPage);

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className="fixed inset-0 z-30 bg-black/50 lg:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        aria-label="Panel nawigacji, wyszukiwania i notatek"
        className="fixed inset-y-0 left-0 z-40 flex w-[290px] shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] lg:static lg:z-auto lg:w-[288px]"
      >
        {/* 3-Tab Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-2.5">
          <div
            role="tablist"
            aria-label="Sekcje panelu bocznego"
            className="flex flex-1 items-center gap-0.5 rounded-lg bg-[var(--bg)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'outline'}
              onClick={() => onTabChange('outline')}
              className={`flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'outline'
                  ? 'bg-[var(--surface)] text-[var(--fg)]'
                  : 'text-[var(--muted)] hover:text-[var(--fg)]'
              }`}
            >
              <List className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Spis</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'search'}
              onClick={() => onTabChange('search')}
              className={`flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'search'
                  ? 'bg-[var(--surface)] text-[var(--fg)]'
                  : 'text-[var(--muted)] hover:text-[var(--fg)]'
              }`}
            >
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Szukaj</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'notes'}
              onClick={() => onTabChange('notes')}
              className={`flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'notes'
                  ? 'bg-[var(--surface)] text-[var(--fg)]'
                  : 'text-[var(--muted)] hover:text-[var(--fg)]'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Notatki{totalAnnotations > 0 ? ` (${totalAnnotations})` : ''}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij panel boczny"
            className="rounded-md p-1.5 text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Panel Body */}
        {activeTab === 'outline' && (
          <div className="flex-1 overflow-y-auto p-3" role="tabpanel" aria-label="Spis treści">
            {outline.length > 0 ? (
              <OutlineList
                nodes={outline}
                depth={0}
                currentPage={currentPage}
                onJumpToPage={onJumpToPage}
              />
            ) : (
              <div>
                <p className="px-2 pb-3 text-xs text-[var(--muted)]">
                  Ten dokument nie zawiera osadzonego spisu treści. Szybki skok do strony:
                </p>
                <ul className="space-y-0.5">
                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
                    const isCurrent = pageNum === currentPage;
                    return (
                      <li key={pageNum}>
                        <button
                          type="button"
                          onClick={() => onJumpToPage(pageNum)}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-xs transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-[var(--accent-soft)] font-semibold text-[var(--accent)]'
                              : 'text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]'
                          }`}
                        >
                          <span>Strona {pageNum}</span>
                          <span className="font-mono text-[11px] tabular-nums text-[var(--muted)]">
                            {pageNum}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        )}

        {activeTab === 'search' && (
          <div className="flex flex-1 flex-col overflow-hidden" role="tabpanel" aria-label="Wyszukiwanie">
            <div className="border-b border-[var(--border)] p-3 space-y-2.5">
              <div className="relative">
                <label htmlFor="folio-search-input" className="sr-only">
                  Szukaj w dokumencie
                </label>
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]"
                  aria-hidden="true"
                />
                <input
                  id="folio-search-input"
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchQueryChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (e.shiftKey) onPrevMatch();
                      else onNextMatch();
                    }
                  }}
                  placeholder="Szukaj frazy (min. 2 znaki)…"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2 pl-8 pr-8 text-xs text-[var(--fg)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchQueryChange('')}
                    aria-label="Wyczyść frazę wyszukiwania"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--muted)] hover:text-[var(--fg)] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                <span className="font-mono tabular-nums" data-testid="search-match-count">
                  {searchQuery.trim().length < 2
                    ? isIndexing
                      ? `Indeks: ${indexedPageCount}/${totalPages} str.`
                      : `Gotowe (${totalPages} str.)`
                    : searchMatches.length > 0
                      ? `${activeMatchIndex + 1} / ${searchMatches.length} trafień`
                      : '0 trafień'}
                </span>
                {searchMatches.length > 0 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={onPrevMatch}
                      aria-label="Poprzedni wynik"
                      className="rounded p-1 hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer"
                    >
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={onNextMatch}
                      aria-label="Następny wynik"
                      className="rounded p-1 hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer"
                    >
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5">
              {searchQuery.trim().length < 2 ? (
                <p className="px-2 py-4 text-xs leading-relaxed text-[var(--muted)]">
                  Wpisz słowo lub fragment zdania, aby przeszukać wszystkie strony dokumentu. Naciśnij{' '}
                  <kbd className="rounded border border-[var(--border)] px-1 py-0.5 font-mono text-[10px]">
                    Enter
                  </kbd>{' '}
                  aby przejść do kolejnego trafienia.
                </p>
              ) : searchMatches.length === 0 ? (
                <p className="px-2 py-4 text-xs text-[var(--muted)]">
                  Nie znaleziono pasujących fragmentów dla frazy „{searchQuery.trim()}”.
                </p>
              ) : (
                <ul className="space-y-1.5" data-testid="search-results-list">
                  {searchMatches.map((match, idx) => {
                    const isActive = idx === activeMatchIndex;
                    return (
                      <li key={match.id}>
                        <button
                          type="button"
                          onClick={() => onSelectMatch(idx)}
                          className={`w-full rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-transparent bg-[var(--bg)] hover:border-[var(--border)]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[var(--muted)]">
                            <span>Strona {match.page}</span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--fg-secondary)] line-clamp-2">
                            {match.snippetBefore}
                            <strong className="font-semibold text-[var(--fg)] underline decoration-[var(--accent)]">
                              {match.matchedText}
                            </strong>
                            {match.snippetAfter}
                          </p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}

        {activeTab === 'notes' && (
          <div className="flex flex-1 flex-col overflow-hidden" role="tabpanel" aria-label="Zakładki i zakreślenia">
            {/* Export bar */}
            <div className="border-b border-[var(--border)] p-3 space-y-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={totalAnnotations === 0}
                  onClick={onExportMarkdown}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-45 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Eksportuj .md</span>
                </button>
                <button
                  type="button"
                  disabled={totalAnnotations === 0}
                  onClick={onCopyMarkdown}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg)] hover:bg-[var(--surface-hover)] disabled:opacity-45 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Kopiuj MD</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onToggleBookmark(currentPage)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] transition-colors cursor-pointer"
              >
                <Bookmark
                  className={`h-3.5 w-3.5 shrink-0 ${
                    currentPageBookmarked ? 'fill-[var(--accent)] text-[var(--accent)]' : ''
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {currentPageBookmarked
                    ? `Usuń zakładkę ze strony ${currentPage}`
                    : `Dodaj zakładkę na stronie ${currentPage}`}
                </span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-5">
              {/* Bookmarks Section */}
              <div>
                <h3 className="mb-2 text-xs font-semibold text-[var(--fg)]">
                  Zakładki ({bookmarks.length})
                </h3>
                {bookmarks.length === 0 ? (
                  <p className="text-xs text-[var(--muted)]">
                    Brak zakładek. Kliknij przycisk powyżej lub naciśnij{' '}
                    <kbd className="rounded border border-[var(--border)] px-1 py-0.5 font-mono text-[10px]">
                      D
                    </kbd>{' '}
                    podczas czytania.
                  </p>
                ) : (
                  <ul className="space-y-1.5" data-testid="bookmarks-list">
                    {[...bookmarks]
                      .sort((a, b) => a.page - b.page)
                      .map((bm) => (
                        <li
                          key={bm.id}
                          className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onJumpToPage(bm.page)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer font-mono tabular-nums"
                            >
                              <Bookmark className="h-3 w-3 fill-current" aria-hidden="true" />
                              <span>Strona {bm.page}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveBookmark(bm.id)}
                              aria-label={`Usuń zakładkę ze strony ${bm.page}`}
                              className="rounded p-1 text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--danger)] cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={bm.label}
                            onChange={(e) => onUpdateBookmarkLabel(bm.id, e.target.value)}
                            placeholder="Dodaj krótki opis zakładki…"
                            aria-label={`Opis zakładki dla strony ${bm.page}`}
                            className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-xs text-[var(--fg-secondary)] placeholder:text-[var(--muted)] focus:border-[var(--border)] focus:bg-[var(--surface)] focus:outline-none"
                          />
                        </li>
                      ))}
                  </ul>
                )}
              </div>

              {/* Highlights Section */}
              <div className="border-t border-[var(--border)] pt-4">
                <h3 className="mb-2 text-xs font-semibold text-[var(--fg)]">
                  Zakreślenia ({highlights.length})
                </h3>
                {highlights.length === 0 ? (
                  <p className="text-xs leading-relaxed text-[var(--muted)]">
                    Zaznacz dowolny fragment tekstu na stronie i wybierz kolor zakreślenia z pływającego paska, aby zapisać cytat.
                  </p>
                ) : (
                  <ul className="space-y-2" data-testid="highlights-list">
                    {[...highlights]
                      .sort((a, b) => a.page - b.page || b.createdAt - a.createdAt)
                      .map((hl) => {
                        const colorMeta = HIGHLIGHT_COLOR_META[hl.color];
                        return (
                          <li
                            key={hl.id}
                            className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => onJumpToPage(hl.page)}
                                className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[var(--muted)] hover:text-[var(--accent)] cursor-pointer"
                              >
                                <span
                                  className="h-2.5 w-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: colorMeta.dotHex }}
                                  aria-hidden="true"
                                />
                                <span>
                                  Strona {hl.page} · {colorMeta.label}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemoveHighlight(hl.id)}
                                aria-label={`Usuń zakreślenie ze strony ${hl.page}`}
                                className="rounded p-1 text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--danger)] cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => onJumpToPage(hl.page)}
                              className="block w-full text-left text-xs leading-relaxed text-[var(--fg)] line-clamp-4 cursor-pointer hover:text-[var(--accent)] transition-colors"
                            >
                              „{hl.text}”
                            </button>

                            <div className="flex items-center gap-1.5 pt-0.5">
                              <Highlighter className="h-3 w-3 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                              <input
                                type="text"
                                value={hl.note}
                                onChange={(e) => onUpdateHighlightNote(hl.id, e.target.value)}
                                placeholder="Dopisz własną notatkę…"
                                aria-label={`Notatka do zakreślenia ze strony ${hl.page}`}
                                className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-[11px] text-[var(--fg-secondary)] placeholder:text-[var(--muted)] focus:border-[var(--border)] focus:bg-[var(--surface)] focus:outline-none"
                              />
                            </div>
                          </li>
                        );
                      })}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </aside>
    </>
  );
};
