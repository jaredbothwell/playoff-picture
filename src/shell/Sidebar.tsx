import { Link, useMatch } from '@tanstack/react-router';
import { Icon, type IconName } from '../ui/Icon';
import { NameMode } from '../ui/names';
import { Picker, type PickerSection } from '../ui/Picker';
import { PickerVariant } from '../ui/pickerVariant';
import { SwitcherLabel } from '../ui/SwitcherLabel';
import { TeamAvatar } from '../ui/TeamAvatar';
import { LeagueSwitcher } from './LeagueSwitcher';
import styles from './Sidebar.module.css';
import { shellActions, useShell } from './store';
import { ThemeMode } from './theme';
import { useSeason } from './useSeason';

const themeOptions: readonly { value: ThemeMode; label: string }[] = [
  { value: ThemeMode.Auto, label: 'Auto' },
  { value: ThemeMode.Light, label: 'Light' },
  { value: ThemeMode.Dark, label: 'Dark' },
];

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
      | '/$leagueId/$season/schedule'
      | '/$leagueId/$season/transactions'
      | '/$leagueId/$season/draft'
      | '/$leagueId/$season/history';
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
    { to: '/$leagueId/$season/transactions', label: 'Transactions', icon: 'transactions' },
    { to: '/$leagueId/$season/draft', label: 'Draft', icon: 'draft' },
    { to: '/$leagueId/$season/history', label: 'History', icon: 'history' },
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

const nameModeOptions: readonly { value: NameMode; label: string }[] = [
  { value: NameMode.Owner, label: 'Username' },
  { value: NameMode.Team, label: 'Team name' },
];

function TeamSwitcher() {
  const season = useSeason();
  const mine = season.myTeamId ? season.teams.get(season.myTeamId) : undefined;
  const claimed = [...season.teams.values()].filter((t) => t.ownerId !== null);
  const sections: PickerSection[] = [
    {
      key: 'teams',
      title: 'My team',
      items: [
        {
          key: 'none',
          label: 'None',
          selected: mine === undefined,
          onSelect: () => season.setMyTeam(null),
        },
        ...claimed.map((t) => ({
          key: t.id,
          label: t.name,
          selected: t.id === mine?.id,
          onSelect: () => season.setMyTeam(t.id),
        })),
      ],
    },
  ];
  return (
    <Picker
      label="My team"
      variant={PickerVariant.Switcher}
      trigger={
        <SwitcherLabel
          media={<TeamAvatar team={mine} size={36} />}
          title={mine?.name ?? 'No team selected'}
          subtitle={mine ? mine.altName : 'Choose your team'}
        />
      }
      sections={sections}
    />
  );
}

interface LiveSetting {
  readonly week: number;
  readonly on: boolean;
  readonly onChange: (on: boolean) => void;
}

function SettingsMenu({ live }: { readonly live: LiveSetting | null }) {
  const nameMode = useShell((s) => s.nameMode);
  const themeMode = useShell((s) => s.themeMode);
  const sections: PickerSection[] = [
    {
      key: 'names',
      title: 'Show names as',
      items: nameModeOptions.map((o) => ({
        key: o.value,
        label: o.label,
        selected: o.value === nameMode,
        onSelect: () => shellActions.setNameMode(o.value),
      })),
    },
    {
      key: 'theme',
      title: 'Theme',
      items: themeOptions.map((o) => ({
        key: o.value,
        label: o.label,
        selected: o.value === themeMode,
        onSelect: () => shellActions.setThemeMode(o.value),
      })),
    },
    ...(live
      ? [
          {
            key: 'live',
            title: `Week ${live.week}`,
            items: [
              {
                key: 'live',
                label: 'Count live scores as final',
                selected: live.on,
                onSelect: () => live.onChange(!live.on),
              },
            ],
          },
        ]
      : []),
  ];
  return (
    <Picker
      label="Settings"
      variant={PickerVariant.Action}
      trigger={<SwitcherLabel media={<Icon name="settings" size={20} />} title="Settings" />}
      sections={sections}
    />
  );
}

function SeasonBottom() {
  const season = useSeason();
  const week = season.source.liveWeek?.week;
  return (
    <>
      <TeamSwitcher />
      <SettingsMenu
        live={
          week === undefined
            ? null
            : { week, on: season.liveScores, onChange: season.setLiveScores }
        }
      />
    </>
  );
}

interface Props {
  readonly open: boolean;
  readonly onClose: () => void;
}

export function Sidebar({ open, onClose }: Props) {
  const collapsed = useShell((s) => s.sidebarCollapsed);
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
        <LeagueSwitcher />
      </div>
      {inSeason && <SeasonNav onNavigate={onClose} />}
      <div className={styles.bottom}>
        {inSeason ? <SeasonBottom /> : <SettingsMenu live={null} />}
      </div>
    </aside>
  );
}
