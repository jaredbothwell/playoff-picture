export type JsonRecord = Readonly<Record<string, unknown>>;

export function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export class InvalidResponseError extends Error {
  constructor(what: string) {
    super(`Unexpected response shape: ${what}`);
    this.name = 'InvalidResponseError';
  }
}

export function record(value: unknown, what: string): JsonRecord {
  if (!isRecord(value)) throw new InvalidResponseError(what);
  return value;
}

export function array(value: unknown, what: string): readonly unknown[] {
  if (!Array.isArray(value)) throw new InvalidResponseError(what);
  return value;
}

export function num(value: unknown, what: string): number {
  if (typeof value !== 'number' || Number.isNaN(value)) throw new InvalidResponseError(what);
  return value;
}

export function optNum(value: unknown): number | null {
  return typeof value === 'number' && !Number.isNaN(value) ? value : null;
}

export function str(value: unknown, what: string): string {
  if (typeof value !== 'string') throw new InvalidResponseError(what);
  return value;
}

export function optStr(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}
