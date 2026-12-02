import { z } from 'zod';

export class ValidationError extends Error {
  constructor(what: string, issues: string) {
    super(`Unexpected ${what}:\n${issues}`);
    this.name = 'ValidationError';
  }
}

export function parse<S extends z.ZodType>(schema: S, value: unknown, what: string): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) throw new ValidationError(what, z.prettifyError(result.error));
  return result.data;
}

export function lenientArray<S extends z.ZodType>(item: S) {
  return z.array(z.unknown()).transform((values): z.output<S>[] =>
    values.flatMap((value) => {
      const result = item.safeParse(value);
      return result.success ? [result.data] : [];
    }),
  );
}

export function lenientRecord<S extends z.ZodType>(value: S) {
  return z.record(z.string(), z.unknown()).transform((entries): Record<string, z.output<S>> =>
    Object.fromEntries(
      Object.entries(entries).flatMap(([key, raw]) => {
        const result = value.safeParse(raw);
        return result.success ? [[key, result.data] as const] : [];
      }),
    ),
  );
}
