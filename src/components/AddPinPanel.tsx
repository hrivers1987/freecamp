import { useEffect, useRef, useState } from 'react';
import type { LatLng } from '../types';
import { formatCoords } from '../lib/format';
import { CloseIcon } from './Icons';

interface AddPinPanelProps {
  point: LatLng;
  initialName?: string;
  initialNotes?: string;
  heading?: string;
  submitLabel?: string;
  onSave: (name: string, notes: string) => void;
  onCancel: () => void;
}

export function AddPinPanel({
  point,
  initialName = '',
  initialNotes = '',
  heading = 'Add a campsite pin',
  submitLabel = 'Save pin',
  onSave,
  onCancel,
}: AddPinPanelProps) {
  const [name, setName] = useState(initialName);
  const [notes, setNotes] = useState(initialNotes);
  const [error, setError] = useState('');
  const nameRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const isEditing = heading === 'Edit pin';

  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    nameRef.current?.focus({ preventScroll: true });
    return () => {
      previousFocusRef.current?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Give the campsite a name.');
      nameRef.current?.focus();
      return;
    }
    onSave(trimmed.slice(0, 60), notes.trim().slice(0, 400));
  }

  return (
    <div className="pin-form-backdrop" role="presentation" onClick={onCancel}>
      <form
        className="pin-form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pin-form-title"
        onClick={(event) => event.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="pin-form__head">
          <h2 id="pin-form-title">{heading}</h2>
          <button
            type="button"
            className="pin-form__close"
            onClick={onCancel}
            aria-label={isEditing ? 'Cancel editing pin' : 'Cancel adding a pin'}
          >
            <CloseIcon size={20} />
          </button>
        </div>
        <p className="pin-form__coords">Pinned at {formatCoords(point.lat, point.lng, 5)}</p>

        <label className="pin-field">
          <span>Name</span>
          <input
            ref={nameRef}
            type="text"
            value={name}
            maxLength={60}
            placeholder="For example, Pine Ridge spot"
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError('');
            }}
          />
        </label>
        {error && <p className="pin-form__error">{error}</p>}

        <label className="pin-field">
          <span>Notes <em>(optional)</em></span>
          <textarea
            value={notes}
            maxLength={400}
            rows={3}
            placeholder="Road condition, turnoff, cell signal, anything useful"
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>

        <p className="pin-form__note">
          Pins stay on this device in this browser. Freecamp does not check whether camping is allowed here.
        </p>

        <div className="pin-form__actions">
          <button type="button" className="btn btn--secondary" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary">
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
