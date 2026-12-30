import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { MAX_NAME_LEN, isDefaultPlayerName } from '../game/wizardGame';

interface RenameModalProps {
  playerIdx: number;
  currentName: string;
  onSave: (newName: string) => void;
  onCancel: () => void;
}

export function RenameModal({ playerIdx, currentName, onSave, onCancel }: RenameModalProps) {
  const [value, setValue] = useState(currentName);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.focus();
    if (isDefaultPlayerName(playerIdx, currentName)) {
      el.select();
    }
  }, [playerIdx, currentName]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave(value);
  };

  return (
    <div
      className="modal-backdrop"
      id="modal-rename"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rename-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onCancel();
        }
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="rename-modal-title" className="modal-title">
            Spieler {playerIdx + 1} umbenennen
          </h2>
          <button
            type="button"
            className="icon-btn"
            style={{ width: 30, height: 30 }}
            aria-label="Abbrechen"
            onClick={onCancel}
          >
            <X size={16} />
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            id="input-rename-player"
            className="modal-input"
            type="text"
            maxLength={MAX_NAME_LEN}
            enterKeyHint="done"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder={`Sp ${playerIdx + 1}`}
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <div className="modal-actions">
            <button
              type="button"
              id="btn-rename-cancel"
              className="secondary-btn"
              onClick={onCancel}
            >
              Abbrechen
            </button>
            <button
              type="submit"
              id="btn-rename-save"
              className="modal-close-btn"
              style={{ background: 'var(--col-green)' }}
            >
              Speichern
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
