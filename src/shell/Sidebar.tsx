import { Link, useMatch } from '@tanstack/react-router';
import type { League } from '../domain/league';
import { CheckField, FieldGroup } from '../ui/Field';
import { Dropdown } from '../ui/Dropdown';
import { Icon, type IconName } from '../ui/Icon';
import { NameMode } from '../ui/names';
import { Segmented } from '../ui/Segmented';
import { LeagueSwitcher } from './LeagueSwitcher';
import styles from './Sidebar.module.css';
import { shellActions, useShell } from './store';
import { ThemeMode } from './theme';
import { useSeason } from './useSeason';

const nameModes: readonly { value: NameMode; label: string }[] = [
  { value: NameMode.Owner, label: 'Username' },
  { value: NameMode.Team, label: 'Team' },
];

const themeOptions: readonly { value: ThemeMode; label: string }[] = [
  { value: ThemeMode.Auto, label: 'Auto' },
  { value: ThemeMode.Light, label: 'Light' },
  { value: ThemeMode.Dark, label: 'Dark' },
];

function statusLine(league: League, live: boolean): string {
  const { lastFinalWeek, lastRegularWeek } = league;
  if (lastFinalWeek <= 0) return 'Season not started';
  const left = lastRegularWeek - lastFinalWeek;
  const scored = `Week ${lastFinalWeek} ${live ? 'live scores' : 'final'}`;
  if (left <= 0) return live ? `${scored} · regular season over` : 'Regular season final';
  return `${scored} · ${left} ${left === 1 ? 'week' : 'weeks'} left`;
}

interface NavProps {
  readonly onNavigate: () => void;
}

function SeasonNav({ onNavigate }: NavProps) {
  const season = useSeason();
  const params = { leagueId: season.leagueId, season: season.season };
  const items: readonly {
    readonly to:
      | '/$leagueId/$season/overview'
      | '/$leagueId/$season/scoreboard'
      | '/$leagueId/$season/power'
      | '/$leagueId/$season/h2h'
      | '/$leagueId/$season/lineups'
      | '/$leagueId/$season/teams'
      | '/$leagueId/$season/playoffs'
      | '/$leagueId/$season/schedule';
    readonly label: string;
    readonly icon: IconName;
  }[] = [
    { to: '/$leagueId/$season/overview', label: 'Overview', icon: 'overview' },
    { to: '/$leagueId/$season/scoreboard', label: 'Scoreboard', icon: 'scoreboard' },
    { to: '/$leagueId/$season/power', label: 'Power rankings', icon: 'power' },
    { to: '/$leagueId/$season/lineups', label: 'Lineups', icon: 'lineups' },
    { to: '/$leagueId/$season/h2h', label: 'Head to head', icon: 'h2h' },
    { to: '/$leagueId/$season/teams', label: 'Teams', icon: 'teams' },
    { to: '/$leagueId/$season/playoffs', label: 'Playoffs', icon: 'playoffs' },
    { to: '/$leagueId/$season/schedule', label: 'Schedule', icon: 'schedule' },
  ];
  return (
    <>
      <nav className={styles.nav} aria-label="Dashboard">
        {items.map((item) => (
          <Link
            key={item.to}
            className={styles.link}
            to={item.to}
            params={params}
            search={(p) => (p.team === undefined ? {} : { team: p.team })}
            title={item.label}
            onClick={onNavigate}
          >
            <Icon name={item.icon} />
            <span className={styles.label}>{item.label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}

function SeasonSettings() {
  const season = useSeason();
  const teamOptions = [
    { value: '', label: 'None' },
    ...[...season.teams.values()]
      .filter((t) => t.ownerId !== null)
      .map((t) => ({ value: t.id, label: t.name })),
  ];
  return (
    <>
      <p className={styles.status}>{statusLine(season.league, season.liveScores)}</p>
      <div className={styles.controls}>
        <FieldGroup label="Names">
          <NameToggle />
        </FieldGroup>
        <FieldGroup label="My team">
          <Dropdown
            label="My team"
            value={season.myTeamId ?? ''}
            options={teamOptions}
            onChange={(teamId) => season.setMyTeam(teamId || null)}
          />
        </FieldGroup>
        {season.source.liveWeek && (
          <FieldGroup label={`Week ${season.source.liveWeek.week}`}>
            <CheckField
              title="Treat this week's current Sleeper scores as final"
              checked={season.liveScores}
              onChange={season.setLiveScores}
            >
              Count live scores
            </CheckField>
          </FieldGroup>
        )}
      </div>
    </>
  );
}

function NameToggle() {
  const nameMode = useShell((s) => s.nameMode);
  return (
    <Segmented
      label="Show names as"
      options={nameModes}
      value={nameMode}
      onChange={shellActions.setNameMode}
      stretch
    />
  );
}

interface Props {
  readonly open: boolean;
  readonly onClose: () => void;
}

export function Sidebar({ open, onClose }: Props) {
  const collapsed = useShell((s) => s.sidebarCollapsed);
  const themeMode = useShell((s) => s.themeMode);
  const inSeason = useMatch({ from: '/$leagueId/$season', shouldThrow: false }) !== undefined;
  const classes = [styles.sidebar, collapsed ? styles.collapsed : '', open ? styles.open : '']
    .filter(Boolean)
    .join(' ');

  return (
    <aside
      id="sidebar"
      className={classes}
      aria-label="League navigation"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <div className={styles.top}>
        <div className={styles.full}>
          <LeagueSwitcher />
        </div>
        <button
          type="button"
          className={`${styles.iconButton} ${styles.collapseButton}`}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          onClick={() => shellActions.setSidebarCollapsed(!collapsed)}
        >
          <Icon name={collapsed ? 'expand' : 'collapse'} />
        </button>
      </div>
      {inSeason && <SeasonNav onNavigate={onClose} />}
      <div className={`${styles.bottom} ${styles.full}`}>
        {inSeason && <SeasonSettings />}
        <Segmented
          label="Color theme"
          options={themeOptions}
          value={themeMode}
          onChange={shellActions.setThemeMode}
          stretch
        />
      </div>
    </aside>
  );
}
