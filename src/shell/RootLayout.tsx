import { Outlet } from '@tanstack/react-router';
import { useState } from 'react';
import { Icon } from '../ui/Icon';
import { TopBarSlot } from '../ui/topBarSlot';
import styles from './RootLayout.module.css';
import { Sidebar } from './Sidebar';
import { shellActions, useShell } from './store';

const MOBILE_QUERY = '(width <= 900px)';

function TopBar({
  onMenu,
  slotRef,
}: {
  readonly onMenu: () => void;
  readonly slotRef: (element: HTMLDivElement | null) => void;
}) {
  const collapsed = useShell((s) => s.sidebarCollapsed);
  return (
    <header className={styles.bar}>
      <button
        type="button"
        className={styles.toggle}
        aria-label="Toggle sidebar"
        aria-controls="sidebar"
        aria-expanded={!collapsed}
        onClick={() => {
          if (window.matchMedia(MOBILE_QUERY).matches) onMenu();
          else shellActions.setSidebarCollapsed(!collapsed);
        }}
      >
        <Icon name="sidebar" size={20} />
      </button>
      <span className={styles.divider} aria-hidden />
      <div ref={slotRef} className={styles.slot} />
    </header>
  );
}

export function RootLayout() {
  const [open, setOpen] = useState(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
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
        <TopBar onMenu={() => setOpen(true)} slotRef={setSlot} />
        <TopBarSlot value={slot}>
          <Outlet />
        </TopBarSlot>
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
