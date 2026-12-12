import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import type { OutlineNode, PageTextData, TextRunInput } from '../types/reader';
import { cleanCopiedText, reconstructReaderBlocks } from './textProcessing';

// Configure local bundled worker (works 100% offline in PWA and on GitHub Pages)
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const loadingTasks = new WeakMap<PDFDocumentProxy, PDFDocumentLoadingTask>();

export interface PdfLoadError {
  code: 'password-required' | 'password-incorrect' | 'invalid-pdf' | 'unknown';
  message: string;
}

export async function destroyPdfDocument(doc: PDFDocumentProxy | null | undefined): Promise<void> {
  if (!doc) return;
  try {
    const task = loadingTasks.get(doc);
    if (task && typeof task.destroy === 'function') {
      await task.destroy();
      loadingTasks.delete(doc);
      return;
    }
    const maybeDestroy = (doc as unknown as { destroy?: () => Promise<void> }).destroy;
    if (typeof maybeDestroy === 'function') {
      await maybeDestroy.call(doc);
      return;
    }
    const maybeCleanup = (doc as unknown as { cleanup?: () => Promise<void> }).cleanup;
    if (typeof maybeCleanup === 'function') {
      await maybeCleanup.call(doc);
    }
  } catch {
    // Ignore teardown errors during unmount or rapid document switching
  }
}

export async function loadPdfDocument(data: Uint8Array, password?: string): Promise<PDFDocumentProxy> {
  // Pass a copy so PDF.js worker transfer doesn't detach caller's buffer
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);

  const loadingTask = pdfjsLib.getDocument({
    data: copy,
    password,
    useSystemFonts: true,
  });

  try {
    const doc = await loadingTask.promise;
    loadingTasks.set(doc, loadingTask);
    return doc;
  } catch (err: unknown) {
    const errorObj = err as { name?: string; code?: number; message?: string };
    if (errorObj?.name === 'PasswordException') {
      if (errorObj.code === 2) {
        const e: PdfLoadError = {
          code: 'password-incorrect',
          message: 'Podane hasło jest nieprawidłowe. Spróbuj ponownie.',
        };
        throw e;
      }
      const e: PdfLoadError = {
        code: 'password-required',
        message: 'Ten dokument PDF jest zabezpieczony hasłem.',
      };
      throw e;
    }
    if (errorObj?.name === 'InvalidPDFException' || errorObj?.name === 'FormatError') {
      const e: PdfLoadError = {
        code: 'invalid-pdf',
        message: 'Nie można otworzyć pliku — wygląda na to, że nie jest to prawidłowy lub kompletny dokument PDF.',
      };
      throw e;
    }
    const e: PdfLoadError = {
      code: 'unknown',
      message: errorObj?.message || 'Wystąpił nieoczekiwany błąd podczas wczytywania dokumentu.',
    };
    throw e;
  }
}

async function resolveDestPage(doc: PDFDocumentProxy, dest: unknown): Promise<number | null> {
  try {
    let explicitDest: unknown[] | null = null;
    if (typeof dest === 'string') {
      explicitDest = (await doc.getDestination(dest)) as unknown[] | null;
    } else if (Array.isArray(dest)) {
      explicitDest = dest;
    }
    if (!explicitDest || explicitDest.length === 0) return null;
    const ref = explicitDest[0];
    if (typeof ref === 'number') {
      return ref + 1;
    }
    if (ref && typeof ref === 'object') {
      const pageIndex = await doc.getPageIndex(ref as Parameters<PDFDocumentProxy['getPageIndex']>[0]);
      return pageIndex + 1;
    }
    return null;
  } catch {
    return null;
  }
}

export async function extractOutline(doc: PDFDocumentProxy): Promise<OutlineNode[]> {
  try {
    const rawOutline = await doc.getOutline();
    if (!rawOutline || rawOutline.length === 0) return [];

    let counter = 0;
    const walk = async (items: Awaited<ReturnType<PDFDocumentProxy['getOutline']>>): Promise<OutlineNode[]> => {
      if (!items) return [];
      const nodes: OutlineNode[] = [];
      for (const item of items) {
        const id = `ol-${counter++}`;
        const page = await resolveDestPage(doc, item.dest);
        const children = item.items && item.items.length > 0 ? await walk(item.items) : [];
        nodes.push({
          id,
          title: item.title?.trim() || 'Bez tytułu',
          page,
          items: children,
        });
      }
      return nodes;
    };

    return await walk(rawOutline);
  } catch {
    return [];
  }
}

export async function extractPageTextData(doc: PDFDocumentProxy, pageNum: number): Promise<PageTextData> {
  const page = await doc.getPage(pageNum);
  const textContent = await page.getTextContent();

  const runs: TextRunInput[] = [];
  const rawParts: string[] = [];

  for (const item of textContent.items) {
    if ('str' in item) {
      const tx = item.transform;
      const height = Math.hypot(tx[2], tx[3]) || item.height || 12;
      runs.push({
        str: item.str,
        x: tx[4],
        y: tx[5],
        width: item.width,
        height,
        hasEOL: Boolean(item.hasEOL),
      });
      rawParts.push(item.str + (item.hasEOL ? '\n' : ' '));
    }
  }

  const rawText = rawParts.join('').trim();
  const blocks = reconstructReaderBlocks(pageNum, runs);
  const cleanText =
    blocks.length > 0
      ? blocks.map((b) => b.text).join('\n\n')
      : cleanCopiedText(rawText).text;

  return {
    page: pageNum,
    rawText,
    cleanText,
    blocks,
  };
}

export async function renderThumbnail(doc: PDFDocumentProxy): Promise<string | null> {
  try {
    const page = await doc.getPage(1);
    const baseViewport = page.getViewport({ scale: 1 });
    const targetWidth = 220;
    const scale = targetWidth / baseViewport.width;
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    return canvas.toDataURL('image/jpeg', 0.78);
  } catch {
    return null;
  }
}

export { pdfjsLib };
