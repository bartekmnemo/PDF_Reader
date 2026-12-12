import type { PageTextData, ReflowBlock, SearchMatch, TextRunInput } from '../types/reader';

export interface CleanCopyResult {
  text: string;
  removedLineBreaks: number;
  mergedHyphens: number;
}

const POLISH_LOWER = 'a-ząćęłńóśźż';
const POLISH_LETTER = 'a-zA-ZąćęłńóśźżĄĆĘŁŃÓŚŹŻ';

/**
 * Cleans copied text from PDFs:
 * - Merges words split with a trailing hyphen across line breaks (including Polish diacritics)
 * - Removes artificial hard line breaks inside paragraphs
 * - Preserves intentional paragraph breaks (blank lines) and bullet/numbered list items
 * - Collapses stray multi-spaces
 */
export function cleanCopiedText(raw: string): CleanCopyResult {
  if (!raw) {
    return { text: '', removedLineBreaks: 0, mergedHyphens: 0 };
  }

  let normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // Trim trailing whitespace on each line
  normalized = normalized
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n');

  // Protect real paragraph breaks (2+ newlines)
  const PARA_TOKEN = '\u0000PARA\u0000';
  const LIST_TOKEN = '\u0000LIST\u0000';

  normalized = normalized.replace(/\n{2,}/g, PARA_TOKEN);

  // Protect line breaks immediately before bullet or numbered list markers
  normalized = normalized.replace(/\n(?=[ \t]*(?:[•●▪‣–—*-]|\d{1,3}[.)])[ \t]+)/g, LIST_TOKEN);

  // Merge hyphenated words split across a line break: "archi-\ntektura" -> "architektura"
  let mergedHyphens = 0;
  const hyphenRegex = new RegExp(`([${POLISH_LETTER}])-[ \\t]*\\n[ \\t]*([${POLISH_LOWER}])`, 'g');
  normalized = normalized.replace(hyphenRegex, (_match, left: string, right: string) => {
    mergedHyphens += 1;
    return `${left}${right}`;
  });

  // Replace remaining single line breaks inside paragraphs with a single space
  let removedLineBreaks = 0;
  normalized = normalized.replace(/[ \t]*\n[ \t]*/g, () => {
    removedLineBreaks += 1;
    return ' ';
  });

  // Restore protected paragraph and list line breaks
  normalized = normalized.replace(new RegExp(PARA_TOKEN, 'g'), '\n\n');
  normalized = normalized.replace(new RegExp(LIST_TOKEN, 'g'), '\n');

  // Collapse excess inline whitespace while preserving newlines
  const cleaned = normalized
    .split('\n')
    .map((line) => line.replace(/[ \t]{2,}/g, ' ').trim())
    .join('\n')
    .trim();

  return {
    text: cleaned,
    removedLineBreaks: removedLineBreaks + mergedHyphens,
    mergedHyphens,
  };
}

interface VisualLine {
  y: number;
  height: number;
  xStart: number;
  xEnd: number;
  text: string;
}

function computeMedian(values: number[]): number {
  if (values.length === 0) return 12;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function isListLine(text: string): boolean {
  return /^(?:[•●▪‣–—*-]|\d{1,3}[.)])\s+/.test(text.trim());
}

/**
 * Reconstructs structured semantic blocks (headings, paragraphs, list items)
 * from raw PDF.js positioned text runs for Reader View reflow.
 */
