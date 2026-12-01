import { useState } from 'react';
import type { SavedLeague } from '../app/persistence';
import { findSaved } from '../app/savedLeagues';
import type { LoadState } from '../app/store';
import { Picker, type PickerSection } from './Picker';

interface Props {
  readonly load: LoadState;
  readonly savedLeagues: readonly SavedLeague[];
  readonly onLoad: (leagueId: string) => void;
  readonly onRemove: (leagueId: string) => void;
}

function currentLeagueId(load: LoadState): string | null {
  if (load.kind === 'ready') return load.league.id;
  return load.kind === 'idle' ? null : load.leagueId;
}

function AddLeagueForm({
  busy,
  onLoad,
  onCancel,
}: {
  readonly busy: boolean;
  readonly onLoad: (leagueId: string) => void;
  readonly onCancel: (() => void) | null;
}) {
  return (
    <form
      className="league-form"
      onSubmit={(e) => {
        e.preventDefault();
        const value = new FormData(e.currentTarget).get('leagueId');
        if (typeof value === 'string' && value.trim()) onLoad(value);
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
        <button type="button" className="league-form-cancel" onClick={onCancel}>
          Cancel
        </button>
      )}
    </form>
  );
}

function statusLine(load: LoadState): string | null {
  if (load.kind === 'loading') return 'Loading…';
  if (load.kind !== 'ready') return null;
  const { lastFinalWeek, lastRegularWeek } = load.league;
  const left = lastRegularWeek - lastFinalWeek;
  const live = load.source.liveWeek?.week === lastFinalWeek;
  const scored = `Week ${lastFinalWeek} ${live ? 'live scores' : 'final'}`;
  if (left <= 0) return live ? `${scored} · regular season over` : 'Regular season final';
  return `${scored} · ${left} ${left === 1 ? 'week' : 'weeks'} left`;
}

export function LeagueSwitcher({ load, savedLeagues, onLoad, onRemove }: Props) {
  const [adding, setAdding] = useState(false);
  const currentId = currentLeagueId(load);
  const active = currentId ? findSaved(savedLeagues, currentId) : undefined;
  const sorted = savedLeagues.slice().sort((a, b) => a.name.localeCompare(b.name));
  const seasons = active
    ? active.seasons.slice().sort((a, b) => b.season.localeCompare(a.season))
    : [];
  const status = statusLine(load);

  if (adding || savedLeagues.length === 0) {
    return (
      <div className="brand adding">
        <h1>Playoff Picture</h1>
        <AddLeagueForm
          busy={load.kind === 'loading'}
          onLoad={(id) => {
            setAdding(false);
            onLoad(id);
          }}
          onCancel={savedLeagues.length > 0 ? () => setAdding(false) : null}
        />
      </div>
    );
  }

  const leagueSections: PickerSection[] = [
    {
      key: 'saved',
      title: 'Saved leagues',
      items: sorted.map((s) => ({
        key: s.id,
        label: s.name,
        selected: s.id === active?.id,
        onSelect: () => {
          if (s.id !== active?.id) onLoad(s.id);
        },
      })),
    },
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
                onSelect: () => onRemove(active.id),
              },
            ]
          : []),
      ],
    },
  ];
  const seasonSections: PickerSection[] = [
    {
      key: 'seasons',
      items: seasons.map((s) => ({
        key: s.id,
        label: s.season,
        selected: s.id === currentId,
        onSelect: () => {
          if (s.id !== currentId) onLoad(s.id);
        },
      })),
    },
  ];
  const currentSeason = seasons.find((s) => s.id === currentId)?.season;

  return (
    <div className="brand">
      <h1>
        <Picker
          label="League"
          className="league-pick"
          trigger={active?.name ?? (load.kind === 'loading' ? 'Loading…' : 'Choose a league')}
          sections={leagueSections}
        />
      </h1>
      <p className="muted league-meta">
        {seasons.length > 1 && currentSeason ? (
          <span>
            <Picker
              label="Season"
              className="season-pick"
              trigger={currentSeason}
              sections={seasonSections}
            />
          </span>
        ) : (
          load.kind === 'ready' && <span>{load.league.season}</span>
        )}
        {status && <span>{status}</span>}
      </p>
    </div>
  );
}
