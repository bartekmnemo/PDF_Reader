import type { ReaderPreferences, ThemeDefinition, ThemeId } from '../types/reader';

export const THEMES: Record<ThemeId, ThemeDefinition> = {
  graphite: {
    id: 'graphite',
    name: 'Grafit',
    shortDesc: 'Matowy, neutralny ciemny',
    isDark: true,
    bgHex: '#17191E',
    surfaceHex: '#1F2229',
    fgHex: '#E3E6EE',
    accentHex: '#6EA8FE',
    canvasFilter: 'invert(0.90) hue-rotate(180deg) brightness(1.04) contrast(0.95)',
    canvasBlendMode: 'lighten',
    paperBgHex: '#1C1F26',
  },
  nord: {
    id: 'nord',
    name: 'Nord',
    shortDesc: 'Chłodny arktyczny łupek',
    isDark: true,
    bgHex: '#2E3440',
    surfaceHex: '#3B4252',
    fgHex: '#ECEFF4',
    accentHex: '#88C0D0',
    canvasFilter: 'invert(0.86) hue-rotate(180deg) saturate(0.86) brightness(1.06) contrast(0.93)',
    canvasBlendMode: 'lighten',
    paperBgHex: '#333A48',
  },
  'warm-night': {
    id: 'warm-night',
    name: 'Ciepła Noc',
    shortDesc: 'Głębokie espresso bez niebieskiego światła',
    isDark: true,
    bgHex: '#1A1715',
    surfaceHex: '#24201C',
    fgHex: '#E8DFD1',
    accentHex: '#DDA15E',
    canvasFilter: 'invert(0.90) hue-rotate(180deg) sepia(0.24) brightness(0.99) contrast(0.94)',
    canvasBlendMode: 'lighten',
    paperBgHex: '#201C19',
  },
  sepia: {
    id: 'sepia',
    name: 'Sepia',
    shortDesc: 'Ciepły papier redakcyjny',
    isDark: false,
    bgHex: '#F4ECD8',
    surfaceHex: '#EAE0C8',
    fgHex: '#3A3025',
    accentHex: '#9C5A2B',
    canvasFilter: 'sepia(0.26) contrast(0.97) brightness(0.99)',
    canvasBlendMode: 'multiply',
    paperBgHex: '#F6EEDF',
  },
};

export const THEME_LIST: ThemeDefinition[] = [
  THEMES.graphite,
  THEMES.nord,
  THEMES['warm-night'],
  THEMES.sepia,
];

export const DEFAULT_PREFERENCES: ReaderPreferences = {
  theme: 'graphite',
  pageColorMode: 'themed',
  smartCopy: true,
  readerFont: 'serif',
  readerFontSize: 18,
  readerLineHeight: 1.75,
  readerColumnWidth: 'medium',
};
