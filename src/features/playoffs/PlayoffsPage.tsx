import { useEffect } from 'react';
import { useSeason } from '../../shell/useSeason';
import { PlayoffsView } from './PlayoffsView';
import { SolveStatus } from './SolveStatus';
import { playoffsActions, usePlayoffs } from './store';
import { Toolbar } from './Toolbar';

export function PlayoffsPage() {
  const { league, teams, myTeamId, focusTeamId, setFocus } = useSeason();
  const syncedLeague = usePlayoffs((s) => s.league);
  const settings = usePlayoffs((s) => s.settings);
  const scenario = usePlayoffs((s) => s.scenario);
  const result = usePlayoffs((s) => s.result);
  const solve = usePlayoffs((s) => s.solve);
  const timeline = usePlayoffs((s) => s.timeline);
  const timelineRunning = usePlayoffs((s) => s.timelineRunning);
  const tree = usePlayoffs((s) => s.tree);

  useEffect(() => {
    playoffsActions.sync(league, focusTeamId);
  }, [league, focusTeamId]);

  useEffect(() => playoffsActions.stop, []);

  if (!settings || syncedLeague !== league) return null;

  return (
    <>
      <Toolbar
        settings={settings}
        onSettings={playoffsActions.updateSettings}
        status={<SolveStatus result={result} solve={solve} />}
      />
      <PlayoffsView
        league={league}
        teams={teams}
        scenario={scenario}
        settings={settings}
        result={result}
        timeline={timeline}
        timelineRunning={timelineRunning}
        tree={tree}
        myTeamId={myTeamId}
        focusTeamId={focusTeamId}
        onFocus={setFocus}
        onLock={playoffsActions.setGameLock}
        onMedianLock={playoffsActions.setMedianLock}
        onClearLocks={playoffsActions.clearLocks}
      />
    </>
  );
}
