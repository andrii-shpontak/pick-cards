import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useT } from '../i18n';
import { hexToHsv, hsvToHex, normalizeHex, type Hsv } from '../lib/color';
import { PRESET_COLORS } from '../lib/palette';
import { useSettings } from '../state/store';
import styles from './ColorField.module.css';

interface ColorFieldProps {
  value: string;
  onChange: (color: string) => void;
}

const FALLBACK_HSV: Hsv = { h: 0, s: 1, v: 1 };
const KEY_STEP = 0.01;
const KEY_STEP_LARGE = 0.1;

function useDrag(onPoint: (x: number, y: number) => void) {
  const dragging = useRef(false);
  function report(event: ReactPointerEvent<HTMLElement>): void {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0;
    const y = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0;
    onPoint(Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y)));
  }
  return {
    onPointerDown(event: ReactPointerEvent<HTMLElement>) {
      dragging.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      report(event);
    },
    onPointerMove(event: ReactPointerEvent<HTMLElement>) {
      if (dragging.current) report(event);
    },
    onPointerUp() {
      dragging.current = false;
    },
    onPointerCancel() {
      dragging.current = false;
    },
  };
}

function stepFor(event: KeyboardEvent): number {
  return event.shiftKey || event.key === 'PageUp' || event.key === 'PageDown'
    ? KEY_STEP_LARGE
    : KEY_STEP;
}

function SaturationValueSquare({ hsv, onChange }: { hsv: Hsv; onChange: (hsv: Hsv) => void }) {
  const t = useT();
  const drag = useDrag((x, y) => onChange({ ...hsv, s: x, v: 1 - y }));

  function onAxisKey(axis: 's' | 'v', event: KeyboardEvent<HTMLDivElement>): void {
    const step = stepFor(event);
    const keys =
      axis === 's' ? { ArrowRight: step, ArrowLeft: -step } : { ArrowUp: step, ArrowDown: -step };
    const delta = (keys as Record<string, number | undefined>)[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    onChange({ ...hsv, [axis]: Math.min(1, Math.max(0, hsv[axis] + delta)) });
  }

  return (
    <div
      className={styles.square}
      style={{ backgroundColor: hsvToHex({ h: hsv.h, s: 1, v: 1 }) }}
      {...drag}
    >
      <div
        className={styles.axis}
        role="slider"
        tabIndex={0}
        aria-label={t.form.saturation}
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv.s * 100)}
        onKeyDown={(event) => onAxisKey('s', event)}
      />
      <div
        className={styles.axis}
        role="slider"
        tabIndex={0}
        aria-label={t.form.brightness}
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv.v * 100)}
        onKeyDown={(event) => onAxisKey('v', event)}
      />
      <span
        className={styles.knob}
        style={{
          left: `${hsv.s * 100}%`,
          top: `${(1 - hsv.v) * 100}%`,
          backgroundColor: hsvToHex(hsv),
        }}
      />
    </div>
  );
}

function HueSlider({ hue, onChange }: { hue: number; onChange: (hue: number) => void }) {
  const t = useT();
  const drag = useDrag((x) => onChange(Math.min(359.99, x * 360)));

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    const step = stepFor(event) * 100;
    let next: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = hue + step;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = hue - step;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = 359;
    if (next === null) return;
    event.preventDefault();
    onChange(Math.min(359.99, Math.max(0, next)));
  }

  return (
    <div
      className={styles.hue}
      role="slider"
      tabIndex={0}
      aria-label={t.form.hue}
      aria-valuemin={0}
      aria-valuemax={360}
      aria-valuenow={Math.round(hue)}
      onKeyDown={onKeyDown}
      {...drag}
    >
      <span
        className={styles.hueKnob}
        style={{ left: `${(hue / 360) * 100}%`, backgroundColor: hsvToHex({ h: hue, s: 1, v: 1 }) }}
      />
    </div>
  );
}

function Swatches({
  label,
  colors,
  value,
  onPick,
}: {
  label: string;
  colors: readonly string[];
  value: string;
  onPick: (color: string) => void;
}) {
  const t = useT();
  return (
    <div className={styles.swatches} role="radiogroup" aria-label={label}>
      {colors.map((color) => {
        const selected = color.toLowerCase() === value.toLowerCase();
        return (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`${t.form.colorOption} ${color}`}
            className={styles.swatch}
            onClick={() => onPick(color)}
          >
            <span
              className={selected ? styles.dotSelected : styles.dot}
              style={{ backgroundColor: color }}
            />
          </button>
        );
      })}
    </div>
  );
}

function HexInput({ value, onChange }: ColorFieldProps) {
  const t = useT();
  const id = useId();
  const [text, setText] = useState<string | null>(null);
  const invalid = text !== null && normalizeHex(text) === null;
  return (
    <div className={styles.hexRow}>
      <label htmlFor={id} className={styles.hexLabel}>
        {t.form.hex}
      </label>
      <div className={styles.hexField}>
        <input
          id={id}
          className={styles.hexInput}
          type="text"
          value={text ?? value}
          maxLength={7}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${id}-error` : undefined}
          onChange={(event) => {
            const next = event.target.value;
            setText(next);
            const normalized = normalizeHex(next);
            if (normalized) onChange(normalized);
          }}
          onBlur={() => setText(null)}
        />
        {invalid ? (
          <p id={`${id}-error`} className={styles.hexError} role="alert">
            {t.form.hexInvalid}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function ColorField({ value, onChange }: ColorFieldProps) {
  const t = useT();
  const { recentColors } = useSettings();
  const normalized = normalizeHex(value) ?? value;
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value) ?? FALLBACK_HSV);

  // Hue and saturation are lost in the hex form for greys, so keep them while the hex is unchanged.
  if (hsvToHex(hsv) !== normalized) {
    const external = hexToHsv(normalized);
    if (external) setHsv(external);
  }

  function applyHsv(next: Hsv): void {
    setHsv(next);
    onChange(hsvToHex(next));
  }

  const recent = recentColors ?? [];

  return (
    <div className={styles.picker} role="group" aria-label={t.form.colorPicker}>
      <Swatches
        label={t.form.quickColors}
        colors={PRESET_COLORS}
        value={normalized}
        onPick={onChange}
      />
      <SaturationValueSquare hsv={hsv} onChange={applyHsv} />
      <HueSlider hue={hsv.h} onChange={(h) => applyHsv({ ...hsv, h })} />
      <HexInput value={normalized} onChange={onChange} />
      {recent.length > 0 ? (
        <div className={styles.recent}>
          <span className={styles.recentLabel}>{t.form.recentColors}</span>
          <Swatches
            label={t.form.recentColors}
            colors={recent}
            value={normalized}
            onPick={onChange}
          />
        </div>
      ) : null}
    </div>
  );
}
