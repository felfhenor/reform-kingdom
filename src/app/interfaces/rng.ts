// Each system rolls on its own stream, so one system's roll count never shifts another's results.
export type RngStream =
  | 'combat'
  | 'loot'
  | 'gathering'
  | 'crafting'
  | 'commission'
  | 'encounter'
  | 'happening'
  | 'happeningChoice'
  | 'caravan'
  | 'town'
  | 'raid'
  | 'worker'
  | 'rumor'
  | 'edict';
