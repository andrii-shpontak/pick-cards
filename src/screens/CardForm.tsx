import {
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type Ref,
} from 'react';
import {
  checksumStatus,
  FORMAT_OPTIONS,
  guessFormat,
  isNumericFormat,
  normalizeNumber,
} from '../barcode/formats';
import { CardFace } from '../components/CardFace';
import { ColorField } from '../components/ColorField';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { IconButton } from '../components/IconButton';
import { CameraIcon, CloseIcon, ImageIcon, KeyboardIcon } from '../components/icons';
import { suggestStores } from '../data/stores';
import { uk } from '../i18n/uk';
import { PRESET_COLORS } from '../lib/palette';
import type { BarcodeFormat, Card } from '../model/types';
import { navigate } from '../router';
import { takeScanDraft, type ScanDraft } from '../state/scanDraft';
import { addCard } from '../state/store';
import styles from './CardForm.module.css';

interface CardFormProps {
  initial?: Card;
}

interface FormValues {
  name: string;
  number: string;
  displayNumber: string;
  color: string;
  note: string;
  favorite: boolean;
  format: BarcodeFormat | null;
}

function valuesOf(initial: Card | undefined, draft: ScanDraft | null = null): FormValues {
  return {
    name: initial?.name ?? '',
    number: initial?.number ?? draft?.number ?? '',
    displayNumber: initial?.displayNumber ?? '',
    color: initial?.color ?? PRESET_COLORS[0] ?? '#E63946',
    note: initial?.note ?? '',
    favorite: initial?.favorite ?? false,
    format: initial?.format ?? draft?.format ?? null,
  };
}