export function reconstructReaderBlocks(page: number, runs: TextRunInput[]): ReflowBlock[] {
  const nonEmptyRuns = runs.filter((r) => r.str.trim().length > 0);
  if (nonEmptyRuns.length === 0) {
    return [];
  }

  // Group runs into visual lines by baseline Y proximity (PDF coordinate system: higher Y = higher on page)
  const sortedRuns = [...nonEmptyRuns].sort((a, b) => {
    const tolerance = Math.max(2, Math.min(a.height, b.height) * 0.45);
    if (Math.abs(a.y - b.y) > tolerance) {
      return b.y - a.y; // top to bottom
    }
    return a.x - b.x; // left to right
  });

  const lines: VisualLine[] = [];
  for (const run of sortedRuns) {
    const h = Math.max(6, run.height || 12);
    const lastLine = lines[lines.length - 1];
    const tolerance = Math.max(2.5, Math.min(h, lastLine?.height ?? h) * 0.45);

    if (lastLine && Math.abs(lastLine.y - run.y) <= tolerance) {
      const gap = run.x - lastLine.xEnd;
      const needsSpace =
        gap > h * 0.16 &&
        !lastLine.text.endsWith(' ') &&
        !run.str.startsWith(' ') &&
        !/^[.,;:!?)]/.test(run.str);
      lastLine.text += (needsSpace ? ' ' : '') + run.str;
      lastLine.xEnd = Math.max(lastLine.xEnd, run.x + run.width);
      lastLine.height = Math.max(lastLine.height, h);
    } else {
      lines.push({
        y: run.y,
        height: h,
        xStart: run.x,
        xEnd: run.x + run.width,
        text: run.str,
      });
    }
  }

  const trimmedLines = lines
    .map((l) => ({ ...l, text: l.text.replace(/\s+/g, ' ').trim() }))
    .filter((l) => l.text.length > 0);

  if (trimmedLines.length === 0) return [];

  const bodyMedianHeight = computeMedian(trimmedLines.map((l) => l.height));
  const maxLineWidth = Math.max(...trimmedLines.map((l) => l.xEnd - l.xStart), 100);

  // Measure the page's natural body line-step (e.g. 1.4x - 1.75x leading) so normal wrapped lines
  // merge seamlessly into continuous paragraphs while larger paragraph gaps split cleanly.
  const bodyGaps: number[] = [];
  for (let i = 1; i < trimmedLines.length; i++) {
    const prev = trimmedLines[i - 1];
    const curr = trimmedLines[i];
    const prevIsBody = prev.height / bodyMedianHeight < 1.16 && !isListLine(prev.text);
    const currIsBody = curr.height / bodyMedianHeight < 1.16 && !isListLine(curr.text);
    if (prevIsBody && currIsBody) {
      const gap = prev.y - curr.y;
      if (gap >= bodyMedianHeight * 0.85 && gap <= bodyMedianHeight * 2.2) {
        bodyGaps.push(gap);
      }
    }
  }
  const medianBodyGap = bodyGaps.length > 0 ? computeMedian(bodyGaps) : bodyMedianHeight * 1.45;
  const paragraphBreakGap = Math.max(medianBodyGap * 1.28, bodyMedianHeight * 1.9);

  const blocks: ReflowBlock[] = [];
  let bufferKind: ReflowBlock['kind'] | null = null;
  let bufferLines: string[] = [];
  let prevLine: VisualLine | null = null;

  const flushBuffer = () => {
    if (!bufferKind || bufferLines.length === 0) return;
    const rawJoined = bufferLines.join('\n');
    const finalText =
      bufferKind === 'paragraph' || bufferKind === 'list-item'
        ? cleanCopiedText(rawJoined).text
        : bufferLines.join(' ').replace(/\s+/g, ' ').trim();
    if (finalText.length > 0) {
      blocks.push({
        id: `p${page}-b${blocks.length}`,
        page,
        kind: bufferKind,
        text: finalText,
      });
    }
    bufferKind = null;
    bufferLines = [];
  };

  for (const line of trimmedLines) {
    const ratio = line.height / bodyMedianHeight;
    let kind: ReflowBlock['kind'] = 'paragraph';

    if (ratio >= 1.42 && line.text.length <= 120) {
      kind = 'heading1';
    } else if (ratio >= 1.16 && line.text.length <= 110) {
      kind = 'heading2';
    } else if (isListLine(line.text)) {
      kind = 'list-item';
    }

    const verticalGap = prevLine ? prevLine.y - line.y : 0;
    const headingLineStep = prevLine ? prevLine.height * 1.55 : bodyMedianHeight * 1.55;
    const prevWasShortSentenceEnd =
      prevLine !== null &&
      prevLine.xEnd - prevLine.xStart < maxLineWidth * 0.68 &&
      /[.!?:»”"]$/.test(prevLine.text);

    const isContinuationList =
      bufferKind === 'list-item' &&
      kind === 'paragraph' &&
      verticalGap <= paragraphBreakGap &&
      line.xStart >= (prevLine?.xStart ?? 0) - 4;

    const shouldStartNewBlock =
      bufferKind === null ||
      kind === 'heading1' ||
      kind === 'heading2' ||
      kind === 'list-item' ||
      bufferKind === 'heading1' ||
      bufferKind === 'heading2' ||
      verticalGap > paragraphBreakGap ||
      (bufferKind === 'paragraph' && prevWasShortSentenceEnd);

    if (shouldStartNewBlock && !isContinuationList) {
      // Allow multi-line headings of the exact same heading level if closely stacked
      const isContinuationHeading =
        (kind === 'heading1' || kind === 'heading2') &&
        bufferKind === kind &&
        verticalGap <= headingLineStep;

      if (!isContinuationHeading) {
        flushBuffer();
        bufferKind = kind;
      }
    }

    bufferLines.push(line.text);
    prevLine = line;
  }

  flushBuffer();
  return blocks;
}

/**
 * Full-text case-insensitive search across all extracted PDF pages with context snippets.
 */
export function searchPages(pages: PageTextData[], query: string, maxResults = 250): SearchMatch[] {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const needle = trimmed.toLocaleLowerCase('pl');
  const results: SearchMatch[] = [];

  for (const pageData of pages) {
    const haystack = pageData.cleanText;
    if (!haystack) continue;
    const lowerHaystack = haystack.toLocaleLowerCase('pl');

    let fromIndex = 0;
    let matchIndexOnPage = 0;

    while (fromIndex < lowerHaystack.length) {
      const idx = lowerHaystack.indexOf(needle, fromIndex);
      if (idx === -1) break;

      const beforeStart = Math.max(0, idx - 34);
      const afterEnd = Math.min(haystack.length, idx + trimmed.length + 46);

      const snippetBefore = (beforeStart > 0 ? '…' : '') + haystack.slice(beforeStart, idx).replace(/\s+/g, ' ');
      const matchedText = haystack.slice(idx, idx + trimmed.length);
      const snippetAfter =
        haystack.slice(idx + trimmed.length, afterEnd).replace(/\s+/g, ' ') + (afterEnd < haystack.length ? '…' : '');

      results.push({
        id: `m-${pageData.page}-${matchIndexOnPage}`,
        page: pageData.page,
        matchIndexOnPage,
        snippetBefore,
        matchedText,
        snippetAfter,
      });

      matchIndexOnPage += 1;
      fromIndex = idx + Math.max(1, needle.length);

      if (results.length >= maxResults) {
        return results;
      }
    }
  }

  return results;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export function formatRelativeTimePl(timestamp: number, now: number = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 60) return 'przed chwilą';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min temu`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} godz. temu`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'wczoraj';
  if (diffDays < 7) return `${diffDays} dni temu`;
  return new Date(timestamp).toLocaleDateString('pl-PL', {
    day: 'numeric',
    month: 'short',
  });
}
