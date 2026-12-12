import React, { useEffect, useRef } from 'react';
import { FileImage } from 'lucide-react';
import type {
  PageTextData,
  ReaderColumnWidth,
  ReaderFontFamily,
  ReaderFontWeight,
  ReaderParagraphSpacing,
  ReaderTextAlign,
  TextHighlight,
} from '../types/reader';
import { HIGHLIGHT_COLOR_META } from '../utils/annotations';

interface ReaderReflowViewProps {
  pages: PageTextData[];
  totalPages: number;
  isIndexing: boolean;
  fontFamily: ReaderFontFamily;
  fontSize: number;
  fontWeight: ReaderFontWeight;
  lineHeight: number;
  letterSpacing: number;
  textAlign: ReaderTextAlign;
  paragraphSpacing: ReaderParagraphSpacing;
  columnWidth: ReaderColumnWidth;
  highlights: TextHighlight[];
  searchQuery: string;
  activeMatchPage: number | null;
  activeMatchIndexOnPage: number | null;
  onBecomeVisible?: (pageNumber: number) => void;
  onSwitchToOriginal: (pageNumber: number) => void;
}

const COLUMN_WIDTH_CLASS: Record<ReaderColumnWidth, string> = {
  narrow: 'max-w-[54ch]',
  medium: 'max-w-[68ch]',
  wide: 'max-w-[82ch]',
  full: 'max-w-[112ch]',
};

const PARAGRAPH_SPACING_CLASS: Record<ReaderParagraphSpacing, string> = {
  compact: 'space-y-2.5',
  normal: 'space-y-4',
  relaxed: 'space-y-6',
};

const FONT_FAMILY_STYLE: Record<ReaderFontFamily, string> = {
  serif: 'var(--font-serif)',
  lora: 'var(--font-lora)',
  sans: 'var(--font-sans)',
  atkinson: 'var(--font-atkinson)',
  mono: 'var(--font-mono)',
};

function renderWithSearchOrHighlights(
  text: string,
  query: string,
  pageHighlights: TextHighlight[],
  isTargetPage: boolean,
  activeIndexOnPage: number | null,
  pageMatchCounterRef: { count: number }
): React.ReactNode {
  const trimmed = query.trim();

  // Priority 1: Active search query matches
  if (trimmed.length >= 2) {
    const lowerText = text.toLocaleLowerCase('pl');
    const lowerQuery = trimmed.toLocaleLowerCase('pl');
    const parts: React.ReactNode[] = [];
    let cursor = 0;
    let matchIdx = lowerText.indexOf(lowerQuery, cursor);

    if (matchIdx === -1) return text;

    while (matchIdx !== -1) {
      if (matchIdx > cursor) {
        parts.push(text.slice(cursor, matchIdx));
      }
      const currentMatchNumber = pageMatchCounterRef.count;
      pageMatchCounterRef.count += 1;
      const isActive = isTargetPage && activeIndexOnPage === currentMatchNumber;

      parts.push(
        <mark
          key={`${matchIdx}-${currentMatchNumber}`}
          data-active-match={isActive ? 'true' : undefined}
          className={isActive ? 'folio-reader-mark folio-reader-mark-active' : 'folio-reader-mark'}
        >
          {text.slice(matchIdx, matchIdx + trimmed.length)}
        </mark>
      );

      cursor = matchIdx + trimmed.length;
      matchIdx = lowerText.indexOf(lowerQuery, cursor);
    }

    if (cursor < text.length) {
      parts.push(text.slice(cursor));
    }
    return parts;
  }

  // Priority 2: Saved user highlights on this page
  if (pageHighlights.length === 0) return text;

  const lowerText = text.toLocaleLowerCase('pl');
  const spans: { start: number; end: number; hl: TextHighlight }[] = [];

  for (const hl of pageHighlights) {
    const needle = hl.text.trim().toLocaleLowerCase('pl');
    if (needle.length < 3) continue;
    const idx = lowerText.indexOf(needle);
    if (idx !== -1) {
      spans.push({ start: idx, end: idx + needle.length, hl });
    }
  }

  if (spans.length === 0) return text;

  spans.sort((a, b) => a.start - b.start);
  const parts: React.ReactNode[] = [];
  let cursor = 0;

  for (const span of spans) {
    if (span.start < cursor) continue;
    if (span.start > cursor) {
      parts.push(text.slice(cursor, span.start));
    }
    const cls = HIGHLIGHT_COLOR_META[span.hl.color]?.className ?? 'folio-hl-amber';
    parts.push(
      <mark key={span.hl.id} className={cls} title={span.hl.note || undefined}>
        {text.slice(span.start, span.end)}
      </mark>
    );
    cursor = span.end;
  }

  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }
  return parts;
}

