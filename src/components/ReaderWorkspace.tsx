import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EyeOff } from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type {
  DocumentAnnotations,
  HighlightColor,
  OutlineNode,
  PageTextData,
  ReaderPreferences,
  ReadingMode,
  SidebarTab,
} from '../types/reader';
import {
  exportAnnotationsToMarkdown,
  groupPagesIntoSpreads,
  HIGHLIGHT_COLOR_META,
} from '../utils/annotations';
import { extractOutline, extractPageTextData } from '../utils/pdfEngine';
import {
  getDocumentProgress,
  loadDocumentAnnotations,
  saveDocumentAnnotations,
  saveDocumentProgress,
} from '../utils/storage';
import { searchPages } from '../utils/textProcessing';
import { PdfPageCanvas } from './PdfPageCanvas';
import { ReaderReflowView } from './ReaderReflowView';
import { ReaderSidebar } from './ReaderSidebar';
import { ReaderToolbar } from './ReaderToolbar';
import { SelectionCopyBar } from './SelectionCopyBar';

interface ReaderWorkspaceProps {
  docId: string;
  title: string;
  pdfDoc: PDFDocumentProxy;
  preferences: ReaderPreferences;
  onPreferencesChange: (patch: Partial<ReaderPreferences>) => void;
  onBackToLibrary: () => void;
}

