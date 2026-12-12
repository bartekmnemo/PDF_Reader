import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanCopiedText,
  formatFileSize,
  reconstructReaderBlocks,
  searchPages,
} from './textProcessing';
import { generateDemoPdfBytes } from './demoPdf';

test('cleanCopiedText merges hyphenated Polish words and removes hard line wraps', () => {
  const raw = 'Nowoczesna archi-\ntektura czytnika pozwala\nna komfortowe czytanie\nwieczorem bez zmęczenia.';
  const res = cleanCopiedText(raw);
  assert.equal(
    res.text,
    'Nowoczesna architektura czytnika pozwala na komfortowe czytanie wieczorem bez zmęczenia.'
  );
  assert.equal(res.mergedHyphens, 1);
  assert.equal(res.removedLineBreaks, 3);
});

test('cleanCopiedText preserves paragraph breaks and bulleted lists', () => {
  const raw = 'Pierwszy akapit\nz łamaniem wiersza.\n\nDrugi akapit:\n• Pierwszy punkt\n• Drugi punkt';
  const res = cleanCopiedText(raw);
  assert.equal(res.text, 'Pierwszy akapit z łamaniem wiersza.\n\nDrugi akapit:\n• Pierwszy punkt\n• Drugi punkt');
});

test('cleanCopiedText handles Polish diacritics around hyphens', () => {
  const raw = 'Zażółć gęślą jaźń i pół-\ncienisty odcień grafitu.';
  const res = cleanCopiedText(raw);
  assert.equal(res.text, 'Zażółć gęślą jaźń i półcienisty odcień grafitu.');
  assert.equal(res.mergedHyphens, 1);
});

test('reconstructReaderBlocks detects headings, paragraphs, and list items', () => {
  const blocks = reconstructReaderBlocks(1, [
    { str: 'Chapter 1: Calm Reading', x: 50, y: 740, width: 280, height: 22, hasEOL: true },
    { str: 'First sentence of a longer', x: 50, y: 690, width: 220, height: 12, hasEOL: true },
    { str: 'para-', x: 274, y: 690, width: 32, height: 12, hasEOL: true },
    { str: 'graph that wraps smoothly.', x: 50, y: 674, width: 180, height: 12, hasEOL: true },
    { str: '• Clean contrast ratio', x: 60, y: 640, width: 140, height: 12, hasEOL: true },
    { str: '• Private local files', x: 60, y: 622, width: 130, height: 12, hasEOL: true },
  ]);

  assert.equal(blocks.length, 4);
  assert.equal(blocks[0].kind, 'heading1');
  assert.equal(blocks[0].text, 'Chapter 1: Calm Reading');
  assert.equal(blocks[1].kind, 'paragraph');
  assert.equal(blocks[1].text, 'First sentence of a longer paragraph that wraps smoothly.');
  assert.equal(blocks[2].kind, 'list-item');
  assert.equal(blocks[3].kind, 'list-item');
});

test('searchPages finds case-insensitive matches across pages with snippets', () => {
  const pages = [
    {
      page: 1,
      rawText: 'Ciemny motyw Grafit oszczędza wzrok.',
      cleanText: 'Ciemny motyw Grafit oszczędza wzrok.',
      blocks: [],
    },
    {
      page: 2,
      rawText: 'Tryb tekstowy oraz grafika w trybie CIEMNY.',
      cleanText: 'Tryb tekstowy oraz grafika w trybie CIEMNY.',
      blocks: [],
    },
  ];
  const matches = searchPages(pages, 'ciemny');
  assert.equal(matches.length, 2);
  assert.equal(matches[0].page, 1);
  assert.equal(matches[0].matchedText, 'Ciemny');
  assert.equal(matches[1].page, 2);
  assert.equal(matches[1].matchedText, 'CIEMNY');
});

test('formatFileSize formats Polish decimal sizes cleanly', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(1536), '1,5 KB');
  assert.equal(formatFileSize(2.5 * 1024 * 1024), '2,5 MB');
});

test('reconstructReaderBlocks merges editorial 1.56x leading lines into continuous paragraphs and fixes hyphens', () => {
  const blocks = reconstructReaderBlocks(2, [
    { str: '2. Smart Copy & De-Hyphenation', x: 62, y: 734, width: 310, height: 21, hasEOL: true },
    // Paragraph 1: 11.5pt font, 18pt line step (1.565x)
    { str: 'Long words split across lines such as typo-', x: 62, y: 676, width: 390, height: 11.5, hasEOL: true },
    { str: 'graphy and architec-', x: 62, y: 658, width: 370, height: 11.5, hasEOL: true },
    { str: 'ture stay clean in Reader View.', x: 62, y: 640, width: 210, height: 11.5, hasEOL: true },
    // Paragraph 2: 30pt gap below
    { str: 'Second paragraph starts after a larger gap', x: 62, y: 610, width: 380, height: 11.5, hasEOL: true },
    { str: 'and flows onto a second line cleanly.', x: 62, y: 592, width: 280, height: 11.5, hasEOL: true },
  ]);

  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].kind, 'heading1');
  assert.equal(blocks[1].kind, 'paragraph');
  assert.equal(blocks[1].text, 'Long words split across lines such as typography and architecture stay clean in Reader View.');
  assert.equal(blocks[2].kind, 'paragraph');
  assert.equal(blocks[2].text, 'Second paragraph starts after a larger gap and flows onto a second line cleanly.');
});

test('generateDemoPdfBytes creates a valid multi-page PDF binary without WinAnsi encoding errors', async () => {
  const bytes = await generateDemoPdfBytes();
  assert.ok(bytes instanceof Uint8Array);
  assert.ok(bytes.byteLength > 2500);
  const header = new TextDecoder().decode(bytes.slice(0, 5));
  assert.equal(header, '%PDF-');
});
