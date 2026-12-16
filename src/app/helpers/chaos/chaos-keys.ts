import { chaosReachableNodes } from '@helpers/chaos/chaos-reach';
import {
  chaosCollectibleSlots,
  chaosNodeLevel,
} from '@helpers/chaos/chaos-slots';
import { CHAOS_KEY_ATTEMPTS } from '@helpers/config';
import { getEntriesByType } from '@helpers/content/content';
import { rngChoice, rngShuffle } from '@helpers/rng';
import { worldNodeByName } from '@helpers/world-node/world-nodes';
import type {
  ChaosKeyContext,
  ChaosSlot,
  ChaosSlots,
  ChaosTable,
  CollectibleContent,
  CollectibleId,
} from '@interfaces';
import { min, sortBy } from 'es-toolkit/compat';
import type { PRNG } from 'seedrandom';

function slotReached(slot: ChaosSlot | undefined, nodes: Set<string>): boolean {
  return !!slot && slot.nodeNames.some((nodeName) => nodes.has(nodeName));
}

// Collectibles nothing shuffles keep their own sources, so the solver counts them as held.
function chaosKeyContext(postFel: boolean): ChaosKeyContext {
  const slots = chaosCollectibleSlots(postFel);
  const ids = sortBy(Object.keys(slots)) as CollectibleId[];
  const unshuffled = getEntriesByType<CollectibleContent>('collectible')
    .map(({ id }) => id)
    .filter((id) => !slots[id]);
  return { slots, ids, unshuffled };
}

// Where the party can get holding `owned`, picking up whatever each slot it reaches gives this run.
function reachWithPickups(
  owned: CollectibleId[],
  placed: Map<CollectibleId, CollectibleId>,
  slots: ChaosSlots,
): Set<string> {
  const held = new Set(owned);
  let nodes: Set<string>;
  let before: number;
  do {
    before = held.size;
    nodes = chaosReachableNodes(held);
    placed.forEach((given, slotId) => {
      if (slotReached(slots[slotId], nodes)) held.add(given);
    });
  } while (held.size > before);
  return nodes;
}

function lowestNodeLevel(nodeNames: string[]): number {
  const levels = nodeNames.flatMap((nodeName) => {
    const entry = worldNodeByName(nodeName);
    const level = entry ? chaosNodeLevel(entry) : undefined;
    return level === undefined ? [] : [level];
  });
  return min(levels) ?? Number.POSITIVE_INFINITY;
}

// A key is any collectible something waits behind; it opens at the lowest level of what only it lets the party reach.
function keyOpenLevels(
  context: ChaosKeyContext,
): Partial<Record<CollectibleId, number>> {
  const all = [...context.unshuffled, ...context.ids];
  const everything = chaosReachableNodes(new Set(all));
  return Object.fromEntries(
    context.ids.flatMap((id) => {
      const without = chaosReachableNodes(
        new Set(all.filter((other) => other !== id)),
      );
      const opened = [...everything].filter((name) => !without.has(name));
      return opened.length > 0 ? [[id, lowestNodeLevel(opened)]] : [];
    }),
  );
}

// Assumed fill: a key only goes where the party could already reach holding every key still unplaced.
function placeKeys(
  context: ChaosKeyContext,
  openLevels: Partial<Record<CollectibleId, number>>,
  rng: PRNG,
  strict: boolean,
): Map<CollectibleId, CollectibleId> | undefined {
  const placed = new Map<CollectibleId, CollectibleId>();
  const pending = rngShuffle(sortBy(Object.keys(openLevels)), rng);

  while (pending.length > 0) {
    const key = pending.pop() as CollectibleId;
    const nodes = reachWithPickups(
      [...context.unshuffled, ...(pending as CollectibleId[])],
      placed,
      context.slots,
    );
    const open = context.ids.filter(
      (id) => !placed.has(id) && slotReached(context.slots[id], nodes),
    );
    const fitting = open.filter(
      (id) => (context.slots[id]?.level ?? 0) <= (openLevels[key] ?? 0),
    );
    const choices = strict || fitting.length > 0 ? fitting : open;
    if (choices.length === 0) return undefined;
    placed.set(rngChoice(choices, rng), key);
  }

  return placed;
}

function placeRest(
  context: ChaosKeyContext,
  keys: Map<CollectibleId, CollectibleId>,
  rng: PRNG,
): Map<CollectibleId, CollectibleId> {
  const given = new Set(keys.values());
  const rest = rngShuffle(
    context.ids.filter((id) => !given.has(id)),
    rng,
  );
  const placed = new Map(keys);
  context.ids
    .filter((id) => !keys.has(id))
    .forEach((slotId, index) => placed.set(slotId, rest[index]));
  return placed;
}

// Everywhere the party could go holding every collectible, it can still get to starting with none.
function isCompletable(
  context: ChaosKeyContext,
  placed: Map<CollectibleId, CollectibleId>,
): boolean {
  const goal = chaosReachableNodes(
    new Set([...context.unshuffled, ...context.ids]),
  );
  const nodes = reachWithPickups(context.unshuffled, placed, context.slots);
  return [...goal].every((nodeName) => nodes.has(nodeName));
}

export function chaosCollectiblesCompletable(
  table: ChaosTable<CollectibleId>,
): boolean {
  return [false, true].every((postFel) => {
    const context = chaosKeyContext(postFel);
    return isCompletable(
      context,
      new Map(context.ids.map((id) => [id, table[id] ?? id])),
    );
  });
}

function tableFrom(
  placed: Map<CollectibleId, CollectibleId>,
): ChaosTable<CollectibleId> {
  return Object.fromEntries(
    [...placed].filter(([slotId, given]) => slotId !== given),
  );
}

// Pre-Fel and post-Fel collectibles shuffle apart, so no pre-Fel key ever waits behind Fel.
export function chaosCollectibleTable(rng: PRNG): ChaosTable<CollectibleId> {
  return {
    ...chaosCollectibleSideTable(chaosKeyContext(false), rng),
    ...chaosCollectibleSideTable(chaosKeyContext(true), rng),
  };
}

// Strict passes keep every key at or below what it opens; if none succeed, keys go anywhere reachable, and failing that nothing moves.
function chaosCollectibleSideTable(
  context: ChaosKeyContext,
  rng: PRNG,
): ChaosTable<CollectibleId> {
  const openLevels = keyOpenLevels(context);
  const passes = Array.from(
    { length: CHAOS_KEY_ATTEMPTS * 2 },
    (_, index) => index < CHAOS_KEY_ATTEMPTS,
  );

  for (const strict of passes) {
    const keys = placeKeys(context, openLevels, rng, strict);
    const placed = keys ? placeRest(context, keys, rng) : undefined;
    if (placed && isCompletable(context, placed)) return tableFrom(placed);
  }

  return {};
}
