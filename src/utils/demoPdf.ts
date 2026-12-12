import { PDFArray, PDFDocument, PDFName, PDFNumber, PDFString, StandardFonts, rgb } from 'pdf-lib';

export const DEMO_DOC_ID = 'folio_demo_guide_v1';
export const DEMO_DOC_TITLE = 'Sztuka Spokojnego Czytania — Przewodnik Folio';
export const DEMO_DOC_FILENAME = 'Folio-Przewodnik-Czytania.pdf';

interface ChapterSpec {
  title: string;
  subtitle: string;
  paragraphs: string[];
  bullets?: string[];
  drawVisual?: 'luminance-chart' | 'reading-diagram';
}

// Note: pdf-lib StandardFonts use WinAnsi encoding, so sample PDF text uses clean ASCII / Latin-1 characters
// while full Unicode Polish PDFs uploaded by the user are rendered natively by PDF.js with embedded fonts.
const CHAPTERS: ChapterSpec[] = [
  {
    title: '1. The Craft of Calm Digital Reading',
    subtitle: 'Why thoughtfully calibrated dark palettes outperform harsh inversion',
    paragraphs: [
      'Most browser PDF viewers treat documents as bright white sheets floating inside a dark frame. When you read technical books, research papers, or long essays late in the evening, that sudden slab of maximum-luminance white strains your eyes within minutes.',
      'Folio solves this completely locally inside your browser. Your PDF files never leave your computer: Mozilla PDF.js renders pages in a dedicated Web Worker while calibrated tonal filters map harsh white backgrounds onto matte Graphite, Arctic Nord, Warm Night, or editorial Sepia surfaces.',
      'Below is a calibrated contrast reference diagram. Try switching between the four themes and the Image Protection mode in the top toolbar to see how text stays crisp while color bars remain balanced instead of turning into a harsh photo negative.',
    ],
    drawVisual: 'luminance-chart',
  },
  {
    title: '2. Smart Copy & De-Hyphenation',
    subtitle: 'Clean quotes without broken line wraps or split words',
    paragraphs: [
      'Copying text from multi-column or narrowly typeset PDFs is notoriously frustrat-\ning because every visual line ends with a hard newline character. Even worse, long words split across lines with trailing hyphens such as typo-\ngraphy, architec-\nture, or comfort-\nable stay broken when pasted into your notes.',
      'With Smart Copy enabled in Folio, selecting any passage and pressing Ctrl+C (or clicking the floating copy bar) automatically merges hyphenated line breaks and joins fragmented sentences back into clean, continuous prose while preserving intentional paragraph breaks.',
      'Try selecting the first paragraph on this page right now! Notice how Folio removes the artificial line wraps and seamlessly repairs the split words when you copy.',
    ],
    bullets: [
      '- Merges hyphenated words split across visual line breaks automatically.',
      '- Preserves blank lines between paragraphs and structured bullet lists.',
      '- Offers a one-click Raw Copy toggle whenever exact line breaks matter.',
    ],
  },
  {
    title: '3. Reader View Reflow & Typography',
    subtitle: 'Transform rigid fixed-layout pages into an adaptive e-book stream',
    paragraphs: [
      'Fixed-layout PDFs are designed for printed A4 or Letter paper, which often forces endless zooming and horizontal panning on laptops or tablets. Switching to Reader View extracts the underlying text runs, detects heading hierarchy, and reflows every page into clean semantic HTML.',
      'In Reader View you control the entire reading rhythm: choose classic editorial Source Serif 4 for long books, crisp Plus Jakarta Sans for documentation, or JetBrains Mono for dense technical notes. Adjust font size, line height, and comfortable 60-to-75 character column measure on the fly.',
      'Your current page position stays synchronized between Original PDF mode and Reader View, so you can jump back to inspect complex tables, formulas, or figures at any moment without losing your place.',
    ],
    drawVisual: 'reading-diagram',
  },
  {
    title: '4. Local-First Privacy & Offline PWA',
    subtitle: 'Static GitHub Pages hosting with zero server uploads',
    paragraphs: [
      'Because every byte of PDF parsing, full-text indexing, and rendering happens strictly inside your browser, Folio requires no backend server, no user accounts, and no cloud uploads. You can host it directly on GitHub Pages and still keep 100% private local processing.',
      'Recent documents and lightweight first-page thumbnails are stored locally in your browser IndexedDB, while reading progress, zoom levels, and theme preferences live in localStorage. Closing the tab or refreshing brings you right back to the exact page where you stopped.',
      'Installing Folio as a Progressive Web App (PWA) caches the application shell and the local PDF.js worker so you can read documents on a flight or train completely offline.',
    ],
  },
  {
    title: '5. Navigation, Outline & Search Reference',
    subtitle: 'Keyboard shortcuts and rapid full-text lookup across pages',
    paragraphs: [
      'Press Ctrl+F at any time to open the full-text search panel and locate phrases across every page of the document. Matches display surrounding context snippets and jump straight to the relevant page with clear highlights.',
      'Documents that embed a Table of Contents expose their complete chapter hierarchy inside the Outline sidebar. If a PDF has no embedded outline, Folio gracefully provides quick page navigation.',
    ],
    bullets: [
      '- Arrow Left / Arrow Right: Move to previous or next page.',
      '- Plus (+) / Minus (-): Zoom in or out in Original PDF mode.',
      '- Ctrl+F (or /): Focus full-text document search.',
      '- Key R: Toggle instantly between Original PDF and Reader View.',
      '- Key B: Show or hide the Outline & Search sidebar.',
    ],
  },
];

