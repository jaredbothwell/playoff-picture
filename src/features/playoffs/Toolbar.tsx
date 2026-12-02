import { useState, type ReactNode } from 'react';
import { z } from 'zod';
import { HeadToHeadRule } from '../../domain/league';
import { compactCount } from '../../ui/format';
import { Dropdown } from '../../ui/Dropdown';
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
const exactLimitOptions = [16, 18, 20, 22].map((p) => ({
  value: 2 ** p,
  label: compactCount(2 ** p),
}));
const sampleCountOptions = [20000, 50000, 100000, 250000].map((c) => ({
  value: c,
  label: compactCount(c),
}));
const pointsModeOptions: readonly { value: PointsMode; label: string }[] = [
  { value: PointsMode.Bounded, label: 'Weekly cap' },
  { value: PointsMode.Open, label: 'No cap' },
];
const probabilityOptions: readonly { value: ProbabilityModel; label: string }[] = [
  { value: ProbabilityModel.Scoring, label: 'Team scoring' },
  { value: ProbabilityModel.CoinFlip, label: 'Coin flip' },
];

const headToHeadOptions: readonly { value: HeadToHeadRule; label: string }[] = [
  { value: HeadToHeadRule.None, label: 'Points for' },
  { value: HeadToHeadRule.WinPct, label: 'H2H win %, then PF' },
  { value: HeadToHeadRule.Sweep, label: 'H2H sweep, then PF' },
];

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
        <FieldGroup label="Tiebreak">
          <Dropdown
            label="Tiebreak"
            value={settings.headToHead}
            options={headToHeadOptions}
            onChange={(headToHead) => onSettings({ headToHead })}
          />
        </FieldGroup>
        <FieldGroup label="PF tiebreak">
          <Dropdown
            label="PF tiebreak"
            value={settings.pointsMode}
            options={pointsModeOptions}
            onChange={(pointsMode) => onSettings({ pointsMode })}
          />
        </FieldGroup>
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
        <FieldGroup label="Odds model">
          <Dropdown
            label="Odds model"
            value={settings.probabilityModel}
            options={probabilityOptions}
            onChange={(probabilityModel) => onSettings({ probabilityModel })}
          />
        </FieldGroup>
        <FieldGroup label="Exact up to">
          <Dropdown
            label="Exact up to"
            value={settings.exactLimit}
            options={exactLimitOptions}
            onChange={(exactLimit) => onSettings({ exactLimit })}
          />
        </FieldGroup>
        <FieldGroup label="Simulations">
          <Dropdown
            label="Simulations"
            value={settings.sampleCount}
            options={sampleCountOptions}
            onChange={(sampleCount) => onSettings({ sampleCount })}
          />
        </FieldGroup>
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
