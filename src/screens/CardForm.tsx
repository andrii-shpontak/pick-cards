import {
  useEffect,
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
  formatOptions,
  guessFormat,
  isNumericFormat,
  normalizeNumber,
} from '../barcode/formats';
import { CardFace } from '../components/CardFace';
import { ColorField } from '../components/ColorField';
import { CoverCropper, type CroppedCover } from '../components/CoverCropper';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { IconButton } from '../components/IconButton';
import { CameraIcon, CloseIcon, ImageIcon, KeyboardIcon } from '../components/icons';
import { showToast } from '../components/toastStore';
import { suggestStores } from '../data/stores';
import { useT } from '../i18n';
import { PRESET_COLORS } from '../lib/palette';
import { suppressAutoLockForPicker } from '../state/pickerSuppression';
import { getCover } from '../db/covers';
import type { Card, CoverImage } from '../model/types';
import { navigate } from '../router';
import { MAX_NAME, MAX_NOTE, MAX_NUMBER } from '../share/link';
import {
  stashFormSnapshot,
  takeFormSnapshot,
  takeScanDraft,
  type FormSnapshot,
  type FormValues,
  type ScanDraft,
} from '../state/scanDraft';
import { useCoverUrl } from '../state/covers';
import { addCard, rememberColor, updateCard, type CoverChange } from '../state/store';
import styles from './CardForm.module.css';

interface CardFormProps {
  initial?: Card;
}

type CoverDraft =
  | { kind: 'unchanged' }
  | { kind: 'removed' }
  | { kind: 'new'; cover: CoverImage; previewUrl: string };

