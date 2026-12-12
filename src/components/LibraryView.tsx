import React, { useRef, useState } from 'react';
import { BookOpen, FileText, FolderOpen, Trash2, Upload } from 'lucide-react';
import type { LibraryDocumentMeta, ThemeId } from '../types/reader';
import { formatFileSize, formatRelativeTimePl } from '../utils/textProcessing';
import { THEMES } from '../utils/themes';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeSwitcher } from './ThemeSwitcher';

interface LibraryViewProps {
  documents: LibraryDocumentMeta[];
  currentTheme: ThemeId;
  isLoadingDoc: boolean;
  errorMessage: string | null;
  onDismissError: () => void;
  onThemeChange: (theme: ThemeId) => void;
  onOpenFile: (file: File) => void;
  onOpenDemo: () => void;
  onOpenRecent: (doc: LibraryDocumentMeta) => void;
  onRemoveRecent: (docId: string) => void;
  onClearLibrary: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  documents,
  currentTheme,
  isLoadingDoc,
  errorMessage,
  onDismissError,
  onThemeChange,
  onOpenFile,
  onOpenDemo,
  onOpenRecent,
  onRemoveRecent,
  onClearLibrary,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const activeTheme = THEMES[currentTheme];

  const handleFileList = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    onOpenFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFileList(e.dataTransfer.files);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  return (
    <div
      className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--fg)] transition-colors duration-150"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        aria-label="Wybierz plik PDF z dysku"
        onChange={(e) => {
          handleFileList(e.target.files);
          e.target.value = '';
        }}
      />

      {/* 3-Zone Top Bar */}
      <header className="border-b border-[var(--border)] bg-[var(--bg)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            onClick={(e) => e.preventDefault()}
            className="text-lg font-bold tracking-tight text-[var(--fg)] whitespace-nowrap shrink-0"
          >
            Folio
          </a>

          <nav
            aria-label="Nawigacja główna"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--muted)]"
          >
            <a
              href="#dropzone"
              className="hover:text-[var(--fg)] transition-colors whitespace-nowrap shrink-0"
            >
              Otwórz plik
            </a>
            <a
              href="#library"
              className="hover:text-[var(--fg)] transition-colors whitespace-nowrap shrink-0"
            >
              Biblioteka
            </a>
            <a
              href="#features"
              className="hover:text-[var(--fg)] transition-colors whitespace-nowrap shrink-0"
            >
              Możliwości
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              disabled={isLoadingDoc}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <FolderOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Otwórz PDF</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto w-full max-w-6xl flex-1 px-6 py-10 md:py-14">
        {errorMessage && (
          <div
            role="alert"
            className="mb-8 flex items-center justify-between gap-4 rounded-xl border border-[var(--danger)]/40 bg-[var(--surface)] px-5 py-3.5 text-sm text-[var(--fg)]"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={onDismissError}
              className="text-xs font-semibold text-[var(--muted)] hover:text-[var(--fg)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Zamknij
            </button>
          </div>
        )}

        {/* Hero Split: Editorial Copy + Interactive Dropzone */}
        <section
          id="dropzone"
          className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10"
        >
          <div className="flex flex-col justify-between gap-8 lg:col-span-6">
            <div>
              <p className="text-xs font-medium text-[var(--muted)]">
                Lokalny czytnik PDF · 100% w przeglądarce · Gotowy offline
              </p>
              <h1 className="mt-3 text-3xl sm:text-4xl lg:text-[2.6rem] font-bold tracking-tight leading-[1.15] text-[var(--fg)] [text-wrap:balance]">
                Czytaj PDF-y w ciemności, która nie męczy wzroku
              </h1>
              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[var(--fg-secondary)]">
                Przeciągnij dowolny dokument PDF z dysku. Plik nigdy nie opuszcza Twojego komputera
                — możesz przełączać się między oryginalnym układem a tekstowym trybem Reader View i
                kopiować czyste akapity bez zepsutych łamań wierszy.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--muted)]">
                  Podgląd motywu: {activeTheme.name} — {activeTheme.shortDesc}
                </span>
              </div>
              <div className="overflow-x-auto pb-1">
                <ThemeSwitcher currentTheme={currentTheme} onChange={onThemeChange} layout="inline" />
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div
              data-testid="pdf-dropzone"
              className={`flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition-colors duration-150 ${
                isDragging
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-strong)] bg-[var(--surface)]'
              }`}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--accent)]">
                <Upload className="h-5 w-5" aria-hidden="true" />
              </div>

              <h2 className="mt-5 text-lg font-semibold text-[var(--fg)]">
                {isLoadingDoc
                  ? 'Wczytywanie dokumentu…'
                  : isDragging
                    ? 'Upuść plik PDF, aby rozpocząć lekturę'
                    : 'Przeciągnij plik PDF tutaj'}
              </h2>
              <p className="mt-2 max-w-sm text-sm text-[var(--muted)]">
                Obsługuje książki, dokumentację i artykuły z warstwą tekstową oraz spisem treści.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={isLoadingDoc}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  <FolderOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Wybierz z dysku</span>
                </button>

                <button
                  type="button"
                  disabled={isLoadingDoc}
                  onClick={onOpenDemo}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-2.5 text-sm font-medium text-[var(--fg)] hover:bg-[var(--surface-hover)] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  <BookOpen className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                  <span>Otwórz przykładowy dokument</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Recent Local Library Section */}
        <section id="library" className="mt-14 border-t border-[var(--border)] pt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-[var(--fg)]">Ostatnio czytane</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Zapisywane wyłącznie w lokalnej pamięci przeglądarki (IndexedDB) wraz z ostatnią stroną.
              </p>
            </div>
            {documents.length > 0 && (
              <button
                type="button"
                onClick={onClearLibrary}
                className="text-xs font-medium text-[var(--muted)] hover:text-[var(--danger)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Wyczyść lokalną bibliotekę
              </button>
            )}
          </div>

          {documents.length === 0 ? (
            <div className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 py-8 text-center">
              <p className="text-sm text-[var(--fg-secondary)]">
                Twoja lokalna biblioteka jest jeszcze pusta. Otwórz własny plik PDF lub uruchom
                przykładowy przewodnik, aby zobaczyć automatyczny zapis postępu.
              </p>
            </div>
          ) : (
            <div
              data-testid="recent-library-grid"
              className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
            >
              {documents.map((doc) => {
                const progressPct =
                  doc.pageCount > 0 ? Math.min(100, Math.round((doc.lastPage / doc.pageCount) * 100)) : 0;

                return (
                  <article
                    key={doc.id}
                    className="group flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--border-strong)]"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenRecent(doc)}
                      className="flex items-start gap-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] rounded-lg"
                    >
                      <div
                        className="relative h-24 w-[70px] shrink-0 overflow-hidden rounded-md border border-[var(--border)]"
                        style={{ backgroundColor: activeTheme.paperBgHex }}
                      >
                        {doc.thumbnailDataUrl ? (
                          <img
                            src={doc.thumbnailDataUrl}
                            alt={`Miniatura pierwszej strony: ${doc.title}`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                            style={{
                              filter: activeTheme.canvasFilter,
                              mixBlendMode: activeTheme.canvasBlendMode,
                            }}
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[var(--muted)]">
                            <FileText className="h-5 w-5" aria-hidden="true" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold text-[var(--fg)] line-clamp-2 leading-snug group-hover:text-[var(--accent)] transition-colors">
                          {doc.title}
                        </h3>
                        <p className="mt-2 text-xs text-[var(--muted)] font-mono tabular-nums">
                          Strona {doc.lastPage} z {doc.pageCount} · {progressPct}%
                        </p>
                        <p className="mt-1 text-xs text-[var(--muted)]">
                          {formatFileSize(doc.fileSize)} · {formatRelativeTimePl(doc.lastOpenedAt)}
                        </p>
                      </div>
                    </button>

                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg)]">
                        <div
                          className="h-full rounded-full bg-[var(--accent)]"
                          style={{ width: `${Math.max(4, progressPct)}%` }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveRecent(doc.id)}
                        aria-label={`Usuń „${doc.title}” z lokalnej biblioteki`}
                        className="rounded-md p-1.5 text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--danger)] transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Quiet Editorial Capabilities Strip */}
        <section
          id="features"
          className="mt-14 grid grid-cols-1 gap-8 border-t border-[var(--border)] pt-10 md:grid-cols-3"
        >
          <div>
            <h3 className="text-sm font-semibold text-[var(--fg)]">01. Kalibrowany tryb ciemny</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
              Cztery motywy (Grafit, Nord, Ciepła Noc, Sepia) z mapowaniem tonalnym i opcją ochrony
              fotografii zamiast ostrego negatywu.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--fg)]">02. Tekstowy Reader View</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
              Automatyczna rekonstrukcja nagłówków i akapitów z regulacją kroju pisma, rozmiaru,
              interlinii oraz szerokości kolumny jak w czytniku e-booków.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--fg)]">03. Inteligentne kopiowanie</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
              Zaznaczaj i kopiuj fragmenty ze skalibrowanej warstwy tekstu — Folio usuwa sztuczne
              entery i łączy wyrazy rozdzielone dywizem na końcu wiersza.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] py-5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 text-xs text-[var(--muted)]">
          <span>Folio — przetwarzanie PDF w całości lokalnie w przeglądarce</span>
          <span>Skróty w czytniku: ← / → strony · Ctrl+F szukaj · R Reader · D zakładka · F skupienie</span>
        </div>
      </footer>
    </div>
  );
};
