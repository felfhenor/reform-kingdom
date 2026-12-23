import { miscellaneousMessageLog } from '@helpers/combat/combat-log';
import { getEntry } from '@helpers/content/content';
import { timerTicksElapsed } from '@helpers/engine/timer';
import {
  applyGlobalEffectAdd,
  applyGlobalEffectRemove,
} from '@helpers/hero/global-effect-state';
import { t } from '@helpers/i18n/i18n';
import { contentName } from '@helpers/i18n/i18n-content';
import {
  applyMaterialDelta,
  getMaterialQuantity,
  isMaterialDiscovered,
} from '@helpers/item/materials';
import {
  activeAstralProjectorSpells,
  astralProjectorDuration,
  astralProjectorEntries,
  astralProjectorRequiredMaterials,
  astralProjectorSpellToBeOverwritten,
  astralProjectorStrength,
  isAstralProjectorCastable,
  isAstralProjectorCollectiblesMet,
} from '@helpers/kingdom/astral-projector';
import { updateGamestate } from '@helpers/state-game';
import { taskRecordAstralCast } from '@helpers/task/task-progress';
import type {
  AstralProjectorContent,
  AstralProjectorId,
  AstralProjectorMaterialEntry,
  ItemContent,
} from '@interfaces';

export function unlockedAstralProjectorEntries(): AstralProjectorContent[] {
  return astralProjectorEntries().filter(isAstralProjectorCollectiblesMet);
}

export function astralProjectorTicksRemaining(
  id: AstralProjectorId,
): number | undefined {
  const spell = activeAstralProjectorSpells().find(
    (active) => active.astralProjectorId === id,
  );
  return spell ? spell.expiresAtTick - timerTicksElapsed() : undefined;
}

export function astralProjectorMaterialEntries(
  content: AstralProjectorContent,
): AstralProjectorMaterialEntry[] {
  return astralProjectorRequiredMaterials(content).map((requirement) => ({
    content: getEntry<ItemContent>(requirement.itemId),
    quantity: requirement.quantity,
    owned: getMaterialQuantity(requirement.itemId),
    discovered: isMaterialDiscovered(requirement.itemId),
  }));
}

// The effect is unconditionally removed then re-added so a same-spell recast doesn't duplicate it.
export function astralProjectorCast(id: AstralProjectorId): void {
  const content = getEntry<AstralProjectorContent>(id);
  if (!content || !isAstralProjectorCastable(content)) return;

  const evicted = astralProjectorSpellToBeOverwritten(id);
  const currentTick = timerTicksElapsed();
  // One value for both the effect and the spell's expiry, so their bookkeeping can't drift.
  const duration = astralProjectorDuration(content);

  updateGamestate((state) => {
    astralProjectorRequiredMaterials(content).forEach((requirement) => {
      applyMaterialDelta(state, requirement.itemId, -requirement.quantity);
    });

    if (evicted) {
      applyGlobalEffectRemove(state, evicted.globalEffectId);
      state.activeAstralProjectorSpells =
        state.activeAstralProjectorSpells.filter(
          (spell) => spell.astralProjectorId !== evicted.id,
        );
    }

    applyGlobalEffectRemove(state, content.globalEffectId);
    applyGlobalEffectAdd(
      state,
      content.globalEffectId,
      duration,
      currentTick,
      false,
      astralProjectorStrength(),
    );

    const isActive = state.activeAstralProjectorSpells.some(
      (spell) => spell.astralProjectorId === id,
    );
    const expiresAtTick = currentTick + duration;

    state.activeAstralProjectorSpells = isActive
      ? state.activeAstralProjectorSpells.map((spell) =>
          spell.astralProjectorId === id ? { ...spell, expiresAtTick } : spell,
        )
      : [
          ...state.activeAstralProjectorSpells,
          { astralProjectorId: id, startedAtTick: currentTick, expiresAtTick },
        ];

    return state;
  });

  if (evicted) {
    miscellaneousMessageLog(
      t('astralProjector.hasFadedOverwrittenBy', {
        name: contentName(evicted),
        name2: contentName(content),
      }),
    );
  }

  miscellaneousMessageLog(
    t('astralProjector.hasBeenCast', { name: contentName(content) }),
  );
  void taskRecordAstralCast(id);
}
