import React, { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import type { PageColorMode, ThemeId } from '../types/reader';
import { detectContentBounds, type ContentBounds } from '../utils/annotations';
import { pdfjsLib } from '../utils/pdfEngine';
import { THEMES } from '../utils/themes';

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  theme: ThemeId;
  pageColorMode: PageColorMode;
  cropMargins: boolean;
  searchQuery: string;
  activeMatchIndexOnPage: number | null;
  onBecomeVisible?: (pageNumber: number) => void;
}

export const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  pdfDoc,
  pageNumber,
  scale,
  theme,
  pageColorMode,
  cropMargins,
  searchQuery,
  activeMatchIndexOnPage,
  onBecomeVisible,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);

  const [isNearViewport, setIsNearViewport] = useState(pageNumber <= 2);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: Math.round(595 * scale),
    height: Math.round(842 * scale),
  });
  const [cropBounds, setCropBounds] = useState<ContentBounds | null>(null);
  const [isRendered, setIsRendered] = useState(false);

  // Lazy load trigger when page approaches viewport
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const lazyObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsNearViewport(true);
          }
        }
      },
      { rootMargin: '700px 0px' }
    );
    lazyObserver.observe(el);

    const activeObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.4) {
            onBecomeVisible?.(pageNumber);
          }
        }
      },
      { threshold: [0.4, 0.7] }
    );
    activeObserver.observe(el);

    return () => {
      lazyObserver.disconnect();
      activeObserver.disconnect();
    };
  }, [pageNumber, onBecomeVisible]);

  // Render canvas + PDF.js selectable TextLayer + compute content bounding box for optional margin crop
  useEffect(() => {
    if (!isNearViewport) return;

    let cancelled = false;
    let renderTask: RenderTask | null = null;
    let textLayerInstance: InstanceType<typeof pdfjsLib.TextLayer> | null = null;

    async function renderPage() {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const viewport = page.getViewport({ scale });
        const cssWidth = Math.round(viewport.width);
        const cssHeight = Math.round(viewport.height);
        setDimensions({ width: cssWidth, height: cssHeight });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(viewport.width * dpr);
        canvas.height = Math.round(viewport.height * dpr);
        canvas.style.width = `${cssWidth}px`;
        canvas.style.height = `${cssHeight}px`;

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, viewport.width, viewport.height);

        renderTask = page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        });
        await renderTask.promise;
        if (cancelled) return;

        // Detect tight non-white content bounds in device pixels, then convert to CSS pixels
        try {
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const rawBounds = detectContentBounds(imgData.data, canvas.width, canvas.height, {
            padPx: Math.round(20 * dpr),
            step: Math.max(2, Math.round(2 * dpr)),
          });
          if (rawBounds.cropped) {
            const left = Math.round(rawBounds.left / dpr);
            const top = Math.round(rawBounds.top / dpr);
            const right = Math.min(cssWidth, Math.round(rawBounds.right / dpr));
            const bottom = Math.min(cssHeight, Math.round(rawBounds.bottom / dpr));
            setCropBounds({
              left,
              top,
              right,
              bottom,
              width: Math.max(120, right - left),
              height: Math.max(120, bottom - top),
              cropped: true,
            });
          } else {
            setCropBounds(null);
          }
        } catch {
          setCropBounds(null);
        }

        // Render selectable text layer aligned with canvas
        const textLayerEl = textLayerRef.current;
        if (textLayerEl) {
          textLayerEl.innerHTML = '';
          textLayerEl.style.setProperty('--scale-factor', String(viewport.scale));
          const textContent = await page.getTextContent();
          if (cancelled) return;

          textLayerInstance = new pdfjsLib.TextLayer({
            textContentSource: textContent,
            container: textLayerEl,
            viewport,
          });
          await textLayerInstance.render();
          if (cancelled) return;
        }

        setIsRendered(true);
      } catch (err: unknown) {
        const e = err as { name?: string };
        if (e?.name !== 'RenderingCancelledException' && !cancelled) {
          console.warn(`Failed to render page ${pageNumber}`, err);
        }
      }
    }

    renderPage();

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // ignore cancel errors
      }
      try {
        textLayerInstance?.cancel();
      } catch {
        // ignore
      }
    };
  }, [pdfDoc, pageNumber, scale, isNearViewport]);

  // Apply search highlights onto rendered textLayer spans
  useEffect(() => {
    const textLayerEl = textLayerRef.current;
    if (!textLayerEl || !isRendered) return;

    const spans = Array.from(textLayerEl.querySelectorAll('span'));
    const needle = searchQuery.trim().toLocaleLowerCase('pl');

    let matchCounter = 0;
    for (const span of spans) {
      span.classList.remove('folio-pdf-highlight', 'folio-pdf-highlight-active');
      if (needle.length >= 2) {
        const text = (span.textContent || '').toLocaleLowerCase('pl');
        if (text.includes(needle)) {
          span.classList.add('folio-pdf-highlight');
          if (activeMatchIndexOnPage !== null && matchCounter === activeMatchIndexOnPage) {
            span.classList.add('folio-pdf-highlight-active');
          }
          matchCounter += 1;
        }
      }
    }
  }, [searchQuery, activeMatchIndexOnPage, isRendered]);

  const themeDef = THEMES[theme];
  const activeCrop = cropMargins && cropBounds?.cropped ? cropBounds : null;

  const outerWidth = activeCrop ? activeCrop.width : dimensions.width;
  const outerHeight = activeCrop ? activeCrop.height : dimensions.height;

  const paperStyle: React.CSSProperties =
    pageColorMode === 'original'
      ? { backgroundColor: '#FFFFFF' }
      : pageColorMode === 'soft-dim'
        ? { backgroundColor: '#DAD7CF' }
        : { backgroundColor: themeDef.paperBgHex };

  const canvasStyle: React.CSSProperties =
    pageColorMode === 'original'
      ? { filter: 'none', mixBlendMode: 'normal' }
      : pageColorMode === 'soft-dim'
        ? {
            filter: 'brightness(0.84) contrast(0.96) sepia(0.08)',
            mixBlendMode: 'normal',
          }
        : {
            filter: themeDef.canvasFilter,
            mixBlendMode: themeDef.canvasBlendMode,
          };

  return (
    <div
      ref={wrapperRef}
      data-page-number={pageNumber}
      data-cropped={activeCrop ? 'true' : 'false'}
      data-testid={`pdf-page-${pageNumber}`}
      className="relative shrink-0 scroll-mt-6 overflow-hidden rounded-lg border border-[var(--border)] shadow-sm transition-colors duration-150"
      style={{
        width: `${outerWidth}px`,
        height: `${outerHeight}px`,
        ...paperStyle,
      }}
    >
      {!isRendered && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-[var(--muted)]"
          aria-hidden="true"
        >
          <span className="font-mono tabular-nums">Strona {pageNumber}</span>
        </div>
      )}

      {/* Inner full-page stage translated by crop offset so canvas + TextLayer stay 1:1 pixel aligned */}
      <div
        className="relative"
        style={{
          width: `${dimensions.width}px`,
          height: `${dimensions.height}px`,
          transform: activeCrop ? `translate(-${activeCrop.left}px, -${activeCrop.top}px)` : undefined,
        }}
      >
        <canvas
          ref={canvasRef}
          className="block select-none"
          style={canvasStyle}
        />

        <div
          ref={textLayerRef}
          className="folio-text-layer"
          aria-label={`Warstwa tekstu strony ${pageNumber}`}
        />
      </div>
    </div>
  );
};
