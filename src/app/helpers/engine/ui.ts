import { computed, signal } from '@angular/core';
import {
  ffModalClose,
  ffModalCloseAll,
  ffModalHasAnyOpen,
  ffModalOpen,
} from '@felfhenor/ui/core';
import { caravanMarkVisited } from '@helpers/caravan/caravan';
import { localStorageSignal } from '@helpers/engine/signal';
import {
  happeningAtSlot,
  happeningForcedAtSlot,
} from '@helpers/happening/happening-slot';
import {
  worldCurrentLocationState,
  worldPartyState,
} from '@helpers/state-game';
import { townMarkVisited } from '@helpers/town/town-visit';
import { trainerMarkDiscovered } from '@helpers/trainer/trainer';
import { worldNodeAtCurrentLocation } from '@helpers/world';
import { isWorldMapVisited } from '@helpers/world-node/world-map-discovery';
import {
  worldNodeCaravan,
  worldNodeExchange,
  worldNodeTown,
  worldNodeTrainer,
} from '@helpers/world-node/world-nodes';
import type {
  CameraPosition,
  Character,
  CharacterId,
  GamePlayView,
  HappeningContent,
  HeroesSubview,
  KingdomSubview,
  Tradeskill,
  WorkerId,
  WorldCameraRequest,
  WorldNodeEntry,
  WorldNodePulseRequest,
} from '@interfaces';

// Change-detection nudge ticking once a second independent of the gameloop, so live countdowns re-render even without a gameloop tick.
export const uiClockTick = signal<number>(0);
setInterval(() => uiClockTick.update((tick) => tick + 1), 1000);

export const windowHeight = signal<number>(window.innerHeight);
export const windowWidth = signal<number>(window.innerWidth);
export const windowFocused = signal<boolean>(document.hasFocus());

export const showAnySubmenu = signal<boolean>(false);

export const gamePlayView = localStorageSignal<GamePlayView>(
  'gamePlayView',
  'world',
);

export function setGamePlayView(view: GamePlayView): void {
  gamePlayView.set(view);
}

export const kingdomSubview = localStorageSignal<KingdomSubview | string>(
  'kingdomSubview',
  '',
);

export function kingdomSubviewShow(subview: KingdomSubview): void {
  kingdomSubview.set(subview);
}

export function kingdomSubviewClear(): void {
  kingdomSubview.set('');
}

const TRADESKILL_SUBVIEWS: Record<Tradeskill, KingdomSubview> = {
  Artificing: 'tradeskill-artificing',
  Blacksmithing: 'tradeskill-blacksmithing',
  Jewelcrafting: 'tradeskill-jewelcrafting',
  Tailoring: 'tradeskill-tailoring',
  Woodworking: 'tradeskill-woodworking',
};

export function kingdomSubviewForTradeskill(
  tradeskill: Tradeskill,
): KingdomSubview {
  return TRADESKILL_SUBVIEWS[tradeskill];
}

export const workersSelectedWorkerId = signal<WorkerId | undefined>(undefined);

export function workerPageOpen(workerId: WorkerId): void {
  workersSelectedWorkerId.set(workerId);
  setGamePlayView('kingdom');
  kingdomSubviewShow('workers');
}

// Not cleared on close - clearing it would collapse the modal's DOM mid-transition.
export const heroTeachingsModalCharacterId = signal<CharacterId | undefined>(
  undefined,
);

export function heroTeachingsModalOpen(characterId: CharacterId): void {
  heroTeachingsModalCharacterId.set(characterId);
  ffModalOpen('hero-teachings');
}

export const heroesSelectedCharacterId = signal<CharacterId | undefined>(
  undefined,
);

export function heroesSelectCharacter(characterId: CharacterId): void {
  heroesSelectedCharacterId.set(characterId);
}