function NameField({
  value,
  onChange,
  inputRef,
}: {
  value: string;
  onChange: (name: string) => void;
  inputRef: Ref<HTMLInputElement>;
}) {
  const inputId = useId();
  const listId = useId();
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [active, setActive] = useState(-1);
  const suggestions = useMemo(() => suggestStores(value), [value]);
  const open =
    focused &&
    !dismissed &&
    suggestions.length > 0 &&
    !(suggestions.length === 1 && suggestions[0]?.toLowerCase() === value.trim().toLowerCase());

  function pick(name: string): void {
    onChange(name);
    setDismissed(true);
    setActive(-1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (!open) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => (index + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
    } else if (event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      const chosen = suggestions[active];
      if (chosen) pick(chosen);
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      setDismissed(true);
    }
  }

  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={styles.label}>
        {uk.form.name}
      </label>
      <input
        ref={inputRef}
        id={inputId}
        className={styles.input}
        type="text"
        value={value}
        autoComplete="off"
        required
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(event) => {
          onChange(event.target.value);
          setDismissed(false);
          setActive(-1);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={handleKeyDown}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={uk.form.suggestions}
        className={styles.suggestions}
        hidden={!open}
      >
        {suggestions.map((name, index) => (
          <li
            key={name}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === active}
            className={index === active ? styles.optionActive : styles.option}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => pick(name)}
          >
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CardForm({ initial }: CardFormProps) {
  const [initialValues] = useState(() => valuesOf(initial, initial ? null : takeScanDraft()));
  const [values, setValues] = useState(initialValues);
  const [saving, setSaving] = useState(false);
  const [confirmingExit, setConfirmingExit] = useState(false);
  const numberId = useId();
  const noteId = useId();
  const formatId = useId();
  const displayId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);

  const format = values.format ?? guessFormat(values.number);
  const checksum = checksumStatus(values.number, format);
  const dirty = (Object.keys(values) as (keyof FormValues)[]).some(
    (key) => values[key] !== initialValues[key],
  );
  const valid = values.name.trim() !== '' && values.number.trim() !== '';

  function set<K extends keyof FormValues>(key: K, value: FormValues[K]): void {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function close(): void {
    if (dirty) setConfirmingExit(true);
    else navigate('/', { replace: true });
  }

  async function save(): Promise<void> {
    if (!valid || saving) return;
    setSaving(true);
    const note = values.note.trim();
    const displayNumber = values.displayNumber.trim();
    const card = await addCard({
      name: values.name.trim(),
      number: normalizeNumber(values.number, format),
      format,
      color: values.color,
      favorite: values.favorite,
      ...(displayNumber ? { displayNumber } : null),
      ...(note ? { note } : null),
    });
    navigate(`/card/${encodeURIComponent(card.id)}`, { replace: true });
  }

  async function handlePhoto(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || reading) return;
    setReading(true);
    try {
      const { readPhoto } = await import('../barcode/scan/photo');
      const result = await readPhoto(file);
      if (result) setValues((current) => ({ ...current, ...result }));
    } finally {
      setReading(false);
    }
  }

  const previewDigits = (values.displayNumber.trim() || values.number)
    .replace(/\s+/g, '')
    .slice(-4);

  return (
    <main className={styles.page}>
      <header className={styles.top}>
        <IconButton label={uk.form.close} onClick={close}>
          <CloseIcon />
        </IconButton>
        <h1 className={styles.title}>{uk.form.titleNew}</h1>
        <button
          type="button"
          className={styles.save}
          disabled={!valid || saving}
          onClick={() => void save()}
        >
          {uk.form.save}
        </button>
      </header>

      <div className={styles.preview}>
        <CardFace color={values.color} className={styles.previewCard}>
          <span className={styles.previewName}>{values.name.trim() || uk.form.previewName}</span>
          {previewDigits ? (
            <small className={styles.previewDigits}>•••• {previewDigits}</small>
          ) : null}
        </CardFace>
      </div>

      {initial ? null : (
        <div className={styles.methods} role="group" aria-label={uk.form.methods}>
          <button
            type="button"
            className={styles.method}
            onClick={() => navigate('/scan', { replace: true })}
          >
            <CameraIcon />
            {uk.form.methodScan}
          </button>
          <button
            type="button"
            className={styles.method}
            disabled={reading}
            onClick={() => photoRef.current?.click()}
          >
            <ImageIcon />
            {uk.form.methodPhoto}
          </button>
          <button type="button" className={styles.method} onClick={() => nameRef.current?.focus()}>
            <KeyboardIcon />
            {uk.form.methodManual}
          </button>
          <input
            ref={photoRef}
            type="file"
            accept="image/*"
            hidden
            data-testid="photo-input"
            onChange={(event) => void handlePhoto(event)}
          />
        </div>
      )}

      <NameField value={values.name} onChange={(name) => set('name', name)} inputRef={nameRef} />

      <div className={styles.field}>
        <label htmlFor={numberId} className={styles.label}>
          {uk.form.number}
        </label>
        <input
          id={numberId}
          className={`${styles.input} ${styles.mono}`}
          type="text"
          value={values.number}
          inputMode={isNumericFormat(format) ? 'numeric' : 'text'}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          required
          aria-describedby={checksum === 'bad' ? `${numberId}-warn` : undefined}
          onChange={(event) => set('number', event.target.value)}
        />
        {checksum === 'bad' ? (
          <p id={`${numberId}-warn`} className={styles.warning} role="status">
            {uk.form.checksumBad}
          </p>
        ) : null}
      </div>

      <div className={styles.field}>
        <span className={styles.label}>{uk.form.color}</span>
        <ColorField value={values.color} onChange={(color) => set('color', color)} />
      </div>

      <div className={styles.field}>
        <label htmlFor={noteId} className={styles.label}>
          {uk.form.note}
        </label>
        <textarea
          id={noteId}
          className={styles.input}
          rows={3}
          value={values.note}
          placeholder={uk.form.notePlaceholder}
          onChange={(event) => set('note', event.target.value)}
        />
      </div>

      <div className={styles.switchRow}>
        <span id={`${noteId}-fav`}>{uk.form.favorite}</span>
        <button
          type="button"
          role="switch"
          aria-checked={values.favorite}
          aria-labelledby={`${noteId}-fav`}
          className={values.favorite ? styles.switchOn : styles.switchOff}
          onClick={() => set('favorite', !values.favorite)}
        >
          <span className={styles.knob} />
        </button>
      </div>

      <details className={styles.advanced}>
        <summary className={styles.summary}>{uk.form.advanced}</summary>
        <div className={styles.field}>
          <label htmlFor={formatId} className={styles.label}>
            {uk.form.format}
          </label>
          <select
            id={formatId}
            className={styles.input}
            value={format}
            onChange={(event) => {
              const chosen = FORMAT_OPTIONS.find((option) => option.value === event.target.value);
              if (chosen) set('format', chosen.value);
            }}
          >
            {FORMAT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.field}>
          <label htmlFor={displayId} className={styles.label}>
            {uk.form.displayNumber}
          </label>
          <input
            id={displayId}
            className={`${styles.input} ${styles.mono}`}
            type="text"
            value={values.displayNumber}
            autoComplete="off"
            onChange={(event) => set('displayNumber', event.target.value)}
          />
          <p className={styles.hint}>{uk.form.displayNumberHint}</p>
        </div>
      </details>

      {confirmingExit ? (
        <ConfirmDialog
          title={uk.form.discardTitle}
          text={uk.form.discardText}
          confirmLabel={uk.form.discardConfirm}
          cancelLabel={uk.form.discardCancel}
          onConfirm={() => navigate('/', { replace: true })}
          onCancel={() => setConfirmingExit(false)}
        />
      ) : null}
    </main>
  );
}
