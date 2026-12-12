import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type {
  OutlineNode,
  PageTextData,
  ReaderPreferences,
  ReadingMode,
  SidebarTab,
} from '../types/reader';
import { extractOutline, extractPageTextData } from '../utils/pdfEngine';
import { getDocumentProgress, saveDocumentProgress } from '../utils/storage';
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

  const [outline, setOutline] = useState<OutlineNode[]>([]);
  const [pagesText, setPagesText] = useState<PageTextData[]>([]);
  const [isIndexing, setIsIndexing] = useState<boolean>(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const suppressObserverUntilRef = useRef<number>(0);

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
          // Batch state updates to keep UI snappy on large books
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

  // Scroll to a specific page cleanly in either Original PDF or Reader View
  const scrollToPage = useCallback((targetPage: number, behavior: ScrollBehavior = 'smooth') => {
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
  }, [totalPages]);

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

  // Fit PDF width to available scroll container
  const handleFitWidth = useCallback(async () => {
    const container = scrollContainerRef.current;
    if (!container) return;
    try {
      const page = await pdfDoc.getPage(currentPage);
      const baseViewport = page.getViewport({ scale: 1 });
      const available = Math.max(300, container.clientWidth - 48);
      const nextZoom = Math.min(2.2, Math.max(0.55, Number((available / baseViewport.width).toFixed(2))));
      setZoom(nextZoom);
    } catch {
      // ignore
    }
  }, [pdfDoc, currentPage]);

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
        setSidebarOpen(true);
        setSidebarTab('search');
        return;
      }

      if (isTyping) return;

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        scrollToPage(currentPage + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        scrollToPage(currentPage - 1);
      } else if (e.key === 'r' || e.key === 'R') {
        setMode((prev) => (prev === 'original' ? 'reader' : 'original'));
      } else if (e.key === 'b' || e.key === 'B') {
        setSidebarOpen((prev) => !prev);
      } else if (e.key === '/') {
        e.preventDefault();
        setSidebarOpen(true);
        setSidebarTab('search');
      } else if ((e.key === '+' || e.key === '=') && mode === 'original') {
        e.preventDefault();
        setZoom((z) => Math.min(2.4, Number((z + 0.15).toFixed(2))));
      } else if (e.key === '-' && mode === 'original') {
        e.preventDefault();
        setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentPage, mode, scrollToPage]);

  return (
    <div
      className="flex h-screen flex-col overflow-hidden bg-[var(--bg)] text-[var(--fg)]"
      data-testid="reader-workspace"
      data-reading-mode={mode}
    >
      <ReaderToolbar
        title={title}
        currentPage={currentPage}
        totalPages={totalPages}
        mode={mode}
        zoom={zoom}
        sidebarOpen={sidebarOpen}
        preferences={preferences}
        onBackToLibrary={onBackToLibrary}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
        onOpenSearch={() => {
          setSidebarOpen(true);
          setSidebarTab('search');
        }}
        onModeChange={setMode}
        onPageChange={(p) => scrollToPage(p)}
        onZoomChange={setZoom}
        onFitWidth={handleFitWidth}
        onPreferencesChange={onPreferencesChange}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <ReaderSidebar
          isOpen={sidebarOpen}
          activeTab={sidebarTab}
          outline={outline}
          totalPages={totalPages}
          currentPage={currentPage}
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
        />

        <main
          ref={scrollContainerRef}
          className="relative flex-1 overflow-y-auto overflow-x-auto bg-[var(--bg)]"
          aria-label="Obszar czytania dokumentu"
        >
          {mode === 'original' ? (
            <div className="flex min-w-fit flex-col items-center gap-6 px-4 py-6 sm:px-8 sm:py-8">
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                <PdfPageCanvas
                  key={`${docId}-${pageNum}`}
                  pdfDoc={pdfDoc}
                  pageNumber={pageNum}
                  scale={zoom}
                  theme={preferences.theme}
                  pageColorMode={preferences.pageColorMode}
                  searchQuery={searchQuery}
                  activeMatchIndexOnPage={
                    activeMatch && activeMatch.page === pageNum ? activeMatch.matchIndexOnPage : null
                  }
                  onBecomeVisible={handleVisiblePageChange}
                />
              ))}
            </div>
          ) : (
            <ReaderReflowView
              pages={pagesText}
              totalPages={totalPages}
              isIndexing={isIndexing}
              fontFamily={preferences.readerFont}
              fontSize={preferences.readerFontSize}
              lineHeight={preferences.readerLineHeight}
              columnWidth={preferences.readerColumnWidth}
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
            onCopied={showToast}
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
