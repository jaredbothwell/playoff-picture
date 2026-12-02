import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { z } from 'zod';
import { LeagueId } from '../data/sleeper/schemas';
import { Picker, type PickerSection } from '../ui/Picker';
import { PickerVariant } from '../ui/pickerVariant';
import styles from './LeagueSwitcher.module.css';
import { findSaved } from './savedLeagues';
import { shellActions, useShell } from './store';

function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words.slice(0, 2).map((w) => w.charAt(0)) : [name.slice(0, 2)];
  return letters.join('').toUpperCase();
}

function AddLeagueForm({ onCancel }: { readonly onCancel: (() => void) | null }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async (input: string) => {
    const leagueId = LeagueId.safeParse(input.trim());
    if (!leagueId.success) {
      setError(leagueId.error.issues[0]?.message ?? 'Enter a Sleeper league ID');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const added = await shellActions.addLeague(leagueId.data);
      onCancel?.();
      await navigate({
        to: '/$leagueId/$season',
        params: { leagueId: added.leagueId, season: added.season },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          void add(z.string().catch('').parse(new FormData(e.currentTarget).get('leagueId')));
        }}
      >
        <input
          name="leagueId"
          placeholder="Sleeper league ID"
          inputMode="numeric"
          aria-label="Sleeper league ID"
          autoFocus={onCancel !== null}
        />
        <button type="submit" disabled={busy}>
          {busy ? 'Loading…' : 'Add'}
        </button>
        {onCancel && (
          <button type="button" className={styles.cancel} onClick={onCancel}>
            Cancel
          </button>
        )}
      </form>
      {error && <p className={styles.formError}>{error}</p>}
    </div>
  );
}

export function LeagueSwitcher() {
  const navigate = useNavigate();
  const { leagueId, season } = useParams({ strict: false });
  const savedLeagues = useShell((s) => s.savedLeagues);
  const [adding, setAdding] = useState(false);
  const active = leagueId ? findSaved(savedLeagues, leagueId) : undefined;
  const sorted = savedLeagues.slice().sort((a, b) => a.name.localeCompare(b.name));
  const seasons = active
    ? active.seasons.slice().sort((a, b) => b.season.localeCompare(a.season))
    : [];

  if (adding || savedLeagues.length === 0) {
    return (
      <div className={`${styles.brand} ${styles.adding}`}>
        <h1>Playoff Picture</h1>
        <AddLeagueForm onCancel={savedLeagues.length > 0 ? () => setAdding(false) : null} />
      </div>
    );
  }

  const sections: PickerSection[] = [
    {
      key: 'saved',
      title: 'Saved leagues',
      items: sorted.map((s) => ({
        key: s.id,
        label: s.name,
        selected: s.id === active?.id,
        onSelect: () => {
          if (s.id !== active?.id) void navigate({ to: '/$leagueId', params: { leagueId: s.id } });
        },
      })),
    },
    ...(active && seasons.length > 1
      ? [
          {
            key: 'seasons',
            title: 'Season',
            items: seasons.map((s) => ({
              key: s.id,
              label: s.season,
              selected: s.season === season,
              onSelect: () => {
                if (s.season === season) return;
                void navigate({
                  to: '.',
                  params: (prev) => ({ ...prev, leagueId: active.id, season: s.season }),
                  search: {},
                });
              },
            })),
          },
        ]
      : []),
    {
      key: 'manage',
      items: [
        { key: 'add', label: 'Add league…', onSelect: () => setAdding(true) },
        ...(active
          ? [
              {
                key: 'remove',
                label: 'Remove this league',
                danger: true,
                onSelect: () => {
                  const remaining = shellActions.removeLeague(active.id);
                  const next = remaining[0];
                  void (next
                    ? navigate({ to: '/$leagueId', params: { leagueId: next.id } })
                    : navigate({ to: '/' }));
                },
              },
            ]
          : []),
      ],
    },
  ];

  const name = active?.name ?? 'Choose a league';

  return (
    <Picker
      label="League and season"
      variant={PickerVariant.Switcher}
      trigger={
        <span className={styles.trigger}>
          <span className={styles.avatar} aria-hidden>
            {initials(name)}
          </span>
          <span className={styles.text} data-collapsible>
            <span className={styles.name}>{name}</span>
            {season && <span className={styles.season}>{season}</span>}
          </span>
        </span>
      }
      sections={sections}
    />
  );
}
