import { z } from 'zod';
import { PowerMethod } from './analytics/power';

const id = z
  .union([z.string().min(1), z.number().transform(String)])
  .optional()
  .catch(undefined);

const flag = z
  .union([z.literal(true), z.literal('true').transform((): true => true)])
  .optional()
  .catch(undefined);

export const homeSearchSchema = z.object({ league: id });
export const seasonSearchSchema = z.object({ team: id });
export const scoreboardSearchSchema = z.object({
  week: z.coerce.number().int().positive().optional().catch(undefined),
});
export const powerSearchSchema = z.object({
  method: z.enum(PowerMethod).optional().catch(undefined),
});
export const h2hSearchSchema = z.object({ a: id, b: id, playoffs: flag });
