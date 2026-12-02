import { Children, type CSSProperties, type ReactNode } from 'react';
import styles from './StatGrid.module.css';
import { balancedColumns } from './statGridColumns';
import type { StatTone } from './statTone';

type ColumnVars = CSSProperties & { [key: `--${string}`]: number };

export function StatGrid({ children }: { readonly children: ReactNode }) {
  const count = Children.toArray(children).length;
  const style: ColumnVars = {
    '--cols-lg': balancedColumns(count, 8),
    '--cols-md': balancedColumns(count, 4),
    '--cols-sm': balancedColumns(count, 2),
  };
  return (
    <div className={styles.wrap}>
      <div className={styles.grid} style={style}>
        {children}
      </div>
    </div>
  );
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
