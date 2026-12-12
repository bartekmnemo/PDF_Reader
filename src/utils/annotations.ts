import type { HighlightColor, PageBookmark, TextHighlight } from '../types/reader';

export interface ContentBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  cropped: boolean;
}

export const HIGHLIGHT_COLOR_META: Record<
  HighlightColor,
  { label: string; dotHex: string; className: string }
> = {
  amber: { label: 'Złoty', dotHex: '#EAB308', className: 'folio-hl-amber' },
  mint: { label: 'Miętowy', dotHex: '#34D399', className: 'folio-hl-mint' },
  sky: { label: 'Błękitny', dotHex: '#38BDF8', className: 'folio-hl-sky' },
  rose: { label: 'Różowy', dotHex: '#FB7185', className: 'folio-hl-rose' },
};

export const HIGHLIGHT_COLORS: HighlightColor[] = ['amber', 'mint', 'sky', 'rose'];

/**
 * Groups 1-based page numbers into single-page rows or two-page open-book spreads.
 */
export function groupPagesIntoSpreads(totalPages: number, layout: 'single' | 'spread'): number[][] {
  if (totalPages <= 0) return [];
  const rows: number[][] = [];
  if (layout === 'single') {
    for (let p = 1; p <= totalPages; p++) {
      rows.push([p]);
    }
    return rows;
  }
  for (let p = 1; p <= totalPages; p += 2) {
    if (p + 1 <= totalPages) {
      rows.push([p, p + 1]);
    } else {
      rows.push([p]);
    }
  }
  return rows;
}

/**
 * Scans an RGBA image buffer (from a rendered PDF canvas) to detect the tight bounding box
 * of non-white ink, adding clean breathing padding so white PDF margins can be cropped safely.
 */
export function detectContentBounds(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  options?: { whiteThreshold?: number; padPx?: number; step?: number }
): ContentBounds {
  const whiteThreshold = options?.whiteThreshold ?? 242;
  const padPx = options?.padPx ?? Math.round(Math.min(width, height) * 0.03);
  const step = Math.max(1, options?.step ?? 2);

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += step) {
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x += step) {
      const idx = rowOffset + x * 4;
      const a = rgba[idx + 3];
      if (a < 16) continue;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      if (r < whiteThreshold || g < whiteThreshold || b < whiteThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Blank or nearly empty page — do not crop
  if (maxX <= minX || maxY <= minY) {
    return {
      left: 0,
      top: 0,
      right: width,
      bottom: height,
      width,
      height,
      cropped: false,
    };
  }

  const left = Math.max(0, minX - padPx);
  const top = Math.max(0, minY - padPx);
  const right = Math.min(width, maxX + padPx);
  const bottom = Math.min(height, maxY + padPx);
  const cropW = right - left;
  const cropH = bottom - top;

  // Avoid extreme over-cropping on nearly-blank cover pages (must keep at least 35% width & 20% height)
  if (cropW < width * 0.35 || cropH < height * 0.2) {
    return {
      left: 0,
      top: 0,
      right: width,
      bottom: height,
      width,
      height,
      cropped: false,
    };
  }

  const savedRatio = 1 - (cropW * cropH) / (width * height);
  if (savedRatio < 0.04) {
    return {
      left: 0,
      top: 0,
      right: width,
      bottom: height,
      width,
      height,
      cropped: false,
    };
  }

  return {
    left,
    top,
    right,
    bottom,
    width: cropW,
    height: cropH,
    cropped: true,
  };
}

/**
 * Formats document bookmarks and highlights into clean, portable Markdown
 * ready for Obsidian, Notion, or GitHub notes.
 */
export function exportAnnotationsToMarkdown(
  title: string,
  bookmarks: PageBookmark[],
  highlights: TextHighlight[]
): string {
  const lines: string[] = [];
  lines.push(`# ${title}`);
  lines.push('');
  lines.push(`*Wyeksportowano z Folio · ${new Date().toLocaleDateString('pl-PL')}*`);
  lines.push('');

  const sortedBookmarks = [...bookmarks].sort((a, b) => a.page - b.page);
  const sortedHighlights = [...highlights].sort((a, b) => a.page - b.page || a.createdAt - b.createdAt);

  if (sortedBookmarks.length > 0) {
    lines.push('## Zakładki');
    lines.push('');
    for (const bm of sortedBookmarks) {
      const labelSuffix = bm.label.trim() ? ` — ${bm.label.trim()}` : '';
      lines.push(`- **Strona ${bm.page}**${labelSuffix}`);
    }
    lines.push('');
  }

  if (sortedHighlights.length > 0) {
    lines.push('## Zakreślenia i notatki');
    lines.push('');
    for (const hl of sortedHighlights) {
      const colorName = HIGHLIGHT_COLOR_META[hl.color]?.label ?? hl.color;
      lines.push(`### Strona ${hl.page} (${colorName})`);
      lines.push('');
      const quoted = hl.text
        .split('\n')
        .map((l) => `> ${l}`)
        .join('\n');
      lines.push(quoted);
      if (hl.note.trim()) {
        lines.push('');
        lines.push(`**Notatka:** ${hl.note.trim()}`);
      }
      lines.push('');
    }
  }

  if (sortedBookmarks.length === 0 && sortedHighlights.length === 0) {
    lines.push('*Brak zapisanych zakładek ani zakreśleń dla tego dokumentu.*');
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}
