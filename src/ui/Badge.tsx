import type { ReactNode } from 'react';
import styles from './Badge.module.css';
import type { BadgeTone } from './badgeTone';

export function Badge({
  tone,
  className,
  children,
}: {
  readonly tone: BadgeTone;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <span className={`${styles.badge} ${styles[tone]}${className ? ` ${className}` : ''}`}>
      {children}
    </span>
  );
}