interface CropSession {
  source: Blob;
  sourceIsOriginal: boolean;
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
  const t = useT();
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
        {t.form.name}
      </label>
      <input
        ref={inputRef}
        id={inputId}
        className={styles.input}
        type="text"
        value={value}
        maxLength={MAX_NAME}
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
        aria-label={t.form.suggestions}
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
  const t = useT();
  const formatChoices = formatOptions(t);
  const [boot] = useState<{ draft: ScanDraft | null; snapshot: FormSnapshot | null }>(() =>
    initial
      ? { draft: null, snapshot: null }
      : { draft: takeScanDraft(), snapshot: takeFormSnapshot() },
  );
  const [initialValues] = useState(() => valuesOf(initial, boot.draft));
  const [values, setValues] = useState<FormValues>(() =>
    boot.snapshot
      ? {
          ...boot.snapshot.values,
          ...(boot.draft ? { number: boot.draft.number, format: boot.draft.format } : null),
        }
      : initialValues,
  );
  const [fromCard] = useState(
    () => (history.state as { fromCard?: boolean } | null)?.fromCard === true,
  );
  const guard = useRef(false);
  const ignorePop = useRef(false);
  const leaving = useRef(false);
  const dirtyRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [confirmingExit, setConfirmingExit] = useState(false);
  const numberId = useId();
  const noteId = useId();
  const formatId = useId();
  const displayId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [restoredUrl] = useState(() =>
    boot.snapshot?.cover ? URL.createObjectURL(boot.snapshot.cover.blob) : null,
  );
  const [coverDraft, setCoverDraft] = useState<CoverDraft>(() =>
    boot.snapshot?.cover && restoredUrl
      ? { kind: 'new', cover: boot.snapshot.cover, previewUrl: restoredUrl }
      : { kind: 'unchanged' },
  );
  const [cropSession, setCropSession] = useState<CropSession | null>(null);
  const storedCoverUrl = useCoverUrl(
    coverDraft.kind === 'unchanged' ? initial?.coverImageId : undefined,
  );
  const coverUrl = coverDraft.kind === 'new' ? coverDraft.previewUrl : storedCoverUrl;
  const hasCover =
    coverDraft.kind === 'new' || (coverDraft.kind === 'unchanged' && !!initial?.coverImageId);

  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (restoredUrl) previewUrlRef.current = restoredUrl;
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, [restoredUrl]);

  const format = values.format ?? guessFormat(values.number);
  const checksum = checksumStatus(values.number, format);
  const dirty =
    (Object.keys(values) as (keyof FormValues)[]).some(
      (key) => values[key] !== initialValues[key],
    ) || coverDraft.kind !== 'unchanged';
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);
  const valid = values.name.trim() !== '' && values.number.trim() !== '';

  function set<K extends keyof FormValues>(key: K, value: FormValues[K]): void {
    setValues((current) => ({ ...current, [key]: value }));
  }

  const exitPath = initial ? `/card/${encodeURIComponent(initial.id)}` : '/';

  function pushGuard(): void {
    history.pushState({ formGuard: true }, '', window.location.href);
    guard.current = true;
  }

  // A guard entry on top of the form lets the system back button be intercepted while edits are unsaved.
  useEffect(() => {
    if (leaving.current) return;
    if (dirty && !guard.current) pushGuard();
    else if (!dirty && guard.current) {
      ignorePop.current = true;
      guard.current = false;
      history.back();
    }
  }, [dirty]);

  useEffect(() => {
    const onPop = (): void => {
      if (ignorePop.current) {
        ignorePop.current = false;
        return;
      }
      if (leaving.current || !guard.current) return;
      guard.current = false;
      if (dirtyRef.current) {
        pushGuard();
        setConfirmingExit(true);
      } else {
        window.removeEventListener('popstate', onPop);
        history.back();
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function leave(target: string): void {
    leaving.current = true;
    if (fromCard && target === exitPath) {
      history.go(guard.current ? -2 : -1);
      return;
    }
    if (guard.current) {
      guard.current = false;
      window.addEventListener('popstate', () => navigate(target, { replace: true }), {
        once: true,
      });
      history.back();
    } else {
      navigate(target, { replace: true });
    }
  }

  function close(): void {
    if (dirty) setConfirmingExit(true);
    else leave(exitPath);
  }

  async function save(): Promise<void> {
    if (!valid || saving) return;
    setSaving(true);
    const note = values.note.trim();
    const displayNumber = values.displayNumber.trim();
    const fields = {
      name: values.name.trim(),
      number: normalizeNumber(values.number, format),
      format,
      color: values.color,
      favorite: values.favorite,
    };
    let coverChange: CoverChange | undefined;
    if (coverDraft.kind === 'new') coverChange = { type: 'set', cover: coverDraft.cover };
    else if (coverDraft.kind === 'removed' && initial?.coverImageId)
      coverChange = { type: 'remove' };

    const saved = initial
      ? await updateCard(
          initial.id,
          { ...fields, displayNumber: displayNumber || undefined, note: note || undefined },
          coverChange,
        )
      : await addCard(
          {
            ...fields,
            ...(displayNumber ? { displayNumber } : null),
            ...(note ? { note } : null),
          },
          coverChange,
        );
    if (!saved) {
      setSaving(false);
      return;
    }
    await rememberColor(values.color);
    leave(`/card/${encodeURIComponent(saved.id)}`);
  }

  function startCrop(file: Blob, sourceIsOriginal: boolean): void {
    setCropSession({ source: file, sourceIsOriginal });
  }

  function handleCoverFile(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) startCrop(file, false);
  }

  async function reframe(): Promise<void> {
    if (coverDraft.kind === 'new') {
      const { cover } = coverDraft;
      startCrop(cover.original ?? cover.blob, cover.original !== undefined);
      return;
    }
    if (!initial?.coverImageId) return;
    try {
      const stored = await getCover(initial.coverImageId);
      if (stored) startCrop(stored.original ?? stored.blob, stored.original !== undefined);
    } catch (error) {
      console.error('Failed to load cover', error);
      showToast(t.form.coverFailed);
    }
  }

  function applyCrop({ blob, original }: CroppedCover): void {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const previewUrl = URL.createObjectURL(blob);
    previewUrlRef.current = previewUrl;
    setCoverDraft({ kind: 'new', cover: { id: crypto.randomUUID(), blob, original }, previewUrl });
    setCropSession(null);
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
    } catch (error) {
      console.error('Failed to read photo', error);
      showToast(t.form.photoFailed);
    } finally {
      setReading(false);
    }
  }

  const previewDigits = (values.displayNumber.trim() || values.number)
    .replace(/\s+/g, '')
    .slice(-4);

  return (
    <>
      <main className={styles.page} inert={cropSession !== null}>
        <header className={styles.top}>
          <IconButton label={t.form.close} onClick={close}>
            <CloseIcon />
          </IconButton>
          <h1 className={styles.title}>{initial ? t.form.titleEdit : t.form.titleNew}</h1>
          <button
            type="button"
            className={styles.save}
            disabled={!valid || saving}
            onClick={() => void save()}
          >
            {t.form.save}
          </button>
        </header>

        <div className={styles.preview}>
          <CardFace color={values.color} coverSrc={coverUrl} className={styles.previewCard}>
            <span className={styles.previewName}>{values.name.trim() || t.form.previewName}</span>
            {previewDigits ? (
              <small className={styles.previewDigits}>•••• {previewDigits}</small>
            ) : null}
          </CardFace>
        </div>

        {initial ? null : (
          <div className={styles.methods} role="group" aria-label={t.form.methods}>
            <button
              type="button"
              className={styles.method}
              onClick={() => {
                stashFormSnapshot({
                  values,
                  cover: coverDraft.kind === 'new' ? coverDraft.cover : null,
                });
                leave('/scan');
              }}
            >
              <CameraIcon />
              {t.form.methodScan}
            </button>
            <button
              type="button"
              className={styles.method}
              disabled={reading}
              onClick={() => {
                suppressAutoLockForPicker(photoRef.current);
                photoRef.current?.click();
              }}
            >
              <ImageIcon />
              {t.form.methodPhoto}
            </button>
            <button
              type="button"
              className={styles.method}
              onClick={() => nameRef.current?.focus()}
            >
              <KeyboardIcon />
              {t.form.methodManual}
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
            {t.form.number}
          </label>
          <input
            id={numberId}
            className={`${styles.input} ${styles.mono}`}
            type="text"
            value={values.number}
            maxLength={MAX_NUMBER}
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
              {t.form.checksumBad}
            </p>
          ) : null}
        </div>

        <div className={styles.field}>
          <span className={styles.label}>{t.form.color}</span>
          <ColorField value={values.color} onChange={(color) => set('color', color)} />
        </div>

        <div className={styles.field}>
          <span className={styles.label}>{t.form.cover}</span>
          {hasCover ? (
            <div className={styles.coverRow}>
              {coverUrl ? (
                <img className={styles.coverThumb} src={coverUrl} alt={t.form.coverPreviewAlt} />
              ) : (
                <span className={styles.coverThumb} />
              )}
              <button type="button" className={styles.coverButton} onClick={() => void reframe()}>
                {t.form.coverReframe}
              </button>
              <button
                type="button"
                className={styles.coverButton}
                onClick={() => setCoverDraft({ kind: 'removed' })}
              >
                {t.form.coverRemove}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className={styles.coverAdd}
              onClick={() => {
                suppressAutoLockForPicker(coverInputRef.current);
                coverInputRef.current?.click();
              }}
            >
              + {t.form.coverAdd}
            </button>
          )}
          <input
            ref={coverInputRef}
            type="file"
            accept="image/*"
            hidden
            data-testid="cover-input"
            onChange={handleCoverFile}
          />
        </div>

        <div className={styles.field}>
          <label htmlFor={noteId} className={styles.label}>
            {t.form.note}
          </label>
          <textarea
            id={noteId}
            className={styles.input}
            rows={3}
            maxLength={MAX_NOTE}
            value={values.note}
            placeholder={t.form.notePlaceholder}
            onChange={(event) => set('note', event.target.value)}
          />
        </div>

        <div className={styles.switchRow}>
          <span id={`${noteId}-fav`}>{t.form.favorite}</span>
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
          <summary className={styles.summary}>{t.form.advanced}</summary>
          <div className={styles.field}>
            <label htmlFor={formatId} className={styles.label}>
              {t.form.format}
            </label>
            <select
              id={formatId}
              className={styles.input}
              value={format}
              onChange={(event) => {
                const chosen = formatChoices.find((option) => option.value === event.target.value);
                if (chosen) set('format', chosen.value);
              }}
            >
              {formatChoices.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.field}>
            <label htmlFor={displayId} className={styles.label}>
              {t.form.displayNumber}
            </label>
            <input
              id={displayId}
              className={`${styles.input} ${styles.mono}`}
              type="text"
              value={values.displayNumber}
              maxLength={MAX_NUMBER}
              autoComplete="off"
              onChange={(event) => set('displayNumber', event.target.value)}
            />
            <p className={styles.hint}>{t.form.displayNumberHint}</p>
          </div>
        </details>

        {confirmingExit ? (
          <ConfirmDialog
            title={t.form.discardTitle}
            text={t.form.discardText}
            confirmLabel={t.form.discardConfirm}
            cancelLabel={t.form.discardCancel}
            onConfirm={() => leave(exitPath)}
            onCancel={() => setConfirmingExit(false)}
          />
        ) : null}
      </main>
      {cropSession ? (
        <CoverCropper
          source={cropSession.source}
          sourceIsOriginal={cropSession.sourceIsOriginal}
          onCancel={() => setCropSession(null)}
          onDone={applyCrop}
        />
      ) : null}
    </>
  );
}
