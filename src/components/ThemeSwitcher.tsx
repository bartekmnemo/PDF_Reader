import React from 'react';
import { Check } from 'lucide-react';
import type { ThemeId } from '../types/reader';
import { THEME_LIST } from '../utils/themes';

interface ThemeSwitcherProps {
  currentTheme: ThemeId;
  onChange: (theme: ThemeId) => void;
  layout?: 'inline' | 'grid';
}

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  currentTheme,
  onChange,
  layout = 'inline',
}) => {
  if (layout === 'grid') {
    return (
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Wybierz motyw kolorystyczny">
        {THEME_LIST.map((theme) => {
          const active = theme.id === currentTheme;
          return (
            <button
              key={theme.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(theme.id)}
              className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                active
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              <span
                className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/15"
                style={{ backgroundColor: theme.bgHex }}
                aria-hidden="true"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: theme.accentHex }}
                />
                {active && (
                  <span
                    className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full"
                    style={{ backgroundColor: theme.accentHex, color: theme.isDark ? '#111' : '#fff' }}
                  >
                    <Check className="h-2.5 w-2.5" strokeWidth={3} />
                  </span>
                )}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-[var(--fg)] whitespace-nowrap">
                  {theme.name}
                </span>
                <span className="block text-[11px] text-[var(--muted)] truncate">
                  {theme.isDark ? 'Ciemny' : 'Jasny'}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1"
      role="radiogroup"
      aria-label="Motyw kolorystyczny"
    >
      {THEME_LIST.map((theme) => {
        const active = theme.id === currentTheme;
        return (
          <button
            key={theme.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(theme.id)}
            className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] ${
              active
                ? 'bg-[var(--bg)] text-[var(--fg)] shadow-xs'
                : 'text-[var(--muted)] hover:text-[var(--fg)]'
            }`}
          >
            <span
              className="h-2.5 w-2.5 rounded-full border border-black/20 shrink-0"
              style={{ backgroundColor: theme.bgHex, boxShadow: `inset 0 0 0 1px ${theme.accentHex}` }}
              aria-hidden="true"
            />
            <span>{theme.name}</span>
          </button>
        );
      })}
    </div>
  );
};
