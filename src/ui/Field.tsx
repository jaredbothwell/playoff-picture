import type { ReactNode } from 'react';
import styles from './Field.module.css';

interface Props {
  readonly label: string;
  readonly narrow?: boolean;
  readonly children: ReactNode;
}

export function Field({ label, narrow = false, children }: Props) {
  return (
    <label className={`${styles.field}${narrow ? ` ${styles.narrow}` : ''}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export function FieldGroup({
  label,
  inline = false,
  children,
}: {
  readonly label: string;
  readonly inline?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div className={`${styles.field}${inline ? ` ${styles.inline}` : ''}`}>
      <span>{label}</span>
      {children}
    </div>
  );
}

export function CheckField({
  title,
  checked,
  onChange,
  children,
}: {
  readonly title?: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly children: ReactNode;
}) {
  return (
    <label className={styles.check} title={title}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}