// Falls back to the party leader when nothing (or a departed hero) is selected.
export function heroesSelectedCharacter(): Character | undefined {
  const party = worldPartyState();
  return (
    party.find((character) => character.id === heroesSelectedCharacterId()) ??
    party[0]
  );
}

export const heroesSubview = signal<HeroesSubview>('');

export function heroesSubviewClear(): void {
  heroesSubview.set('');
}

export function regaliaPageOpen(characterId: CharacterId): void {
  heroesSelectCharacter(characterId);
  heroesSubview.set('regalia');
}

export function skillTreePageOpen(characterId: CharacterId): void {
  heroesSelectCharacter(characterId);
  heroesSubview.set('skilltree');
}

export function combatOrdersPageOpen(characterId: CharacterId): void {
  heroesSelectCharacter(characterId);
  heroesSubview.set('combatorders');
}

// Set by a page holding unconfirmed work; navigating away asks it first, and it calls `proceed` if the player agrees.
export const navigationLeaveGuard = signal<
  ((proceed: () => void) => void) | undefined
>(undefined);

export function navigationGuarded(proceed: () => void): void {
  const guard = navigationLeaveGuard();
  if (guard) {
    guard(proceed);
    return;
  }

  proceed();
}

// Not cleared on close - clearing it would collapse the modal's DOM mid-transition.
export const heroBurstSkillsModalCharacterId = signal<CharacterId | undefined>(
  undefined,
);

export function heroBurstSkillsModalOpen(characterId: CharacterId): void {
  heroBurstSkillsModalCharacterId.set(characterId);
  ffModalOpen('hero-burst-skills');
}

export const isWorldCameraPanned = signal<boolean>(false);

// False while the world view is loading or switching maps.
export const worldMapReady = signal<boolean>(false);

// Bridges callers with no reference to the map component; a fresh object per request so repeats still fire.
export const worldCameraRequest = signal<WorldCameraRequest | undefined>(
  undefined,
);

export function worldCameraRecenter(): void {
  worldCameraRequest.set({});
}

export function worldCameraFocus(target: CameraPosition): void {
  worldCameraRequest.set({ target });
}

// A fresh object per request, like the camera, so pulsing the same node again still fires.
export const worldNodeBlockedPulseRequest = signal<
  WorldNodePulseRequest | undefined
>(undefined);

export function worldNodeBlockedPulse(nodeName: string): void {
  worldNodeBlockedPulseRequest.set({ nodeName });
}

// Anchors the world camera on a node, loading its map when that isn't the party's map.
export const worldViewedNode = signal<WorldNodeEntry | undefined>(undefined);

export const worldDisplayedMapName = computed(
  () => worldViewedNode()?.mapName ?? worldCurrentLocationState().mapName,
);

export function worldMapView(entry: WorldNodeEntry): void {
  worldViewedNode.set(entry);
}

export function worldMapViewClear(): void {
  worldViewedNode.set(undefined);
}

// Camera targets are tiles on the displayed map, so a node on another map views that map instead.
export function worldNodeLocate(entry: WorldNodeEntry): void {
  if (!isWorldMapVisited(entry.mapName)) return;

  setGamePlayView('world');
  if (entry.mapName === worldDisplayedMapName()) worldCameraFocus(entry);
  else worldMapView(entry);
}

export const selectedMapNode = signal<WorldNodeEntry | undefined>(undefined);

export function mapNodeSelect(entry: WorldNodeEntry): void {
  selectedMapNode.set(entry);
}

export function mapNodeDeselect(): void {
  selectedMapNode.set(undefined);
}

// Surfaces whatever the party walked into on arrival, but only if nothing else already occupies the screen.
export function mapNodeAutoShowOnArrival(entry: WorldNodeEntry): void {
  if (selectedMapNode() || ffModalHasAnyOpen()) return;
  selectedMapNode.set(entry);
}

