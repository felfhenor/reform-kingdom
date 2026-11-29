import type { GamePlayView } from '@interfaces';

const GAMEPLAY_VIEW_ORDER: GamePlayView[] = [
  'world',
  'kingdom',
  'heroes',
  'adventurelog',
  'decree',
  'town',
];

export function gamePlayViewsCyclable(
  hasTown: boolean,
  decreeRevealed: boolean,
): GamePlayView[] {
  return GAMEPLAY_VIEW_ORDER.filter(
    (view) =>
      (view !== 'town' || hasTown) && (view !== 'decree' || decreeRevealed),
  );
}
