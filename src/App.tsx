import { useState } from 'react';
import { actions, useAppState, type LoadState } from './app/store';
import { LeagueView } from './ui/LeagueView';
import { SolveStatus } from './ui/SolveStatus';
import { ThemeMode } from './ui/theme';

const themeOptions: readonly { value: ThemeMode; label: string }[] = [
  { value: ThemeMode.Auto, label: 'Auto' },
  { value: ThemeMode.Light, label: 'Light' },
  { value: ThemeMode.Dark, label: 'Dark' },
];

function LeagueForm({ load }: { readonly load: LoadState }) {
  const current =
    load.kind === 'ready' ? load.league.id : load.kind === 'idle' ? '' : load.leagueId;
  return (
    <form
      className="league-form"
      onSubmit={(e) => {
        e.preventDefault();
        const value = new FormData(e.currentTarget).get('leagueId');
        if (typeof value === 'string') actions.loadLeague(value);
      }}
    >
      <input
        key={current}
        name="leagueId"
        defaultValue={current}
        placeholder="Sleeper league ID"
        inputMode="numeric"
        aria-label="Sleeper league ID"
      />
      <button type="submit" disabled={load.kind === 'loading'}>
        {load.kind === 'loading' ? 'Loading…' : 'Load'}
      </button>
    </form>
  );
}

export function App() {
  const state = useAppState();
  const { load } = state;
  const [settingsOpen, setSettingsOpen] = useState(false);
  return (
    <div className={`app${settingsOpen ? ' settings-open' : ''}`}>
      <header className="app-head">
        <div className="brand">
          <h1>{load.kind === 'ready' ? load.league.name : 'Playoff Picture'}</h1>
          {load.kind === 'ready' && (
            <p className="muted">
              {load.league.season} · week {load.league.lastFinalWeek} final ·{' '}
              {load.league.lastRegularWeek - load.league.lastFinalWeek} weeks left
            </p>
          )}
        </div>
        {load.kind === 'ready' && <SolveStatus result={state.result} solve={state.solve} />}
        <LeagueForm load={load} />
        <div className="segmented theme-toggle" role="group" aria-label="Color theme">
          {themeOptions.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={state.themeMode === o.value}
              onClick={() => actions.setThemeMode(o.value)}
            >
              {o.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="settings-toggle"
          aria-expanded={settingsOpen}
          onClick={() => setSettingsOpen(!settingsOpen)}
        >
          {settingsOpen ? 'Done' : 'Settings'}
        </button>
      </header>

      {load.kind === 'ready' && state.settings ? (
        <LeagueView
          league={load.league}
          scenario={state.scenario}
          settings={state.settings}
          result={state.result}
          solve={state.solve}
          timeline={state.timeline}
          timelineRunning={state.timelineRunning}
          tree={state.tree}
          myTeamId={state.myTeamId}
          focusTeamId={state.focusTeamId}
          nameMode={state.nameMode}
          onNameMode={actions.setNameMode}
          onFocus={actions.setFocus}
          onMyTeam={actions.setMyTeam}
          onSettings={actions.updateSettings}
          onLock={actions.setGameLock}
          onMedianLock={actions.setMedianLock}
          onClearLocks={actions.clearLocks}
        />
      ) : (
        <div className="empty">
          {load.kind === 'error' && <p className="error">Couldn’t load league: {load.message}</p>}
          {load.kind === 'loading' && <p className="muted">Loading league {load.leagueId}…</p>}
          {load.kind === 'idle' && (
            <p className="muted">
              Enter a Sleeper league ID to see every way the playoff race can still end.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
