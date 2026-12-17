import { uk } from '../i18n/uk';
import { PRESET_COLORS } from '../lib/palette';
import styles from './ColorField.module.css';

interface ColorFieldProps {
  value: string;
  onChange: (color: string) => void;
}

export function ColorField({ value, onChange }: ColorFieldProps) {
  return (
    <div className={styles.swatches} role="radiogroup" aria-label={uk.form.color}>
      {PRESET_COLORS.map((color) => {
        const selected = color.toLowerCase() === value.toLowerCase();
        return (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`${uk.form.colorOption} ${color}`}
            className={styles.swatch}
            onClick={() => onChange(color)}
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
