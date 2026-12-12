import React, { useEffect, useState } from 'react';
import { Copy, Highlighter, Sparkles } from 'lucide-react';
import type { HighlightColor } from '../types/reader';
import { HIGHLIGHT_COLORS, HIGHLIGHT_COLOR_META } from '../utils/annotations';
import { cleanCopiedText } from '../utils/textProcessing';

interface SelectionCopyBarProps {
  containerRef: React.RefObject<HTMLElement | null>;
  smartCopyEnabled: boolean;
  fallbackPage: number;
  onCopied: (message: string) => void;
  onAddHighlight: (payload: { page: number; text: string; color: HighlightColor }) => void;
}

interface FloatingPos {
  top: number;
  left: number;
  rawText: string;
  page: number;
}

function findPageNumberForNode(node: Node | null, fallbackPage: number): number {
  let current: Node | null = node;
  while (current) {
    if (current instanceof HTMLElement) {
      const attr = current.getAttribute('data-page-number');
      if (attr) {
        const parsed = Number(attr);
        if (Number.isFinite(parsed) && parsed >= 1) return parsed;
      }
    }
    current = current.parentNode;
  }
  return fallbackPage;
}

export const SelectionCopyBar: React.FC<SelectionCopyBarProps> = ({
  containerRef,
  smartCopyEnabled,
  fallbackPage,
  onCopied,
  onAddHighlight,
}) => {
  const [floating, setFloating] = useState<FloatingPos | null>(null);

  useEffect(() => {
    const updateSelection = () => {
      const container = containerRef.current;
      const sel = window.getSelection();
      if (!container || !sel || sel.isCollapsed || sel.rangeCount === 0) {
        setFloating(null);
        return;
      }

      const rawText = sel.toString();
      if (!rawText || rawText.trim().length < 2) {
        setFloating(null);
        return;
      }

      const range = sel.getRangeAt(0);
      if (!container.contains(range.commonAncestorContainer)) {
        setFloating(null);
        return;
      }

      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setFloating(null);
        return;
      }

      const barHalfWidth = 178;
      const clampedLeft = Math.min(
        window.innerWidth - barHalfWidth - 12,
        Math.max(barHalfWidth + 12, rect.left + rect.width / 2)
      );
      const top = Math.max(64, rect.top - 50);
      const page = findPageNumberForNode(range.startContainer, fallbackPage);

      setFloating({ top, left: clampedLeft, rawText, page });
    };

    const handleCopyEvent = (e: ClipboardEvent) => {
      if (!smartCopyEnabled) return;
      const container = containerRef.current;
      const sel = window.getSelection();
      if (!container || !sel || sel.isCollapsed || sel.rangeCount === 0) return;
      if (!container.contains(sel.getRangeAt(0).commonAncestorContainer)) return;

      const raw = sel.toString();
      if (!raw.trim()) return;

      const result = cleanCopiedText(raw);
      if (e.clipboardData) {
        e.preventDefault();
        e.clipboardData.setData('text/plain', result.text);
        const detail =
          result.removedLineBreaks > 0
            ? ` (usunięto ${result.removedLineBreaks} łamań wiersza)`
            : '';
        onCopied(`Skopiowano czysty tekst${detail}`);
      }
    };

    document.addEventListener('selectionchange', updateSelection);
    document.addEventListener('copy', handleCopyEvent);
    window.addEventListener('scroll', updateSelection, true);

    return () => {
      document.removeEventListener('selectionchange', updateSelection);
      document.removeEventListener('copy', handleCopyEvent);
      window.removeEventListener('scroll', updateSelection, true);
    };
  }, [containerRef, smartCopyEnabled, fallbackPage, onCopied]);

  const copyText = async (mode: 'clean' | 'raw') => {
    if (!floating) return;
    const payload = mode === 'clean' ? cleanCopiedText(floating.rawText) : null;
    const textToWrite = payload ? payload.text : floating.rawText;

    try {
      await navigator.clipboard.writeText(textToWrite);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = textToWrite;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    if (mode === 'clean' && payload) {
      const suffix =
        payload.removedLineBreaks > 0
          ? ` — usunięto ${payload.removedLineBreaks} łamań wiersza`
          : '';
      onCopied(`Skopiowano czysty tekst${suffix}`);
    } else {
      onCopied('Skopiowano oryginalny tekst');
    }

    window.getSelection()?.removeAllRanges();
    setFloating(null);
  };

  const handleHighlight = (color: HighlightColor) => {
    if (!floating) return;
    const cleaned = cleanCopiedText(floating.rawText).text;
    if (!cleaned) return;
    onAddHighlight({
      page: floating.page,
      text: cleaned,
      color,
    });
    window.getSelection()?.removeAllRanges();
    setFloating(null);
  };

  if (!floating) return null;

  return (
    <div
      role="toolbar"
      aria-label="Opcje kopiowania i zakreślania tekstu"
      style={{
        top: `${floating.top}px`,
        left: `${floating.left}px`,
        transform: 'translateX(-50%)',
      }}
      className="fixed z-50 flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] p-1 shadow-xl"
      onMouseDown={(e) => e.preventDefault()}
    >
      <button
        type="button"
        onClick={() => copyText('clean')}
        className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap cursor-pointer"
      >
        <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Kopiuj czysty</span>
      </button>
      <button
        type="button"
        onClick={() => copyText('raw')}
        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] transition-colors whitespace-nowrap cursor-pointer"
      >
        <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Surowy</span>
      </button>

      <span className="mx-0.5 h-4 w-px bg-[var(--border)]" aria-hidden="true" />

      <div className="flex items-center gap-1 px-1" role="group" aria-label="Zakreśl kolorem">
        <Highlighter className="h-3.5 w-3.5 text-[var(--muted)] shrink-0 mr-0.5" aria-hidden="true" />
        {HIGHLIGHT_COLORS.map((color) => {
          const meta = HIGHLIGHT_COLOR_META[color];
          return (
            <button
              key={color}
              type="button"
              onClick={() => handleHighlight(color)}
              aria-label={`Zakreśl na kolor ${meta.label.toLowerCase()}`}
              title={`Zakreśl: ${meta.label}`}
              className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
            >
              <span
                className="h-3.5 w-3.5 rounded-full border border-black/25"
                style={{ backgroundColor: meta.dotHex }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};
