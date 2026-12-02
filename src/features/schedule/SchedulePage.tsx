import { useMemo, useState } from 'react';
import { scheduleStrength, standingsOrder } from '../../analytics/schedule';
import { useSeason } from '../../shell/useSeason';
import { Section } from '../../ui/Section';
import { Segmented } from '../../ui/Segmented';
import { AllPlayWeeks, ScheduleStrength } from './ScheduleStrength';
import styles from './SchedulePage.module.css';

const OddsModel = { Scoring: 'scoring', CoinFlip: 'coinflip' } as const;
type OddsModel = (typeof OddsModel)[keyof typeof OddsModel];

const oddsModels: readonly { value: OddsModel; label: string }[] = [
  { value: OddsModel.Scoring, label: 'Team scoring' },
  { value: OddsModel.CoinFlip, label: 'Coin flip' },
];

export function SchedulePage() {
  const { league, teams, focusTeamId, setFocus } = useSeason();
  const [model, setModel] = useState<OddsModel>(OddsModel.Scoring);
  const rows = useMemo(
    () => scheduleStrength(league, model === OddsModel.CoinFlip),
    [league, model],
  );
  const order = useMemo(() => standingsOrder(rows), [rows]);

  return (
    <main className={styles.page}>
      <Section
        title="Strength of schedule"
        hint="SOS is opponents' average points per game. Lower Left SOS means an easier path. Click a column to sort."
        actions={
          <Segmented label="Odds model" options={oddsModels} value={model} onChange={setModel} />
        }
      >
        <ScheduleStrength
          rows={rows}
          teams={teams}
          order={order}
          focusTeamId={focusTeamId}
          onFocus={setFocus}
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
        />
      </Section>
    </main>
  );
}
