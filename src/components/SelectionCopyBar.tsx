import React, { useEffect, useState } from 'react';
import { Copy, Sparkles } from 'lucide-react';
import { cleanCopiedText } from '../utils/textProcessing';

interface SelectionCopyBarProps {
  containerRef: React.RefObject<HTMLElement | null>;
  smartCopyEnabled: boolean;
  onCopied: (message: string) => void;
}

interface FloatingPos {
  top: number;
  left: number;
  rawText: string;
}

export const SelectionCopyBar: React.FC<SelectionCopyBarProps> = ({
  containerRef,
  smartCopyEnabled,
  onCopied,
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

      const barHalfWidth = 136;
      const clampedLeft = Math.min(
        window.innerWidth - barHalfWidth - 12,
        Math.max(barHalfWidth + 12, rect.left + rect.width / 2)
      );
      const top = Math.max(68, rect.top - 48);

      setFloating({ top, left: clampedLeft, rawText });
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
  }, [containerRef, smartCopyEnabled, onCopied]);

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

  if (!floating) return null;

  return (
    <div
      role="toolbar"
      aria-label="Opcje kopiowania zaznaczonego tekstu"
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
        className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] transition-colors whitespace-nowrap cursor-pointer"
      >
        <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Surowy</span>
      </button>
    </div>
  );
};