export const ReaderWorkspace: React.FC<ReaderWorkspaceProps> = ({
  docId,
  title,
  pdfDoc,
  preferences,
  onPreferencesChange,
  onBackToLibrary,
}) => {
  const totalPages = pdfDoc.numPages;
  const savedProgress = useMemo(() => getDocumentProgress(docId), [docId]);

  const [currentPage, setCurrentPage] = useState<number>(() => {
    const p = savedProgress?.page ?? 1;
    return Math.min(totalPages, Math.max(1, p));
  });
  const [mode, setMode] = useState<ReadingMode>(() => savedProgress?.mode ?? 'original');
  const [zoom, setZoom] = useState<number>(() => {
    if (savedProgress?.zoom) return savedProgress.zoom;
    return typeof window !== 'undefined' && window.innerWidth < 768 ? 0.65 : 1.25;
  });

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1120 : true
  );
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('outline');

  const [focusMode, setFocusMode] = useState(false);
  const [focusToolbarVisible, setFocusToolbarVisible] = useState(false);

  const [outline, setOutline] = useState<OutlineNode[]>([]);
  const [pagesText, setPagesText] = useState<PageTextData[]>([]);
  const [isIndexing, setIsIndexing] = useState<boolean>(true);

  const [annotations, setAnnotations] = useState<DocumentAnnotations>(() =>
    loadDocumentAnnotations(docId)
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const suppressObserverUntilRef = useRef<number>(0);
  const lastScrollTopRef = useRef<number>(0);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Persist annotations whenever bookmarks or highlights change
  useEffect(() => {
    saveDocumentAnnotations(docId, annotations);
  }, [docId, annotations]);

  // Load outline + incrementally extract page text for Reader View & Search
  useEffect(() => {
    let cancelled = false;
    setOutline([]);
    setPagesText([]);
    setIsIndexing(true);

    async function indexDocument() {
      const outlineNodes = await extractOutline(pdfDoc);
      if (cancelled) return;
      setOutline(outlineNodes);

      const collected: PageTextData[] = [];
      for (let p = 1; p <= pdfDoc.numPages; p++) {
        if (cancelled) return;
        try {
          const data = await extractPageTextData(pdfDoc, p);
          collected.push(data);
          if (p <= 3 || p % 4 === 0 || p === pdfDoc.numPages) {
            setPagesText([...collected]);
          }
        } catch {
          collected.push({ page: p, rawText: '', cleanText: '', blocks: [] });
        }
      }
      if (!cancelled) {
        setPagesText(collected);
        setIsIndexing(false);
      }
    }

    indexDocument();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc]);

  // Persist reading progress (debounced)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveDocumentProgress({
        docId,
        page: currentPage,
        zoom,
        mode,
        updatedAt: Date.now(),
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [docId, currentPage, zoom, mode]);

  // Auto-hide / reveal toolbar on scroll when Focus Mode is active
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !focusMode) return;

    const handleScroll = () => {
      const currentTop = container.scrollTop;
      const delta = currentTop - lastScrollTopRef.current;
      if (delta > 16) {
        setFocusToolbarVisible(false);
      } else if (delta < -28 || currentTop < 20) {
        setFocusToolbarVisible(true);
      }
      lastScrollTopRef.current = currentTop;
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleScroll);
  }, [focusMode]);

  // Scroll to a specific page cleanly in either Original PDF or Reader View
  const scrollToPage = useCallback(
    (targetPage: number, behavior: ScrollBehavior = 'smooth') => {
      const clamped = Math.min(totalPages, Math.max(1, targetPage));
      setCurrentPage(clamped);
      suppressObserverUntilRef.current = Date.now() + 550;

      requestAnimationFrame(() => {
        const container = scrollContainerRef.current;
        if (!container) return;
        if (clamped === 1) {
          container.scrollTo({ top: 0, behavior });
          return;
        }
        const targetEl = container.querySelector<HTMLElement>(`[data-page-number="${clamped}"]`);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior, block: 'start' });
        }
      });
    },
    [totalPages]
  );

  // Restore saved page scroll position on initial open & when switching reading modes
  const initialRestoredRef = useRef(false);
  useEffect(() => {
    if (!initialRestoredRef.current) {
      initialRestoredRef.current = true;
      if (currentPage > 1) {
        window.setTimeout(() => scrollToPage(currentPage, 'auto'), 120);
      }
      return;
    }
    window.setTimeout(() => scrollToPage(currentPage, 'auto'), 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const handleVisiblePageChange = useCallback((pageNum: number) => {
    if (Date.now() < suppressObserverUntilRef.current) return;
    setCurrentPage(pageNum);
  }, []);

  // Bookmark & Highlight handlers
  const isCurrentPageBookmarked = useMemo(
    () => annotations.bookmarks.some((b) => b.page === currentPage),
    [annotations.bookmarks, currentPage]
  );

  const toggleBookmarkForPage = useCallback(
    (pageNum: number) => {
      setAnnotations((prev) => {
        const exists = prev.bookmarks.find((b) => b.page === pageNum);
        if (exists) {
          showToast(`Usunięto zakładkę ze strony ${pageNum}`);
          return {
            ...prev,
            bookmarks: prev.bookmarks.filter((b) => b.page !== pageNum),
          };
        }
        showToast(`Dodano zakładkę na stronie ${pageNum}`);
        return {
          ...prev,
          bookmarks: [
            ...prev.bookmarks,
            {
              id: `bm_${Date.now()}_${pageNum}`,
              page: pageNum,
              label: '',
              createdAt: Date.now(),
            },
          ],
        };
      });
    },
    [showToast]
  );

  const handleAddHighlight = useCallback(
    ({ page, text, color }: { page: number; text: string; color: HighlightColor }) => {
      setAnnotations((prev) => ({
        ...prev,
        highlights: [
          {
            id: `hl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            page,
            text,
            note: '',
            color,
            createdAt: Date.now(),
          },
          ...prev.highlights,
        ],
      }));
      const colorName = HIGHLIGHT_COLOR_META[color].label.toLowerCase();
      showToast(`Zapisano zakreślenie (${colorName}) na stronie ${page}`);
    },
    [showToast]
  );

  const handleExportMarkdown = useCallback(() => {
    const md = exportAnnotationsToMarkdown(title, annotations.bookmarks, annotations.highlights);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const safeName = title
      .toLowerCase()
      .replace(/[^a-z0-9ąćęłńóśźż]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeName || 'folio'}-notatki.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Pobrano notatki jako plik Markdown (.md)');
  }, [title, annotations, showToast]);

  const handleCopyMarkdown = useCallback(async () => {
    const md = exportAnnotationsToMarkdown(title, annotations.bookmarks, annotations.highlights);
    try {
      await navigator.clipboard.writeText(md);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = md;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    showToast('Skopiowano notatki w formacie Markdown');
  }, [title, annotations, showToast]);

  const focusEnteredAtRef = useRef(0);

  const handleToggleFocusMode = useCallback(() => {
    setFocusMode((prev) => {
      const next = !prev;
      if (next) {
        focusEnteredAtRef.current = Date.now();
        setSidebarOpen(false);
        setFocusToolbarVisible(false);
        showToast('Tryb skupienia — najedź na górną krawędź lub naciśnij Esc');
      } else {
        setFocusToolbarVisible(false);
      }
      return next;
    });
  }, [showToast]);

  // Adjust zoom cleanly when switching between single and spread layout
  const handlePreferencesChange = useCallback(
    (patch: Partial<ReaderPreferences>) => {
      if (patch.pageLayout && patch.pageLayout !== preferences.pageLayout) {
        if (patch.pageLayout === 'spread' && zoom > 1.0) {
          setZoom(0.92);
        } else if (patch.pageLayout === 'single' && zoom < 1.0 && window.innerWidth >= 1024) {
          setZoom(1.25);
        }
      }
      onPreferencesChange(patch);
    },
    [onPreferencesChange, preferences.pageLayout, zoom]
  );

  // Full-text search
  const searchMatches = useMemo(
    () => searchPages(pagesText, searchQuery),
    [pagesText, searchQuery]
  );

  useEffect(() => {
    setActiveMatchIndex(0);
  }, [searchQuery]);

  const activeMatch = searchMatches[activeMatchIndex] ?? null;

  const jumpToMatch = useCallback(
    (idx: number) => {
      if (searchMatches.length === 0) return;
      const wrapped = ((idx % searchMatches.length) + searchMatches.length) % searchMatches.length;
      setActiveMatchIndex(wrapped);
      const match = searchMatches[wrapped];
      if (match) {
        scrollToPage(match.page, 'smooth');
      }
    },
    [searchMatches, scrollToPage]
  );

  // Fit PDF width to available scroll container (accounts for spread mode!)
  const handleFitWidth = useCallback(async () => {
    const container = scrollContainerRef.current;
    if (!container) return;
    try {
      const page = await pdfDoc.getPage(currentPage);
      const baseViewport = page.getViewport({ scale: 1 });
      const cols = preferences.pageLayout === 'spread' && container.clientWidth >= 820 ? 2 : 1;
      const available = Math.max(280, (container.clientWidth - (cols === 2 ? 72 : 48)) / cols);
      const nextZoom = Math.min(2.2, Math.max(0.5, Number((available / baseViewport.width).toFixed(2))));
      setZoom(nextZoom);
    } catch {
      // ignore
    }
  }, [pdfDoc, currentPage, preferences.pageLayout]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFocusMode(false);
        setSidebarOpen(true);
        setSidebarTab('search');
        return;
      }

      if (e.key === 'Escape' && focusMode && !isTyping) {
        setFocusMode(false);
        return;
      }

      if (isTyping) return;

      const pageStep = mode === 'original' && preferences.pageLayout === 'spread' ? 2 : 1;

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        scrollToPage(currentPage + pageStep);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        scrollToPage(currentPage - pageStep);
      } else if (e.key === 'r' || e.key === 'R') {
        setMode((prev) => (prev === 'original' ? 'reader' : 'original'));
      } else if (e.key === 'b' || e.key === 'B') {
        setFocusMode(false);
        setSidebarOpen((prev) => !prev);
      } else if (e.key === 'd' || e.key === 'D') {
        toggleBookmarkForPage(currentPage);
      } else if (e.key === 'f' || e.key === 'F') {
        handleToggleFocusMode();
      } else if (e.key === '/') {
        e.preventDefault();
        setFocusMode(false);
        setSidebarOpen(true);
        setSidebarTab('search');
      } else if ((e.key === '+' || e.key === '=') && mode === 'original') {
        e.preventDefault();
        setZoom((z) => Math.min(2.4, Number((z + 0.15).toFixed(2))));
      } else if (e.key === '-' && mode === 'original') {
        e.preventDefault();
        setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentPage,
    mode,
    focusMode,
    preferences.pageLayout,
    scrollToPage,
    toggleBookmarkForPage,
    handleToggleFocusMode,
  ]);

  const pageRows = useMemo(
    () => groupPagesIntoSpreads(totalPages, preferences.pageLayout),
    [totalPages, preferences.pageLayout]
  );

  return (
    <div
      className="relative flex h-screen flex-col overflow-hidden bg-[var(--bg)] text-[var(--fg)]"
      data-testid="reader-workspace"
      data-reading-mode={mode}
      data-focus-mode={focusMode ? 'true' : 'false'}
      data-page-layout={preferences.pageLayout}
    >
      {/* Top hover hotzone to reveal toolbar smoothly in Focus Mode */}
      {focusMode && (
        <div
          className="fixed inset-x-0 top-0 z-20 h-3"
          onMouseEnter={() => {
            if (Date.now() - focusEnteredAtRef.current > 350) {
              setFocusToolbarVisible(true);
            }
          }}
          aria-hidden="true"
        />
      )}

      <div onMouseLeave={() => focusMode && setFocusToolbarVisible(false)}>
        <ReaderToolbar
          title={title}
          currentPage={currentPage}
          totalPages={totalPages}
          mode={mode}
          zoom={zoom}
          sidebarOpen={sidebarOpen}
          focusMode={focusMode}
          toolbarVisible={focusToolbarVisible}
          isCurrentPageBookmarked={isCurrentPageBookmarked}
          preferences={preferences}
          onBackToLibrary={onBackToLibrary}
          onToggleSidebar={() => {
            setFocusMode(false);
            setSidebarOpen((o) => !o);
          }}
          onOpenSearch={() => {
            setFocusMode(false);
            setSidebarOpen(true);
            setSidebarTab('search');
          }}
          onToggleBookmark={() => toggleBookmarkForPage(currentPage)}
          onToggleFocusMode={handleToggleFocusMode}
          onModeChange={setMode}
          onPageChange={(p) => scrollToPage(p)}
          onZoomChange={setZoom}
          onFitWidth={handleFitWidth}
          onPreferencesChange={handlePreferencesChange}
        />
      </div>

      {/* Subtle corner Focus Mode exit trigger when toolbar is hidden */}
      {focusMode && !focusToolbarVisible && (
        <button
          type="button"
          onClick={() => setFocusMode(false)}
          aria-label="Wyjdź z trybu skupienia"
          className="fixed right-4 top-3 z-30 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)]/85 px-2.5 py-1.5 text-xs font-medium text-[var(--muted)] opacity-45 hover:opacity-100 hover:text-[var(--fg)] transition-opacity cursor-pointer"
        >
          <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Wyjdź (Esc)</span>
        </button>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <ReaderSidebar
          isOpen={sidebarOpen && !focusMode}
          activeTab={sidebarTab}
          outline={outline}
          totalPages={totalPages}
          currentPage={currentPage}
          bookmarks={annotations.bookmarks}
          highlights={annotations.highlights}
          searchQuery={searchQuery}
          searchMatches={searchMatches}
          activeMatchIndex={activeMatchIndex}
          isIndexing={isIndexing}
          indexedPageCount={pagesText.length}
          onClose={() => setSidebarOpen(false)}
          onTabChange={setSidebarTab}
          onJumpToPage={(page) => {
            scrollToPage(page);
            if (window.innerWidth < 1024) setSidebarOpen(false);
          }}
          onSearchQueryChange={setSearchQuery}
          onSelectMatch={(idx) => {
            jumpToMatch(idx);
            if (window.innerWidth < 1024) setSidebarOpen(false);
          }}
          onNextMatch={() => jumpToMatch(activeMatchIndex + 1)}
          onPrevMatch={() => jumpToMatch(activeMatchIndex - 1)}
          onToggleBookmark={toggleBookmarkForPage}
          onUpdateBookmarkLabel={(id, label) => {
            setAnnotations((prev) => ({
              ...prev,
              bookmarks: prev.bookmarks.map((b) => (b.id === id ? { ...b, label } : b)),
            }));
          }}
          onRemoveBookmark={(id) => {
            setAnnotations((prev) => ({
              ...prev,
              bookmarks: prev.bookmarks.filter((b) => b.id !== id),
            }));
          }}
          onUpdateHighlightNote={(id, note) => {
            setAnnotations((prev) => ({
              ...prev,
              highlights: prev.highlights.map((h) => (h.id === id ? { ...h, note } : h)),
            }));
          }}
          onRemoveHighlight={(id) => {
            setAnnotations((prev) => ({
              ...prev,
              highlights: prev.highlights.filter((h) => h.id !== id),
            }));
          }}
          onExportMarkdown={handleExportMarkdown}
          onCopyMarkdown={handleCopyMarkdown}
        />

        <main
          ref={scrollContainerRef}
          className="relative flex-1 overflow-y-auto overflow-x-auto bg-[var(--bg)]"
          aria-label="Obszar czytania dokumentu"
        >
          {mode === 'original' ? (
            <div className="flex min-w-fit flex-col items-center gap-6 px-4 py-6 sm:px-8 sm:py-8">
              {pageRows.map((rowPages, rowIdx) => (
                <div
                  key={`row-${docId}-${rowIdx}`}
                  className={
                    preferences.pageLayout === 'spread'
                      ? 'flex flex-col md:flex-row items-start justify-center gap-5'
                      : 'flex justify-center'
                  }
                >
                  {rowPages.map((pageNum) => (
                    <PdfPageCanvas
                      key={`${docId}-${pageNum}`}
                      pdfDoc={pdfDoc}
                      pageNumber={pageNum}
                      scale={zoom}
                      theme={preferences.theme}
                      pageColorMode={preferences.pageColorMode}
                      cropMargins={preferences.cropMargins}
                      searchQuery={searchQuery}
                      activeMatchIndexOnPage={
                        activeMatch && activeMatch.page === pageNum
                          ? activeMatch.matchIndexOnPage
                          : null
                      }
                      onBecomeVisible={handleVisiblePageChange}
                    />
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <ReaderReflowView
              pages={pagesText}
              totalPages={totalPages}
              isIndexing={isIndexing}
              fontFamily={preferences.readerFont}
              fontSize={preferences.readerFontSize}
              fontWeight={preferences.readerFontWeight}
              lineHeight={preferences.readerLineHeight}
              letterSpacing={preferences.readerLetterSpacing}
              textAlign={preferences.readerTextAlign}
              paragraphSpacing={preferences.readerParagraphSpacing}
              columnWidth={preferences.readerColumnWidth}
              highlights={annotations.highlights}
              searchQuery={searchQuery}
              activeMatchPage={activeMatch?.page ?? null}
              activeMatchIndexOnPage={activeMatch?.matchIndexOnPage ?? null}
              onBecomeVisible={handleVisiblePageChange}
              onSwitchToOriginal={(pageNum) => {
                setMode('original');
                setTimeout(() => scrollToPage(pageNum, 'auto'), 80);
              }}
            />
          )}

          <SelectionCopyBar
            containerRef={scrollContainerRef}
            smartCopyEnabled={preferences.smartCopy}
            fallbackPage={currentPage}
            onCopied={showToast}
            onAddHighlight={handleAddHighlight}
          />
        </main>
      </div>

      {/* Subtle Copy / Action Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          data-testid="reader-toast"
          className="fixed bottom-5 right-5 z-50 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-xs font-medium text-[var(--fg)] shadow-xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};
