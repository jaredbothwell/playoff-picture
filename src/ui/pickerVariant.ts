export const PickerVariant = {
  Plain: 'plain',
  Field: 'field',
  Bare: 'bare',
  Switcher: 'switcher',
  Action: 'action',
} as const;
export type PickerVariant = (typeof PickerVariant)[keyof typeof PickerVariant];
