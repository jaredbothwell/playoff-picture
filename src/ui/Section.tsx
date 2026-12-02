import type { ReactNode } from 'react';
import styles from './Section.module.css';

interface HeadProps {
  readonly title: string;
  readonly hint?: ReactNode;
  readonly actions?: ReactNode;
}

export function SectionHead({ title, hint, actions }: HeadProps) {
  return (
    <div className={styles.head}>
      <h2>{title}</h2>
      {hint && <span className={styles.hint}>{hint}</span>}
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}

interface Props extends HeadProps {
  readonly children: ReactNode;
}

export function Section({ children, ...head }: Props) {
  return (
    <section className={styles.section}>
      <SectionHead {...head} />
      {children}
    </section>
  );
}

export function SectionBody({ children }: { readonly children: ReactNode }) {
  return <section className={styles.section}>{children}</section>;
}
