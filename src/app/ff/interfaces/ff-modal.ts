// Hosts augment this with their modal ids so ids stay type-checked.
export interface FFModalRegistry {}

export type FFModalId = keyof FFModalRegistry & string;
