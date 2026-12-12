/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { LibraryView } from './components/LibraryView';
import { PasswordModal } from './components/PasswordModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { ReaderWorkspace } from './components/ReaderWorkspace';
import type { LibraryDocumentMeta, ReaderPreferences } from './types/reader';
import {
  DEMO_DOC_FILENAME,
  DEMO_DOC_ID,
  DEMO_DOC_TITLE,
  generateDemoPdfBytes,
} from './utils/demoPdf';
import {
  destroyPdfDocument,
  loadPdfDocument,
  renderThumbnail,
  type PdfLoadError,
} from './utils/pdfEngine';
import {
  clearAllLocalLibrary,
  computeDocumentId,
  getDocumentProgress,
  loadLibraryMeta,
  loadPdfBinary,
  loadPreferences,
  removeLibraryDocument,
  savePreferences,
  upsertLibraryDocument,
} from './utils/storage';
import { THEMES } from './utils/themes';

interface ActiveDocumentSession {
  docId: string;
  title: string;
  pdfDoc: PDFDocumentProxy;
}

interface PendingPasswordPrompt {
  docId: string;
  title: string;
  fileName: string;
  fileSize: number;
  bytes: Uint8Array;
  isDemo?: boolean;
  errorMessage: string | null;
}

export default function App() {
  const [preferences, setPreferences] = useState<ReaderPreferences>(() => loadPreferences());
  const [libraryDocs, setLibraryDocs] = useState<LibraryDocumentMeta[]>(() => loadLibraryMeta());
  const [session, setSession] = useState<ActiveDocumentSession | null>(null);
  const [isLoadingDoc, setIsLoadingDoc] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [passwordPrompt, setPasswordPrompt] = useState<PendingPasswordPrompt | null>(null);

  const activePdfRef = useRef<PDFDocumentProxy | null>(null);

  // Sync theme attribute and browser theme-color meta tag
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', preferences.theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', THEMES[preferences.theme].bgHex);
    }
    savePreferences(preferences);
  }, [preferences]);

  const updatePreferences = useCallback((patch: Partial<ReaderPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const closeCurrentSession = useCallback(() => {
    if (activePdfRef.current) {
      void destroyPdfDocument(activePdfRef.current);
      activePdfRef.current = null;
    }
    setSession(null);
    setLibraryDocs(loadLibraryMeta());
  }, []);

  const openPdfBytes = useCallback(
    async (params: {
      docId: string;
      title: string;
      fileName: string;
      fileSize: number;
      bytes: Uint8Array;
      isDemo?: boolean;
      password?: string;
    }) => {
      setIsLoadingDoc(true);
      setErrorMessage(null);

      try {
        const pdfDoc = await loadPdfDocument(params.bytes, params.password);
        if (activePdfRef.current) {
          void destroyPdfDocument(activePdfRef.current);
        }
        activePdfRef.current = pdfDoc;

        // Render thumbnail & persist in IndexedDB library
        const thumbnailDataUrl = await renderThumbnail(pdfDoc);
        const existingProgress = getDocumentProgress(params.docId);
        const lastPage = Math.min(pdfDoc.numPages, Math.max(1, existingProgress?.page ?? 1));

        const updatedDocs = await upsertLibraryDocument(
          {
            id: params.docId,
            title: params.title,
            fileName: params.fileName,
            fileSize: params.fileSize,
            pageCount: pdfDoc.numPages,
            lastPage,
            lastOpenedAt: Date.now(),
            thumbnailDataUrl,
            isDemo: params.isDemo,
          },
          params.bytes
        );

        setLibraryDocs(updatedDocs);
        setPasswordPrompt(null);
        setSession({
          docId: params.docId,
          title: params.title,
          pdfDoc,
        });
      } catch (err: unknown) {
        const pdfErr = err as PdfLoadError;
        if (pdfErr?.code === 'password-required' || pdfErr?.code === 'password-incorrect') {
          setPasswordPrompt({
            docId: params.docId,
            title: params.title,
            fileName: params.fileName,
            fileSize: params.fileSize,
            bytes: params.bytes,
            isDemo: params.isDemo,
            errorMessage: pdfErr.code === 'password-incorrect' ? pdfErr.message : null,
          });
        } else {
          setErrorMessage(
            pdfErr?.message || 'Nie udało się otworzyć pliku PDF. Sprawdź, czy plik nie jest uszkodzony.'
          );
        }
      } finally {
        setIsLoadingDoc(false);
      }
    },
    []
  );

  const handleOpenFile = useCallback(
    async (file: File) => {
      const lowerName = file.name.toLowerCase();
      if (!lowerName.endsWith('.pdf') && file.type !== 'application/pdf') {
        setErrorMessage('Wybierz plik w formacie PDF (.pdf).');
        return;
      }

      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const docId = computeDocumentId(file.name, file.size, file.lastModified);
        const title = file.name.replace(/\.pdf$/i, '');

        await openPdfBytes({
          docId,
          title,
          fileName: file.name,
          fileSize: file.size,
          bytes,
        });
      } catch {
        setErrorMessage('Nie udało się odczytać wybranego pliku z dysku.');
      }
    },
    [openPdfBytes]
  );

  const handleOpenDemo = useCallback(async () => {
    setIsLoadingDoc(true);
    setErrorMessage(null);
    try {
      const bytes = await generateDemoPdfBytes();
      await openPdfBytes({
        docId: DEMO_DOC_ID,
        title: DEMO_DOC_TITLE,
        fileName: DEMO_DOC_FILENAME,
        fileSize: bytes.byteLength,
        bytes,
        isDemo: true,
      });
    } catch {
      setIsLoadingDoc(false);
      setErrorMessage('Nie udało się wygenerować przykładowego dokumentu PDF.');
    }
  }, [openPdfBytes]);

  const handleOpenRecent = useCallback(
    async (doc: LibraryDocumentMeta) => {
      setIsLoadingDoc(true);
      setErrorMessage(null);

      let bytes = await loadPdfBinary(doc.id);
      if (!bytes && doc.isDemo) {
        bytes = await generateDemoPdfBytes();
      }

      if (!bytes) {
        setIsLoadingDoc(false);
        setErrorMessage(
          `Plik „${doc.title}” nie znajduje się już w pamięci podręcznej przeglądarki. Wybierz go ponownie z dysku — postęp czytania zostanie zachowany.`
        );
        return;
      }

      await openPdfBytes({
        docId: doc.id,
        title: doc.title,
        fileName: doc.fileName,
        fileSize: doc.fileSize,
        bytes,
        isDemo: doc.isDemo,
      });
    },
    [openPdfBytes]
  );

  const handleRemoveRecent = useCallback(async (docId: string) => {
    const next = await removeLibraryDocument(docId);
    setLibraryDocs(next);
  }, []);

  const handleClearLibrary = useCallback(async () => {
    await clearAllLocalLibrary();
    setLibraryDocs([]);
  }, []);

  // Support ?autostart=1 query param to jump directly into the demo PDF reader
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      handleOpenDemo();
    }
  }, [handleOpenDemo]);

  // Clean up PDF.js document on unmount
  useEffect(() => {
    return () => {
      if (activePdfRef.current) {
        void destroyPdfDocument(activePdfRef.current);
      }
    };
  }, []);

  return (
    <>
      {session ? (
        <ReaderWorkspace
          key={session.docId}
          docId={session.docId}
          title={session.title}
          pdfDoc={session.pdfDoc}
          preferences={preferences}
          onPreferencesChange={updatePreferences}
          onBackToLibrary={closeCurrentSession}
        />
      ) : (
        <LibraryView
          documents={libraryDocs}
          currentTheme={preferences.theme}
          isLoadingDoc={isLoadingDoc}
          errorMessage={errorMessage}
          onDismissError={() => setErrorMessage(null)}
          onThemeChange={(theme) => updatePreferences({ theme })}
          onOpenFile={handleOpenFile}
          onOpenDemo={handleOpenDemo}
          onOpenRecent={handleOpenRecent}
          onRemoveRecent={handleRemoveRecent}
          onClearLibrary={handleClearLibrary}
        />
      )}

      {passwordPrompt && (
        <PasswordModal
          fileName={passwordPrompt.fileName}
          errorMessage={passwordPrompt.errorMessage}
          onCancel={() => setPasswordPrompt(null)}
          onSubmit={(password) => {
            openPdfBytes({
              docId: passwordPrompt.docId,
              title: passwordPrompt.title,
              fileName: passwordPrompt.fileName,
              fileSize: passwordPrompt.fileSize,
              bytes: passwordPrompt.bytes,
              isDemo: passwordPrompt.isDemo,
              password,
            });
          }}
        />
      )}

      <OfflineIndicator />
    </>
  );
}
