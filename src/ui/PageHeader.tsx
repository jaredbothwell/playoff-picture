import { use, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import styles from './PageHeader.module.css';
import { TopBarSlot } from './topBarSlot';

export interface PageHeaderProps {
  readonly title: string;
  readonly hint?: ReactNode;
  readonly actions?: ReactNode;
}

export function PageHeader({ title, hint, actions }: PageHeaderProps) {
  const slot = use(TopBarSlot);
  if (!slot) return null;
  return createPortal(
    <>
      <h1 className={styles.title}>{title}</h1>
      {hint && <span className={styles.hint}>{hint}</span>}
      {actions && <div className={styles.actions}>{actions}</div>}
    </>,
    slot,
  );
}
