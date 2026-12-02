export interface PlayerInfo {
  readonly id: string;
  readonly name: string;
  readonly team: string | null;
  readonly positions: readonly string[];
}

export type PlayerDirectory = ReadonlyMap<string, PlayerInfo>;