// Set from either trade-opening button so the modal (mounted once in the navbar) needs no direct reference to the caller.
// Not cleared on close - would collapse the modal's DOM mid-transition; overwritten next open instead.
export const activeCaravanNode = signal<WorldNodeEntry | undefined>(undefined);

export function caravanTradeOpen(entry: WorldNodeEntry): void {
  const caravan = worldNodeCaravan(entry);
  if (caravan) caravanMarkVisited(caravan.id);

  activeCaravanNode.set(entry);
  ffModalOpen('caravan-trade');
}

// Not cleared on close - would collapse the modal's DOM mid-transition; overwritten next open instead.
export const activeTrainerNode = signal<WorldNodeEntry | undefined>(undefined);

export function trainerVisitOpen(entry: WorldNodeEntry): void {
  const trainer = worldNodeTrainer(entry);
  if (trainer) trainerMarkDiscovered(trainer.id);

  activeTrainerNode.set(entry);
  ffModalOpen('trainer-visit');
}

// Not cleared on close - would collapse the modal's DOM mid-transition; overwritten next open instead.
export const activeExchangeNode = signal<WorldNodeEntry | undefined>(undefined);

export function exchangeNodeOpen(entry: WorldNodeEntry): void {
  activeExchangeNode.set(entry);
  ffModalOpen('exchange-node');
}

// A merchant happening leaves after its trade, taking the modal's content with it.
export function exchangeNodeCloseIfGone(entry: WorldNodeEntry): void {
  if (!worldNodeExchange(entry)) ffModalClose('exchange-node');
}

// Not cleared on close - would collapse the modal's DOM mid-transition; overwritten next open instead.
export const activeHappeningChoice = signal<
  { entry: WorldNodeEntry; happening: HappeningContent } | undefined
>(undefined);

export function happeningChoiceOpen(entry: WorldNodeEntry): void {
  const happening = happeningAtSlot(entry.nodeName);
  if (happening?.kind !== 'Choice') return;

  activeHappeningChoice.set({ entry, happening });
  ffModalOpen('happening-choice');
}

// Opens over the node panel, but never over another modal.
export function happeningChoiceOpenOnArrival(entry: WorldNodeEntry): void {
  if (ffModalHasAnyOpen()) return;
  happeningChoiceOpen(entry);
}

// A choice under the party reopens instead of letting it leave.
export function happeningForcedChoiceBlocksTravel(): boolean {
  const entry = worldNodeAtCurrentLocation();
  if (!entry || happeningForcedAtSlot(entry.nodeName)?.kind !== 'Choice') {
    return false;
  }
  happeningChoiceOpenOnArrival(entry);
  return true;
}

// Not cleared on close - would collapse the modal's DOM mid-transition; overwritten next open instead.
export const activeOutpostTeleportNode = signal<WorldNodeEntry | undefined>(
  undefined,
);

export function outpostTeleportOpen(entry: WorldNodeEntry): void {
  activeOutpostTeleportNode.set(entry);
  ffModalOpen('outpost-teleport');
}

// Persisted (not just in-memory) so a page reload while on the Town view can restore it.
export const activeTownNode = localStorageSignal<WorldNodeEntry | undefined>(
  'activeTownNode',
  undefined,
);

export function townOpen(entry: WorldNodeEntry): void {
  const town = worldNodeTown(entry);
  if (town) townMarkVisited(town.id);

  activeTownNode.set(entry);
  setGamePlayView('town');
}

// Global across all tradeskills, not per-tradeskill - it's a UI display preference, not a per-building setting.
export const craftingHideUncraftable = localStorageSignal<boolean>(
  'craftingHideUncraftable',
  false,
);

export function craftingHideUncraftableToggle(): void {
  craftingHideUncraftable.update((hide) => !hide);
}

export function closeAllMenus(smart = false) {
  if (smart && showAnySubmenu()) {
    showAnySubmenu.set(false);
    return;
  }

  showAnySubmenu.set(false);
  ffModalCloseAll();
}