function wrapTextLines(text: string, maxChars: number): string[] {
  const result: string[] = [];
  const forcedSegments = text.split('\n');
  for (const segment of forcedSegments) {
    const words = segment.split(' ');
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
      } else if ((current + ' ' + word).length <= maxChars) {
        current += ' ' + word;
      } else {
        result.push(current);
        current = word;
      }
    }
    if (current) result.push(current);
  }
  return result;
}

/**
 * Generates a genuine multi-page PDF with real embedded PDF Outlines (bookmarks),
 * structured typography, hyphenated line wraps, and vector diagrams for testing.
 */
export async function generateDemoPdfBytes(): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(DEMO_DOC_TITLE);
  pdfDoc.setAuthor('Folio Reader');
  pdfDoc.setSubject('Sample document demonstrating dark themes, Reader View, smart copy, outline, and search');

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontSerif = await pdfDoc.embedFont(StandardFonts.TimesRoman);

  const pageWidth = 595.28; // A4 width
  const pageHeight = 841.89; // A4 height
  const marginX = 62;
  const pageRefs: { title: string; ref: ReturnType<typeof pdfDoc.addPage>['ref'] }[] = [];

  CHAPTERS.forEach((chapter, index) => {
    const page = pdfDoc.addPage([pageWidth, pageHeight]);
    pageRefs.push({ title: chapter.title, ref: page.ref });

    // Subtle top editorial rule & header kicker
    page.drawText('FOLIO SAMPLE EDITION  /  LOCAL READING GUIDE', {
      x: marginX,
      y: pageHeight - 54,
      size: 8.5,
      font: fontBold,
      color: rgb(0.38, 0.42, 0.48),
    });

    page.drawLine({
      start: { x: marginX, y: pageHeight - 64 },
      end: { x: pageWidth - marginX, y: pageHeight - 64 },
      thickness: 0.75,
      color: rgb(0.82, 0.84, 0.88),
    });

    // Chapter heading (large size -> detected as heading1 in Reader View)
    let cursorY = pageHeight - 108;
    page.drawText(chapter.title, {
      x: marginX,
      y: cursorY,
      size: 21,
      font: fontBold,
      color: rgb(0.09, 0.11, 0.15),
    });

    cursorY -= 26;
    page.drawText(chapter.subtitle, {
      x: marginX,
      y: cursorY,
      size: 13.5,
      font: fontRegular,
      color: rgb(0.24, 0.36, 0.56),
    });

    cursorY -= 32;

    // Body paragraphs
    for (const para of chapter.paragraphs) {
      const lines = wrapTextLines(para, 74);
      for (const line of lines) {
        page.drawText(line, {
          x: marginX,
          y: cursorY,
          size: 11.5,
          font: fontSerif,
          color: rgb(0.14, 0.16, 0.2),
        });
        cursorY -= 18;
      }
      cursorY -= 12;
    }

    // Optional bullets
    if (chapter.bullets && chapter.bullets.length > 0) {
      cursorY -= 4;
      for (const bullet of chapter.bullets) {
        const lines = wrapTextLines(bullet, 70);
        for (const line of lines) {
          page.drawText(line, {
            x: marginX + 12,
            y: cursorY,
            size: 11,
            font: fontRegular,
            color: rgb(0.16, 0.18, 0.23),
          });
          cursorY -= 17;
        }
        cursorY -= 5;
      }
    }

    // Optional vector figures to showcase image/color handling across dark themes
    if (chapter.drawVisual === 'luminance-chart') {
      const boxTop = Math.min(cursorY - 12, 310);
      const boxH = 165;
      const boxW = pageWidth - marginX * 2;
      page.drawRectangle({
        x: marginX,
        y: boxTop - boxH,
        width: boxW,
        height: boxH,
        color: rgb(0.95, 0.96, 0.98),
        borderColor: rgb(0.78, 0.81, 0.86),
        borderWidth: 1,
      });

      page.drawText('FIGURE 1: CALIBRATED LUMINANCE & HUE RETENTION', {
        x: marginX + 18,
        y: boxTop - 26,
        size: 9,
        font: fontBold,
        color: rgb(0.28, 0.32, 0.38),
      });

      const bars = [
        { label: 'Graphite', w: 280, color: rgb(0.24, 0.45, 0.78) },
        { label: 'Nord', w: 245, color: rgb(0.28, 0.56, 0.64) },
        { label: 'Warm Night', w: 315, color: rgb(0.74, 0.48, 0.22) },
        { label: 'Sepia', w: 210, color: rgb(0.56, 0.34, 0.18) },
      ];
      bars.forEach((bar, bi) => {
        const by = boxTop - 56 - bi * 26;
        page.drawText(bar.label, {
          x: marginX + 18,
          y: by + 4,
          size: 9.5,
          font: fontRegular,
          color: rgb(0.18, 0.2, 0.24),
        });
        page.drawRectangle({
          x: marginX + 104,
          y: by,
          width: bar.w,
          height: 14,
          color: bar.color,
        });
      });
    } else if (chapter.drawVisual === 'reading-diagram') {
      const boxTop = Math.min(cursorY - 14, 300);
      const boxH = 128;
      const boxW = pageWidth - marginX * 2;
      page.drawRectangle({
        x: marginX,
        y: boxTop - boxH,
        width: boxW,
        height: boxH,
        color: rgb(0.96, 0.96, 0.97),
        borderColor: rgb(0.8, 0.82, 0.86),
        borderWidth: 1,
      });
      page.drawText('REFLOW PIPELINE: PDF TEXT RUNS -> SEMANTIC BLOCKS -> ADAPTIVE PROSE', {
        x: marginX + 18,
        y: boxTop - 28,
        size: 9,
        font: fontBold,
        color: rgb(0.25, 0.29, 0.36),
      });
      const steps = ['1. PDF.js Worker', '2. Line & Gap Analysis', '3. Clean HTML Stream'];
      steps.forEach((step, si) => {
        const sx = marginX + 18 + si * 148;
        page.drawRectangle({
          x: sx,
          y: boxTop - 92,
          width: 132,
          height: 44,
          color: rgb(1, 1, 1),
          borderColor: rgb(0.32, 0.48, 0.72),
          borderWidth: 1.2,
        });
        page.drawText(step, {
          x: sx + 12,
          y: boxTop - 74,
          size: 9.5,
          font: fontBold,
          color: rgb(0.16, 0.22, 0.34),
        });
      });
    }

    // Footer page number
    page.drawLine({
      start: { x: marginX, y: 58 },
      end: { x: pageWidth - marginX, y: 58 },
      thickness: 0.6,
      color: rgb(0.84, 0.86, 0.9),
    });
    page.drawText(`Page ${index + 1} of ${CHAPTERS.length}`, {
      x: pageWidth - marginX - 68,
      y: 40,
      size: 9,
      font: fontRegular,
      color: rgb(0.42, 0.45, 0.5),
    });
    page.drawText('Folio Local PDF Reader', {
      x: marginX,
      y: 40,
      size: 9,
      font: fontRegular,
      color: rgb(0.42, 0.45, 0.5),
    });
  });

  // Attach genuine PDF Outlines (Table of Contents bookmarks) to catalog
  const context = pdfDoc.context;
  const outlineRootRef = context.nextRef();
  const itemRefs = pageRefs.map(() => context.nextRef());

  pageRefs.forEach((entry, idx) => {
    const dest = PDFArray.withContext(context);
    dest.push(entry.ref);
    dest.push(PDFName.of('XYZ'));
    dest.push(PDFNumber.of(0));
    dest.push(PDFNumber.of(pageHeight));
    dest.push(PDFNumber.of(0));

    const itemDict = context.obj({
      Title: PDFString.of(entry.title),
      Parent: outlineRootRef,
      Dest: dest,
    });
    if (idx > 0) {
      itemDict.set(PDFName.of('Prev'), itemRefs[idx - 1]);
    }
    if (idx < itemRefs.length - 1) {
      itemDict.set(PDFName.of('Next'), itemRefs[idx + 1]);
    }
    context.assign(itemRefs[idx], itemDict);
  });

  const outlineRootDict = context.obj({
    Type: PDFName.of('Outlines'),
    First: itemRefs[0],
    Last: itemRefs[itemRefs.length - 1],
    Count: PDFNumber.of(itemRefs.length),
  });
  context.assign(outlineRootRef, outlineRootDict);
  pdfDoc.catalog.set(PDFName.of('Outlines'), outlineRootRef);

  return pdfDoc.save();
}
