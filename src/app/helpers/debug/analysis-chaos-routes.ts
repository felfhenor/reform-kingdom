import { chaosWorldGraph } from '@helpers/chaos/chaos-graph';
import {
  findInMapPath,
  findTeleportArrivalByTag,
  teleportNodeProperty,
} from '@helpers/pathfinding/pathfinding';
import { worldNodeByName } from '@helpers/world-node/world-nodes';
import type { AnalysisCheck } from '@interfaces';

// The real router must agree with a link the solver walks, or the solver could count a softlock as finishable.
function isLinkRoutable(fromName: string, toName: string): boolean {
  const from = worldNodeByName(fromName);
  const to = worldNodeByName(toName);
  if (!from || !to) return false;
  if (
    from.mapName === to.mapName &&
    findInMapPath(from.mapName, from, to, 'Avoid')
  ) {
    return true;
  }
  const toTag = teleportNodeProperty(from, 'toTag');
  return !!toTag && findTeleportArrivalByTag(toTag, true)?.nodeName === toName;
}

export function chaosRouteChecks(): AnalysisCheck[] {
  return Object.entries(chaosWorldGraph()).flatMap(([fromName, links]) =>
    links
      .filter((toName) => !isLinkRoutable(fromName, toName))
      .map((toName) => ({
        id: `route:${fromName}:${toName}`,
        label: `${fromName} to ${toName}`,
        status: 'fail' as const,
        message: `The key solver links "${fromName}" to "${toName}", but the travel code has no route between them.`,
      })),
  );
}
