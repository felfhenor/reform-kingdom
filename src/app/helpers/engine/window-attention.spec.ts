import { ensureTradeskill } from '@helpers/content/ensure-tradeskill';
import { ensureWorker } from '@helpers/content/ensure-worker';
import { defaultTradeskillBuilding } from '@helpers/defaults';
import {
  windowAttentionAlerts,
  windowAttentionRaised,
} from '@helpers/engine/window-attention';
import { defaultWorkerState } from '@helpers/worker/worker-progression';
import type {
  GameState,
  RecipeId,
  TradeskillId,
  WindowAttentionAlert,
  WorkerId,
} from '@interfaces';
import { beforeEach, describe, expect, it } from 'vitest';

import { buildCraftQueueEntry } from '@/testing/builders';
import { seedContent } from '@/testing/content';
import { seedGamestate } from '@/testing/gamestate';

function alert(id: string): WindowAttentionAlert {
  return { id, flash: false, category: 'Alerts', title: id, body: id };
}

describe('windowAttentionRaised', () => {
  it('raises an alert that just turned on', () => {
    expect(
      windowAttentionRaised(new Set(['a']), [alert('a'), alert('b')]),
    ).toEqual([alert('b')]);
  });
});

const BLACKSMITHING_ID = 'blacksmithing' as TradeskillId;
const NELL_ID = 'nell' as WorkerId;

function alertIds(): string[] {
  return windowAttentionAlerts().map((alert) => alert.id);
}

function seedNellWithFullXp(): void {
  seedGamestate((state: GameState) => {
    const worker = defaultWorkerState();
    worker.xp.current = worker.xp.maximum;
    state.workers[NELL_ID] = worker;
  });
}

describe('windowAttentionAlerts', () => {
  beforeEach(() => {
    seedContent([
      ensureTradeskill({ id: BLACKSMITHING_ID, name: 'Blacksmithing' }),
      ensureWorker({ id: NELL_ID, name: 'Nell' }),
    ]);
  });

  it('alerts for a tradeskill with an empty queue', () => {
    seedGamestate();
    expect(alertIds()).toContain('craft-idle:Blacksmithing');
  });

  it('stays quiet for a tradeskill that is still crafting', () => {
    seedGamestate((state) => {
      state.tradeskills[BLACKSMITHING_ID] = {
        ...defaultTradeskillBuilding(),
        queue: [buildCraftQueueEntry({ recipeId: 'r' as RecipeId })],
      };
    });
    expect(alertIds()).not.toContain('craft-idle:Blacksmithing');
  });

  it('alerts by name for a worker with full xp', () => {
    seedNellWithFullXp();
    const alert = windowAttentionAlerts().find(
      ({ id }) => id === `worker-xp-full:${NELL_ID}`,
    );
    expect(alert?.body).toContain('Nell');
  });

  it('alerts with a flash when the run is lost', () => {
    seedGamestate((state) => {
      state.meta.runLost = true;
    });
    expect(
      windowAttentionAlerts().find(({ id }) => id === 'run-lost')?.flash,
    ).toBe(true);
  });
});
