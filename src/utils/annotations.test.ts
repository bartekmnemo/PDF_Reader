import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectContentBounds,
  exportAnnotationsToMarkdown,
  groupPagesIntoSpreads,
} from './annotations';

test('groupPagesIntoSpreads pairs pages cleanly for single and two-page spreads', () => {
  assert.deepEqual(groupPagesIntoSpreads(5, 'single'), [[1], [2], [3], [4], [5]]);
  assert.deepEqual(groupPagesIntoSpreads(5, 'spread'), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(groupPagesIntoSpreads(4, 'spread'), [[1, 2], [3, 4]]);
  assert.deepEqual(groupPagesIntoSpreads(0, 'spread'), []);
});

test('detectContentBounds accurately crops white margins around dark ink region', () => {
  const width = 200;
  const height = 200;
  const rgba = new Uint8ClampedArray(width * height * 4);
  // Fill entire page pure white
  rgba.fill(255);

  // Paint a dark text block in the middle: x=40..160, y=50..150
  for (let y = 50; y <= 150; y++) {
    for (let x = 40; x <= 160; x++) {
      const idx = (y * width + x) * 4;
      rgba[idx] = 24;
      rgba[idx + 1] = 24;
      rgba[idx + 2] = 28;
      rgba[idx + 3] = 255;
    }
  }

  const bounds = detectContentBounds(rgba, width, height, { padPx: 8, step: 2 });
  assert.equal(bounds.cropped, true);
  assert.equal(bounds.left, 32);
  assert.equal(bounds.top, 42);
  assert.equal(bounds.right, 168);
  assert.equal(bounds.bottom, 158);
});

test('detectContentBounds leaves completely blank pages uncropped', () => {
  const width = 100;
  const height = 100;
  const rgba = new Uint8ClampedArray(width * height * 4);
  rgba.fill(255);

  const bounds = detectContentBounds(rgba, width, height);
  assert.equal(bounds.cropped, false);
  assert.equal(bounds.width, 100);
  assert.equal(bounds.height, 100);
});

test('exportAnnotationsToMarkdown formats bookmarks, colored highlights, and user notes cleanly', () => {
  const md = exportAnnotationsToMarkdown(
    'Przewodnik Folio',
    [
      { id: 'b2', page: 4, label: 'Prywatność offline', createdAt: 2 },
      { id: 'b1', page: 1, label: '', createdAt: 1 },
    ],
    [
      {
        id: 'h1',
        page: 2,
        text: 'Smart Copy merges hyphenated words cleanly.',
        note: 'Sprawdzić przy polskich znakach.',
        color: 'amber',
        createdAt: 10,
      },
    ]
  );

  assert.ok(md.includes('# Przewodnik Folio'));
  assert.ok(md.includes('## Zakładki'));
  assert.ok(md.includes('- **Strona 1**'));
  assert.ok(md.includes('- **Strona 4** — Prywatność offline'));
  assert.ok(md.includes('## Zakreślenia i notatki'));
  assert.ok(md.includes('### Strona 2 (Złoty)'));
  assert.ok(md.includes('> Smart Copy merges hyphenated words cleanly.'));
  assert.ok(md.includes('**Notatka:** Sprawdzić przy polskich znakach.'));
});
