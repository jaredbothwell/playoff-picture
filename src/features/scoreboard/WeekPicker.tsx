import { Dropdown } from '../../ui/Dropdown';
import { PickerVariant } from '../../ui/pickerVariant';
import styles from './WeekPicker.module.css';

interface Props {
  readonly weeks: readonly number[];
  readonly week: number;
  readonly lastRegularWeek: number;
  readonly onChange: (week: number) => void;
}

export function WeekPicker({ weeks, week, lastRegularWeek, onChange }: Props) {
  const weekOptions = weeks.map((w) => ({
    value: w,
    label: w > lastRegularWeek ? `Playoffs · Week ${w}` : `Week ${w}`,
  }));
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
      <Dropdown
        label="Week"
        variant={PickerVariant.Bare}
        value={week}
        options={weekOptions}
        onChange={onChange}
      />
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
