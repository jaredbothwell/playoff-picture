import type { ReactNode } from 'react';
import styles from './Field.module.css';

interface Props {
  readonly label: string;
  readonly narrow?: boolean;
  readonly fill?: boolean;
  readonly children: ReactNode;
}

export function Field({ label, narrow = false, fill = false, children }: Props) {
  return (
    <label
      className={`${styles.field}${narrow ? ` ${styles.narrow}` : ''}${fill ? ` ${styles.fill}` : ''}`}
    >
      <span>{label}</span>
      {children}
    </label>
  );
}

export function FieldGroup({ label, children }: Props) {
  return (
    <div className={styles.field}>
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
