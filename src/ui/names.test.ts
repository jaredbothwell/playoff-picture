import { describe, expect, it } from 'vitest';
import { UNCLAIMED_OWNER, type Team } from '../domain/league';
import { NameMode } from '../app/display';
import { displayTeam } from './names';

const team: Team = {
  id: '1',
  name: 'Первый секретарь Ботвелин',
  ownerName: 'jaredbothwell',
  avatarUrl: null,
  divisionId: null,
};

describe('displayTeam', () => {
  it('shows the team name with the username as the secondary name', () => {
    expect(displayTeam(team, NameMode.Team)).toMatchObject({
      name: 'Первый секретарь Ботвелин',
      altName: 'jaredbothwell',
    });
  });

  it('shows the username with the team name as the secondary name', () => {
    expect(displayTeam(team, NameMode.Owner)).toMatchObject({
      name: 'jaredbothwell',
      altName: 'Первый секретарь Ботвелин',
    });
  });

  it('falls back to the team name for unclaimed rosters', () => {
    const orphan = { ...team, ownerName: UNCLAIMED_OWNER };
    expect(displayTeam(orphan, NameMode.Owner).name).toBe(team.name);
  });
});
