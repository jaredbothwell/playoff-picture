import type { ReactNode } from 'react';

export type WrapTeam = (teamId: string, node: ReactNode) => ReactNode;

export const noWrap: WrapTeam = (_, node) => node;
