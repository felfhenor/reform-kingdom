export type ContentType =
  | 'achievement'
  | 'affix'
  | 'astralprojector'
  | 'caravan'
  | 'caravantrader'
  | 'collectible'
  | 'collectiblegate'
  | 'commissionoffer'
  | 'edict'
  | 'encounter'
  | 'encounterrandom'
  | 'equipment'
  | 'exchangenode'
  | 'gathering'
  | 'globaleffect'
  | 'happening'
  | 'item'
  | 'job'
  | 'jobability'
  | 'monster'
  | 'nodeoverride'
  | 'npcportrait'
  | 'outpost'
  | 'recipe'
  | 'region'
  | 'rumor'
  | 'seatboon'
  | 'shrine'
  | 'skill'
  | 'skilltreenode'
  | 'statuseffect'
  | 'task'
  | 'town'
  | 'tradeskill'
  | 'tradeskilllevelrequirement'
  | 'trainer'
  | 'trainerteaching'
  | 'worker';

export type Identifiable = {
  id: string;
  name: string;
};

export type IsContentItem = Identifiable & {
  __type: ContentType;
};

declare const __brand: unique symbol;

export type Branded<T, K> = T & {
  readonly [__brand]: K;
};
