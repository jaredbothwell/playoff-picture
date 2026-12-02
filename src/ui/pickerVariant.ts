export const PickerVariant = { Plain: 'plain', Field: 'field', Bare: 'bare' } as const;
export type PickerVariant = (typeof PickerVariant)[keyof typeof PickerVariant];
