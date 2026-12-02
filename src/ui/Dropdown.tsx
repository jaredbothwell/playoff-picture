import { Picker } from './Picker';
import { PickerVariant } from './pickerVariant';

export interface DropdownOption<T> {
  readonly value: T;
  readonly label: string;
}

interface Props<T extends string | number> {
  readonly label: string;
  readonly value: T;
  readonly options: readonly DropdownOption<T>[];
  readonly onChange: (value: T) => void;
  readonly variant?: PickerVariant;
}

export function Dropdown<T extends string | number>({
  label,
  value,
  options,
  onChange,
  variant = PickerVariant.Field,
}: Props<T>) {
  const current = options.find((o) => o.value === value);
  return (
    <Picker
      label={label}
      variant={variant}
      trigger={current?.label ?? ''}
      sections={[
        {
          key: 'options',
          items: options.map((o) => ({
            key: String(o.value),
            label: o.label,
            selected: o.value === value,
            onSelect: () => onChange(o.value),
          })),
        },
      ]}
    />
  );
}
