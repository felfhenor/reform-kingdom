import { clamp } from 'es-toolkit/compat';

// Browsers don't enforce min/max on typed values. Shows the kept value, since a bound [value] won't refresh when it hasn't changed.
export function numberInputCommit(event: Event): number {
  const input = event.target as HTMLInputElement;
  const min = Number(input.min);
  const max = input.max === '' ? Infinity : Number(input.max);
  const value = Math.floor(input.valueAsNumber);
  const committed = Number.isFinite(value) ? clamp(value, min, max) : min;

  input.value = committed.toString();
  return committed;
}
