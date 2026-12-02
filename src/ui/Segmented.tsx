import styles from './Segmented.module.css';

interface Option<T extends string> {
  readonly value: T;
  readonly label: string;
}

interface Props<T extends string> {
  readonly label: string;
  readonly options: readonly Option<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly stretch?: boolean;
  readonly className?: string;
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  stretch,
  className,
}: Props<T>) {
  const classes = [styles.segmented, stretch ? styles.stretch : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return (
    <div className={classes} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
