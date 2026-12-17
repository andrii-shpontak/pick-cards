import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { getT, useT } from '../i18n';
import { RotateIcon } from './icons';
import {
  decodeDownscaled,
  encodeCanvas,
  renderCrop,
  rotateQuarterTurns,
  type Drawable,
} from '../lib/coverImage';
import {
  MAX_ZOOM,
  clampTransform,
  fitFrame,
  initialTransform,
  minScale,
  panBy,
  zoomAt,
  type CropTransform,
  type Size,
} from '../lib/cropGeometry';
import { showToast } from './toastStore';
import styles from './CoverCropper.module.css';

export interface CroppedCover {
  blob: Blob;
  original: Blob;
}

interface CoverCropperProps {
  source: Blob;
  sourceIsOriginal: boolean;
  onCancel: () => void;
  onDone: (result: CroppedCover) => void;
}

const FRAME_MARGIN = 20;
const ZOOM_STEP = 0.25;
const KEY_PAN_STEP = 24;

export function CoverCropper({ source, sourceIsOriginal, onCancel, onDone }: CoverCropperProps) {
  const t = useT();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchDistance = useRef(0);
  const [base, setBase] = useState<Drawable | null>(null);
  const [turns, setTurns] = useState(0);
  const [stage, setStage] = useState<Size>({ width: 0, height: 0 });
  const [transform, setTransform] = useState<CropTransform | null>(null);
  const [busy, setBusy] = useState(false);
  const onCancelRef = useRef(onCancel);

  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    const previous = document.activeElement;
    return () => {
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    decodeDownscaled(source).then(
      (canvas) => {
        if (!cancelled) setBase(canvas);
      },
      (error: unknown) => {
        console.error('Failed to decode cover photo', error);
        showToast(getT().cropper.failed);
        if (!cancelled) onCancelRef.current();
      },
    );
    return () => {
      cancelled = true;
    };
  }, [source]);

  useEffect(() => {
    const element = stageRef.current;
    if (!element) return;
    const measure = () => setStage({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const rotated = useMemo(() => (base ? rotateQuarterTurns(base, turns) : null), [base, turns]);
  const image: Size | null = rotated ? { width: rotated.width, height: rotated.height } : null;
  const frame = fitFrame(stage, FRAME_MARGIN);
  const ready = image !== null && stage.width > 0;

  // The transform restarts from the cover fit whenever the image or the frame geometry changes.
  const resetKey = image
    ? `${turns}:${Math.round(frame.width)}x${Math.round(frame.height)}:${image.width}x${image.height}`
    : '';
  const [appliedKey, setAppliedKey] = useState('');
  if (image && stage.width > 0 && appliedKey !== resetKey) {
    setAppliedKey(resetKey);
    setTransform(initialTransform(image, frame));
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !rotated || !transform || stage.width === 0) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(stage.width * ratio);
    canvas.height = Math.round(stage.height * ratio);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.imageSmoothingQuality = 'high';
    const left = stage.width / 2 - transform.cx * transform.scale;
    const top = stage.height / 2 - transform.cy * transform.scale;
    ctx.drawImage(
      rotated,
      left,
      top,
      rotated.width * transform.scale,
      rotated.height * transform.scale,
    );
    const frameLeft = (stage.width - frame.width) / 2;
    const frameTop = (stage.height - frame.height) / 2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
    ctx.beginPath();
    ctx.rect(0, 0, stage.width, stage.height);
    ctx.rect(frameLeft, frameTop, frame.width, frame.height);
    ctx.fill('evenodd');
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(frameLeft, frameTop, frame.width, frame.height);
  }, [rotated, transform, stage, frame.width, frame.height]);

  function update(change: (current: CropTransform, img: Size) => CropTransform): void {
    if (!image) return;
    setTransform((current) => (current ? change(current, image) : current));
  }

  function anchorOf(x: number, y: number): { x: number; y: number } {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: x - rect.left - rect.width / 2, y: y - rect.top - rect.height / 2 };
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinchDistance.current = a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    }
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const point = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, point);
    if (pointers.current.size === 1) {
      update((t, img) => panBy(t, point.x - previous.x, point.y - previous.y, img, frame));
      return;
    }
    const [a, b] = [...pointers.current.values()];
    if (!a || !b || pinchDistance.current === 0) return;
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    const ratio = distance / pinchDistance.current;
    pinchDistance.current = distance;
    const anchor = anchorOf((a.x + b.x) / 2, (a.y + b.y) / 2);
    update((t, img) => zoomAt(t, t.scale * ratio, anchor.x, anchor.y, img, frame));
  }

  function onPointerEnd(event: ReactPointerEvent<HTMLDivElement>): void {
    pointers.current.delete(event.pointerId);
    pinchDistance.current = 0;
  }

  function onWheel(event: ReactWheelEvent<HTMLDivElement>): void {
    const anchor = anchorOf(event.clientX, event.clientY);
    const factor = Math.exp(-event.deltaY * 0.002);
    update((t, img) => zoomAt(t, t.scale * factor, anchor.x, anchor.y, img, frame));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    const moves: Record<string, [number, number] | undefined> = {
      ArrowLeft: [KEY_PAN_STEP, 0],
      ArrowRight: [-KEY_PAN_STEP, 0],
      ArrowUp: [0, KEY_PAN_STEP],
      ArrowDown: [0, -KEY_PAN_STEP],
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    update((t, img) => panBy(t, move[0], move[1], img, frame));
  }

  function zoomBy(step: number): void {
    update((t, img) => {
      const min = minScale(img, frame);
      return zoomAt(t, min * Math.max(1, t.scale / min + step), 0, 0, img, frame);
    });
  }

  const zoomValue = image && transform ? transform.scale / minScale(image, frame) : 1;

  async function finish(): Promise<void> {
    if (!rotated || !transform || busy) return;
    setBusy(true);
    try {
      const blob = await renderCrop(rotated, clampTransform(transform, rotated, frame), frame);
      const original = base && !sourceIsOriginal ? await encodeCanvas(base, 0.85) : source;
      onDone({ blob, original });
    } catch (error) {
      console.error('Failed to render cover', error);
      showToast(t.form.coverFailed);
      setBusy(false);
    }
  }

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label={t.cropper.title}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onCancel();
        }
      }}
    >
      <header className={styles.top}>
        <button type="button" className={styles.textButton} onClick={onCancel} autoFocus>
          {t.cropper.cancel}
        </button>
        <h2 className={styles.title}>{t.cropper.title}</h2>
        <button
          type="button"
          className={styles.done}
          disabled={!ready || busy}
          onClick={() => void finish()}
        >
          {t.cropper.done}
        </button>
      </header>

      <div
        ref={stageRef}
        className={styles.stage}
        role="application"
        tabIndex={0}
        aria-label={t.cropper.area}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onWheel={onWheel}
        onKeyDown={onKeyDown}
      >
        <canvas ref={canvasRef} className={styles.canvas} />
        {ready ? null : <p className={styles.loading}>{t.cropper.loading}</p>}
      </div>

      <div className={styles.controls}>
        <button
          type="button"
          className={styles.round}
          aria-label={t.cropper.zoomOut}
          disabled={!ready}
          onClick={() => zoomBy(-ZOOM_STEP)}
        >
          −
        </button>
        <input
          type="range"
          className={styles.range}
          aria-label={t.cropper.zoom}
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={zoomValue}
          disabled={!ready}
          onChange={(event) => {
            const factor = Number(event.target.value);
            update((t, img) => zoomAt(t, minScale(img, frame) * factor, 0, 0, img, frame));
          }}
        />
        <button
          type="button"
          className={styles.round}
          aria-label={t.cropper.zoomIn}
          disabled={!ready}
          onClick={() => zoomBy(ZOOM_STEP)}
        >
          +
        </button>
        <button
          type="button"
          className={styles.rotate}
          aria-label={t.cropper.rotate}
          disabled={!ready}
          onClick={() => setTurns((current) => (current + 1) % 4)}
        >
          <RotateIcon size={18} /> {t.cropper.rotateLabel}
        </button>
      </div>
      <p className={styles.hint}>{t.cropper.hint}</p>
    </div>
  );
}