export const ReaderReflowView: React.FC<ReaderReflowViewProps> = ({
  pages,
  totalPages,
  isIndexing,
  fontFamily,
  fontSize,
  fontWeight,
  lineHeight,
  letterSpacing,
  textAlign,
  paragraphSpacing,
  columnWidth,
  highlights,
  searchQuery,
  activeMatchPage,
  activeMatchIndexOnPage,
  onBecomeVisible,
  onSwitchToOriginal,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !onBecomeVisible) return;

    const sections = Array.from(container.querySelectorAll<HTMLElement>('[data-reader-page]'));
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          const num = Number(visible[0].target.getAttribute('data-reader-page'));
          if (Number.isFinite(num) && num >= 1) {
            onBecomeVisible(num);
          }
        }
      },
      { rootMargin: '-15% 0px -65% 0px', threshold: 0 }
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, [pages.length, onBecomeVisible]);

  // Scroll active search mark into view when jumping matches
  useEffect(() => {
    const container = containerRef.current;
    if (!container || activeMatchPage === null || activeMatchIndexOnPage === null) return;
    const activeMark = container.querySelector<HTMLElement>('mark[data-active-match="true"]');
    if (activeMark) {
      activeMark.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeMatchPage, activeMatchIndexOnPage]);

  return (
    <div
      ref={containerRef}
      data-testid="reader-reflow-view"
      className={`mx-auto w-full ${COLUMN_WIDTH_CLASS[columnWidth]} px-5 py-8 sm:px-8 sm:py-12 select-text`}
      style={{
        fontFamily: FONT_FAMILY_STYLE[fontFamily],
        fontSize: `${fontSize}px`,
        fontWeight,
        lineHeight,
        letterSpacing: `${letterSpacing}em`,
        textAlign,
      }}
    >
      {pages.length === 0 && isIndexing && (
        <div className="space-y-4 py-12" aria-live="polite">
          <div className="h-7 w-2/3 rounded bg-[var(--surface)]" />
          <div className="h-4 w-full rounded bg-[var(--surface)]" />
          <div className="h-4 w-11/12 rounded bg-[var(--surface)]" />
          <div className="h-4 w-5/6 rounded bg-[var(--surface)]" />
          <p className="pt-2 text-xs font-sans text-[var(--muted)]">
            Przygotowywanie strumienia tekstowego Reader View…
          </p>
        </div>
      )}

      {pages.map((pageData) => {
        const isTargetPage = activeMatchPage === pageData.page;
        const pageHighlights = highlights.filter((h) => h.page === pageData.page);
        const counterRef = { count: 0 };

        return (
          <section
            key={pageData.page}
            data-reader-page={pageData.page}
            data-page-number={pageData.page}
            className="mb-12 scroll-mt-8 border-b border-[var(--border)] pb-10 last:border-b-0"
          >
            <div className="mb-6 flex items-center justify-between font-sans text-xs text-[var(--muted)] text-left tracking-normal font-normal">
              <span className="font-mono tabular-nums">
                Strona {pageData.page} z {totalPages}
              </span>
              <button
                type="button"
                onClick={() => onSwitchToOriginal(pageData.page)}
                className="hover:text-[var(--accent)] transition-colors cursor-pointer"
              >
                Zobacz oryginał
              </button>
            </div>

            {pageData.blocks.length === 0 ? (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 font-sans text-sm text-[var(--fg-secondary)] text-left tracking-normal font-normal">
                <div className="flex items-start gap-3">
                  <FileImage className="mt-0.5 h-4 w-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-[var(--fg)]">
                      Brak warstwy tekstowej na stronie {pageData.page}
                    </p>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      Ta strona prawdopodobnie zawiera skan lub samą grafikę. Przełącz się na tryb
                      oryginalny, aby obejrzeć ją w wybranym motywie kolorystycznym.
                    </p>
                    <button
                      type="button"
                      onClick={() => onSwitchToOriginal(pageData.page)}
                      className="mt-3 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      Otwórz stronę {pageData.page} w trybie oryginalnym
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className={`${PARAGRAPH_SPACING_CLASS[paragraphSpacing]} text-[var(--fg)]`}>
                {pageData.blocks.map((block) => {
                  const content = renderWithSearchOrHighlights(
                    block.text,
                    searchQuery,
                    pageHighlights,
                    isTargetPage,
                    activeMatchIndexOnPage,
                    counterRef
                  );

                  if (block.kind === 'heading1') {
                    return (
                      <h1
                        key={block.id}
                        className="mt-2 mb-3 text-left text-[1.45em] font-bold leading-[1.25] tracking-tight text-[var(--fg)] [text-wrap:balance]"
                      >
                        {content}
                      </h1>
                    );
                  }
                  if (block.kind === 'heading2') {
                    return (
                      <h2
                        key={block.id}
                        className="mt-5 mb-2 text-left text-[1.15em] font-semibold leading-[1.35] text-[var(--fg-secondary)]"
                      >
                        {content}
                      </h2>
                    );
                  }
                  if (block.kind === 'list-item') {
                    return (
                      <p key={block.id} className="pl-4 text-[var(--fg)]">
                        {content}
                      </p>
                    );
                  }
                  return (
                    <p key={block.id} className="text-[var(--fg)]">
                      {content}
                    </p>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}

      {isIndexing && pages.length > 0 && pages.length < totalPages && (
        <p className="py-4 text-center font-sans text-xs text-[var(--muted)] font-mono tabular-nums">
          Indeksowanie pozostałych stron ({pages.length} / {totalPages})…
        </p>
      )}
    </div>
  );
};
