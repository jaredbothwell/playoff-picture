import type { ReactNode } from 'react';
import styles from './StatGrid.module.css';
import type { StatTone } from './statTone';

export function StatGrid({ children }: { readonly children: ReactNode }) {
  return <div className={styles.grid}>{children}</div>;
}

interface StatProps {
  readonly label: string;
  readonly value: string;
  readonly detail?: string | undefined;
  readonly tone?: StatTone | undefined;
}

export function Stat({ label, value, detail, tone }: StatProps) {
  return (
    <div className={styles.stat}>
      <span className={styles.label}>{label}</span>
      <span className={`${styles.value}${tone ? ` ${styles[tone]}` : ''}`}>{value}</span>
      {detail && <span className={styles.detail}>{detail}</span>}
    </div>
  );
}
