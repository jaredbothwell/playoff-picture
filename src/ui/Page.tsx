import type { ReactNode } from 'react';
import styles from './Page.module.css';
import { PageHeader, type PageHeaderProps } from './PageHeader';

interface Props extends PageHeaderProps {
  readonly children: ReactNode;
}

export function Page({ children, ...header }: Props) {
  return (
    <>
      <PageHeader {...header} />
      <main className={styles.page}>{children}</main>
    </>
  );
}
