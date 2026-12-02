import type { ReactNode } from 'react';

export type WrapTeam = (teamId: string, node: ReactNode) => ReactNode;

export const noWrap: WrapTeam = (_, node) => node;

export type MatchupLink = (gameId: string, content: ReactNode, className?: string) => ReactNode;

export const noMatchupLink: MatchupLink = () => null;
