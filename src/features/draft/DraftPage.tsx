import { getRouteApi } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { analyzeDraft } from '../../analytics/draft';
import { DraftStatus } from '../../domain/draft';
import { useSeason } from '../../shell/useSeason';
import { useTeamLink } from '../../shell/useTeamLink';
import { Dropdown } from '../../ui/Dropdown';
import { Page } from '../../ui/Page';
import { SectionBody } from '../../ui/Section';
import { Segmented } from '../../ui/Segmented';
import text from '../../ui/text.module.css';
import { DraftBoard } from './DraftBoard';
import { DraftCapital } from './DraftCapital';
import { DraftGrades } from './DraftGrades';
import { DraftPicks } from './DraftPicks';
import styles from './DraftPage.module.css';
import { DraftView, viewLabels } from './draftView';

const route = getRouteApi('/$leagueId/$season/draft');

const statusLabel = {
  [DraftStatus.PreDraft]: 'Upcoming',
  [DraftStatus.Drafting]: 'In progress',
  [DraftStatus.Complete]: 'Complete',
} as const;

export function DraftPage() {
  const { data, players } = route.useLoaderData();
  const { league, teams, myTeamId } = useSeason();
  const wrapTeam = useTeamLink();
  const [view, setView] = useState<DraftView>(DraftView.Board);
  const [chosen, setChosen] = useState<string | null>(null);
  const [capitalSeason, setCapitalSeason] = useState<string | null>(null);

  const draft = data.drafts.find((d) => d.id === chosen) ?? data.drafts[0];
  const analysis = useMemo(
    () => (draft ? analyzeDraft(draft, league, players) : null),
    [draft, league, players],
  );
  const trades = useMemo(
    () => [...(draft?.trades ?? []), ...data.futurePicks],
    [draft, data.futurePicks],
  );
  const seasons = useMemo(() => {
    if (!draft) return [];
    const upcoming = draft.status !== DraftStatus.Complete;
    const years = new Set(data.futurePicks.map((p) => p.season));
    if (upcoming) years.add(draft.season);
    return [...years].filter((y) => (upcoming ? y >= draft.season : y > draft.season)).sort();
  }, [draft, data.futurePicks]);

  if (!draft || !analysis) {
    return (
      <Page title="Draft">
        <p className={`${text.muted} ${text.empty}`}>No draft found for this season.</p>
      </Page>
    );
  }

  const views = Object.values(DraftView).filter(
    (v) => v !== DraftView.Capital || seasons.length > 0,
  );
  const activeSeason =
    capitalSeason && seasons.includes(capitalSeason) ? capitalSeason : seasons[0];
  const active = views.includes(view) ? view : DraftView.Board;
  const draftOptions = data.drafts.map((d, i) => ({
    value: d.id,
    label: `${d.season} draft${data.drafts.length > 1 ? ` ${i + 1}` : ''}`,
  }));

  return (
    <Page title="Draft">
      <SectionBody>
        <div className={styles.toolbar}>
          <Segmented
            stretch
            label="Draft view"
            options={views.map((v) => ({ value: v, label: viewLabels[v] }))}
            value={active}
            onChange={setView}
          />
          <div className={styles.info}>
            {data.drafts.length > 1 && (
              <Dropdown
                label="Draft"
                value={draft.id}
                options={draftOptions}
                onChange={setChosen}
              />
            )}
            <span>
              {draft.season} · {statusLabel[draft.status]} · {draft.teamCount} teams, {draft.rounds}{' '}
              rounds
            </span>
          </div>
        </div>
        {active === DraftView.Board && (
          <DraftBoard
            draft={draft}
            analysis={analysis}
            teams={teams}
            myTeamId={myTeamId}
            wrapTeam={wrapTeam}
          />
        )}
        {active === DraftView.Grades && (
          <DraftGrades
            draft={draft}
            analysis={analysis}
            teams={teams}
            myTeamId={myTeamId}
            wrapTeam={wrapTeam}
          />
        )}
        {active === DraftView.Picks && (
          <DraftPicks
            draft={draft}
            analysis={analysis}
            teams={teams}
            myTeamId={myTeamId}
            wrapTeam={wrapTeam}
          />
        )}
        {active === DraftView.Capital && activeSeason && (
          <>
            {seasons.length > 1 && (
              <div className={styles.seasons}>
                <Segmented
                  label="Draft season"
                  options={seasons.map((s) => ({ value: s, label: s }))}
                  value={activeSeason}
                  onChange={setCapitalSeason}
                />
              </div>
            )}
            <DraftCapital
              season={activeSeason}
              rounds={draft.rounds}
              teamIds={league.teams.map((t) => t.id)}
              trades={trades}
              teams={teams}
              myTeamId={myTeamId}
              wrapTeam={wrapTeam}
            />
          </>
        )}
      </SectionBody>
    </Page>
  );
}
