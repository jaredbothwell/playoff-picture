import type { ReactNode } from 'react';
import styles from './SwitcherLabel.module.css';

interface Props {
  readonly media: ReactNode;
  readonly title: string;
  readonly subtitle?: string | undefined;
}

export function SwitcherBadge({ children }: { readonly children: ReactNode }) {
  return (
    <span className={styles.badge} aria-hidden>
      {children}
    </span>
  );
}

export function SwitcherLabel({ media, title, subtitle }: Props) {
  return (
    <span className={styles.label}>
      <span className={styles.media}>{media}</span>
      <span className={styles.text} data-collapsible>
        <span className={styles.title}>{title}</span>
        {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
      </span>
    </span>
  );
}
