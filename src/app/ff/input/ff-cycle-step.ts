// Wraps at both ends; an unknown current starts from the first item.
export function ffCycleStep<T>(items: T[], current: T, direction: 1 | -1): T {
  const index = items.indexOf(current);
  if (index === -1) return items[0];
  return items[(index + direction + items.length) % items.length];
}
