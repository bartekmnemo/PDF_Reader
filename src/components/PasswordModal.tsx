import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';

interface PasswordModalProps {
  fileName: string;
  errorMessage: string | null;
  onSubmit: (password: string) => void;
  onCancel: () => void;
}

export const PasswordModal: React.FC<PasswordModalProps> = ({
  fileName,
  errorMessage,
  onSubmit,
  onCancel,
}) => {
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    onSubmit(password);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-password-title"
    >
      <div className="w-full max-w-sm rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-6 text-[var(--fg)] shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
            <h2 id="pdf-password-title" className="text-base font-semibold">
              Dokument chroniony hasłem
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Anuluj"
            className="rounded-md p-1 text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2 text-xs text-[var(--muted)] truncate" title={fileName}>
          Plik: {fileName}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label htmlFor="pdf-password-input" className="block text-xs font-medium text-[var(--fg-secondary)]">
              Hasło otwarcia
            </label>
            <input
              id="pdf-password-input"
              type="password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Wpisz hasło do pliku PDF"
              className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {errorMessage && (
            <p role="alert" className="text-xs text-[var(--danger)]">
              {errorMessage}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="submit"
              disabled={!password}
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
            >
              Odblokuj PDF
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
