import { useMemo, useState } from 'react';
import { seasonMatrix } from '../../analytics/matrix';
import { scheduleStrength } from '../../analytics/schedule';
import { standings } from '../../analytics/standings';
import { useSeason } from '../../shell/useSeason';
import { Page } from '../../ui/Page';
import { Section } from '../../ui/Section';
import { Segmented } from '../../ui/Segmented';
import { useMatchupLink } from '../../shell/useMatchupLink';
import { useTeamLink } from '../../shell/useTeamLink';
import { AllPlayWeeks, ScheduleStrength } from './ScheduleStrength';
import { SeasonMatrix } from './SeasonMatrix';

const OddsModel = { Scoring: 'scoring', CoinFlip: 'coinflip' } as const;
type OddsModel = (typeof OddsModel)[keyof typeof OddsModel];

const oddsModels: readonly { value: OddsModel; label: string }[] = [
  { value: OddsModel.Scoring, label: 'Team scoring' },
  { value: OddsModel.CoinFlip, label: 'Coin flip' },
];

export function SchedulePage() {
  const { league, source, teams, myTeamId, focusTeamId, setFocus } = useSeason();
  const wrapTeam = useTeamLink();
  const matchupLink = useMatchupLink();
  const [model, setModel] = useState<OddsModel>(OddsModel.Scoring);
  const rows = useMemo(
    () => scheduleStrength(league, model === OddsModel.CoinFlip),
    [league, model],
  );
  const matrix = useMemo(() => seasonMatrix(league, model === OddsModel.CoinFlip), [league, model]);
  const currentWeek = source.liveWeek?.week ?? league.lastFinalWeek + 1;
  const order = useMemo(() => standings(league).map((r) => r.teamId), [league]);

  return (
    <Page>
      <Section
        title="Season schedule"
        hint="Every team's opponent each week. Played games show the score; open games show win chance."
        actions={
          <Segmented label="Odds model" options={oddsModels} value={model} onChange={setModel} />
        }
      >
        <SeasonMatrix
          matrix={matrix}
          order={order}
          teams={teams}
          myTeamId={myTeamId}
          currentWeek={currentWeek}
          wrapTeam={wrapTeam}
          matchupLink={matchupLink}
        />
      </Section>
      <Section
        title="Strength of schedule"
        hint="SOS is opponents' average points per game. Lower Left SOS means an easier path. Click a column to sort."
      >
        <ScheduleStrength
          rows={rows}
          teams={teams}
          order={order}
          focusTeamId={focusTeamId}
          onFocus={setFocus}
          wrapTeam={wrapTeam}
        />
      </Section>
      <Section
        title="All-play by week"
        hint="Each week's record if a team had played every other team that week."
      >
        <AllPlayWeeks
          rows={rows}
          teamCount={league.teams.length}
          teams={teams}
          order={order}
          focusTeamId={focusTeamId}
          onFocus={setFocus}
          wrapTeam={wrapTeam}
        />
      </Section>
    </Page>
  );
}
