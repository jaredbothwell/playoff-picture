import styles from './WeekPicker.module.css';

interface Props {
  readonly weeks: readonly number[];
  readonly week: number;
  readonly lastRegularWeek: number;
  readonly onChange: (week: number) => void;
}

export function WeekPicker({ weeks, week, lastRegularWeek, onChange }: Props) {
  const index = weeks.indexOf(week);
  const previous = weeks[index - 1];
  const next = weeks[index + 1];
  return (
    <div className={styles.picker} role="group" aria-label="Week">
      <button
        type="button"
        className={styles.step}
        aria-label="Previous week"
        disabled={previous === undefined}
        onClick={() => previous !== undefined && onChange(previous)}
      >
        ‹
      </button>
      <select
        className={styles.select}
        value={week}
        aria-label="Week"
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {weeks.map((w) => (
          <option key={w} value={w}>
            {w > lastRegularWeek ? `Playoffs · Week ${w}` : `Week ${w}`}
          </option>
        ))}
      </select>
      <button
        type="button"
        className={styles.step}
        aria-label="Next week"
        disabled={next === undefined}
        onClick={() => next !== undefined && onChange(next)}
      >
        ›
      </button>
    </div>
  );
}
