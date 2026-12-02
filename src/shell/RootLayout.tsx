import { Outlet, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { Icon } from '../ui/Icon';
import styles from './RootLayout.module.css';
import { findSaved } from './savedLeagues';
import { Sidebar } from './Sidebar';
import { useShell } from './store';

function MobileBar({ onMenu }: { readonly onMenu: () => void }) {
  const { leagueId, season } = useParams({ strict: false });
  const savedLeagues = useShell((s) => s.savedLeagues);
  const name = leagueId ? findSaved(savedLeagues, leagueId)?.name : undefined;
  return (
    <header className={styles.bar}>
      <button
        type="button"
        className={styles.menu}
        aria-label="Open menu"
        aria-controls="sidebar"
        onClick={onMenu}
      >
        <Icon name="menu" size={22} />
      </button>
      <span className={styles.barTitle}>
        {name ?? 'Playoff Picture'}
        {season && <span className={styles.barMeta}> · {season}</span>}
      </span>
    </header>
  );
}

export function RootLayout() {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.shell}>
      <Sidebar open={open} onClose={() => setOpen(false)} />
      {open && (
        <button
          type="button"
          className={styles.backdrop}
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      )}
      <div className={styles.content}>
        <MobileBar onMenu={() => setOpen(true)} />
        <Outlet />
      </div>
    </div>
  );
}

export function WelcomePage() {
  return (
    <p className={styles.empty}>
      Add a Sleeper league ID to open its dashboard. Leagues you add are saved in this browser.
    </p>
  );
}
