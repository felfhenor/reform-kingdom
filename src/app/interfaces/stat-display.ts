import type { Icon } from '@interfaces/artable';

// Display order, friendly labels, icons, and which keys are percentages
// (vs a flat number like `agroValue`).
export type StatDisplayDimension<K extends string = string> = {
  order: K[];
  label: Record<K, string>;
  icon: Record<K, Icon>;
  // Tailwind text-color class per key; uncolored when omitted.
  color?: Record<K, string>;
  // Shown as a tooltip on the key's icon.
  info?: Record<K, string>;
  // Omitted (or a key missing from the map) defaults to percent - true for
  // every dimension shipped so far except `agroValue`.
  isPercent?: Record<K, boolean>;
  // Keys whose label reads opposite to the raw stat: shown negated and colored by sign.
  invert?: Partial<Record<K, boolean>>;
};
