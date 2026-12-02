import { useState, type ReactNode } from 'react';
import { z } from 'zod';
import { HeadToHeadRule } from '../../domain/league';
import { compactCount } from '../../ui/format';
import { CheckField, Field, FieldGroup } from '../../ui/Field';
import { PointsMode, ProbabilityModel, type SolverSettings } from './scenario';
import styles from './Toolbar.module.css';

interface Props {
  readonly settings: SolverSettings;
  readonly onSettings: (patch: Partial<SolverSettings>) => void;
  readonly status: ReactNode;
}

const MIN_CAP = 50;
const MAX_CAP = 400;
const capSchema = z.coerce.number().min(MIN_CAP).max(MAX_CAP);
const exactLimits = [16, 18, 20, 22];
const sampleCounts = [20000, 50000, 100000, 250000];

const headToHeadOptions: readonly { value: HeadToHeadRule; label: string }[] = [
  { value: HeadToHeadRule.None, label: 'Points for' },
  { value: HeadToHeadRule.WinPct, label: 'H2H win %, then PF' },
  { value: HeadToHeadRule.Sweep, label: 'H2H sweep, then PF' },
];

function parseHeadToHead(value: string): HeadToHeadRule {
  return headToHeadOptions.find((o) => o.value === value)?.value ?? HeadToHeadRule.None;
}

export function Toolbar({ settings, onSettings, status }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`${styles.toolbar}${open ? ` ${styles.open}` : ''}`}>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Done' : 'Solver settings'}
      </button>
      <div className={styles.fields}>
        <Field label="Tiebreak">
          <select
            value={settings.headToHead}
            onChange={(e) => onSettings({ headToHead: parseHeadToHead(e.target.value) })}
          >
            {headToHeadOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="PF tiebreak">
          <select
            value={settings.pointsMode}
            onChange={(e) =>
              onSettings({
                pointsMode:
                  e.target.value === PointsMode.Open ? PointsMode.Open : PointsMode.Bounded,
              })
            }
          >
            <option value={PointsMode.Bounded}>Weekly cap</option>
            <option value={PointsMode.Open}>No cap</option>
          </select>
        </Field>
        {settings.pointsMode === PointsMode.Bounded && (
          <Field label="Cap" narrow>
            <input
              key={settings.maxWeeklyScore}
              type="number"
              min={MIN_CAP}
              max={MAX_CAP}
              step={10}
              defaultValue={settings.maxWeeklyScore}
              onBlur={(e) => {
                const cap = capSchema.safeParse(e.currentTarget.value);
                if (!cap.success) {
                  e.currentTarget.value = String(settings.maxWeeklyScore);
                } else if (cap.data !== settings.maxWeeklyScore) {
                  onSettings({ maxWeeklyScore: cap.data });
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
            />
          </Field>
        )}
        <Field label="Odds model">
          <select
            value={settings.probabilityModel}
            onChange={(e) =>
              onSettings({
                probabilityModel:
                  e.target.value === ProbabilityModel.CoinFlip
                    ? ProbabilityModel.CoinFlip
                    : ProbabilityModel.Scoring,
              })
            }
          >
            <option value={ProbabilityModel.Scoring}>Team scoring</option>
            <option value={ProbabilityModel.CoinFlip}>Coin flip</option>
          </select>
        </Field>
        <Field label="Exact up to">
          <select
            value={settings.exactLimit}
            onChange={(e) => onSettings({ exactLimit: Number(e.target.value) })}
          >
            {exactLimits.map((p) => (
              <option key={p} value={2 ** p}>
                {compactCount(2 ** p)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Simulations">
          <select
            value={settings.sampleCount}
            onChange={(e) => onSettings({ sampleCount: Number(e.target.value) })}
          >
            {sampleCounts.map((c) => (
              <option key={c} value={c}>
                {compactCount(c)}
              </option>
            ))}
          </select>
        </Field>
        <FieldGroup label="Ties">
          <CheckField
            checked={settings.includeTies}
            onChange={(includeTies) => onSettings({ includeTies })}
          >
            Possible
          </CheckField>
        </FieldGroup>
      </div>
      <div className={styles.status}>{status}</div>
    </div>
  );
}
