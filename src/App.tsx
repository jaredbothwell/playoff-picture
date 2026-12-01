import { useState } from 'react';
import { actions, useAppState } from './app/store';
import { LeagueSwitcher } from './ui/LeagueSwitcher';
import { LeagueView } from './ui/LeagueView';
import { SolveStatus } from './ui/SolveStatus';
import { ThemeMode } from './app/display';

const themeOptions: readonly { value: ThemeMode; label: string }[] = [
  { value: ThemeMode.Auto, label: 'Auto' },
  { value: ThemeMode.Light, label: 'Light' },
  { value: ThemeMode.Dark, label: 'Dark' },
];

export function App() {
  const state = useAppState();
  const { load } = state;
  const [settingsOpen, setSettingsOpen] = useState(false);
  return (
    <div className={`app${settingsOpen ? ' settings-open' : ''}`}>
      <header className="app-head">
        <LeagueSwitcher
          load={load}
          savedLeagues={state.savedLeagues}
          onLoad={actions.loadLeague}
          onRemove={actions.removeSavedLeague}
        />
        {load.kind === 'ready' && <SolveStatus result={state.result} solve={state.solve} />}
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
          timeline={state.timeline}
          timelineRunning={state.timelineRunning}
          tree={state.tree}
          myTeamId={state.myTeamId}
          focusTeamId={state.focusTeamId}
          liveWeek={load.source.liveWeek?.week ?? null}
          liveScores={state.liveScores}
          onLiveScores={actions.setLiveScores}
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
          {load.kind === 'error' && <p className="error">Couldn't load league: {load.message}</p>}
          {load.kind === 'loading' && <p className="muted">Loading league {load.leagueId}…</p>}
          {load.kind === 'idle' && (
            <p className="muted">
              Add a Sleeper league ID to see every way the playoff race can still end. Leagues you
              add are saved in this browser.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
