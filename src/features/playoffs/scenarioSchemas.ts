import { z } from 'zod';
import { lenientRecord } from '../../data/validate';
import { HeadToHeadRule } from '../../domain/league';
import { MedianOutcome, Outcome, PointsMode, ProbabilityModel } from './scenario';

export const scenarioSchema = z
  .object({
    gameLocks: lenientRecord(z.enum(Outcome)),
    medianLocks: lenientRecord(z.enum(MedianOutcome)),
  })
  .readonly();

const settingsShape = z.object({
  exactLimit: z.number().int().positive(),
  sampleCount: z.number().int().positive(),
  probabilityModel: z.enum(ProbabilityModel),
  includeTies: z.boolean(),
  pointsMode: z.enum(PointsMode),
  maxWeeklyScore: z.number().positive(),
  headToHead: z.enum(HeadToHeadRule),
});

export const solverSettingsSchema = settingsShape.readonly();

export const settingsOverridesSchema = settingsShape.partial().readonly();
export const legacySettingsOverridesSchema = settingsShape
  .omit({ maxWeeklyScore: true })
  .partial()
  .readonly();
