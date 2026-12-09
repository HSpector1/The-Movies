import type { GameState } from '../src/core/types.js'
import { lotFootpathRects, lotRoadworkQuote, lotWorksiteAccess } from '../src/core/lotRoadwork.js'
import type { BridgeLotRoadworkBoard, BridgeLotRoadworkDraft, BridgeLotRoadworkQuote } from './schema/bridge-schema.ts'

export function copyLotRoadworkDraft(draft: BridgeLotRoadworkDraft): BridgeLotRoadworkDraft {
  return { surface: draft.surface, from: { ...draft.from }, to: { ...draft.to } }
}

export function roadworkBoard(state: GameState): BridgeLotRoadworkBoard {
  return {
    footpaths: lotFootpathRects(state),
    worksites: lotWorksiteAccess(state).map(({ id, label, route }) => ({
      id, label, connected: route !== null, route: route ?? [],
    })),
  }
}

const commitLabels = { clear: 'Clear route', road: 'Build road', path: 'Lay footpath' }

export function roadworkQuoteSnapshot(
  state: GameState, draft: BridgeLotRoadworkDraft, intentId: string,
): BridgeLotRoadworkQuote {
  const { cells, changedCells, cost, cashAfter, accessChanges, refusal } = lotRoadworkQuote(state, draft)
  return {
    intentId,
    draft: copyLotRoadworkDraft(draft),
    kind: 'editLotRoute',
    commitLabel: commitLabels[draft.surface],
    startsNow: refusal === null,
    queues: false,
    queueNote: null,
    ok: refusal === null,
    refusalReason: refusal,
    cells, changedCells, cost, cashAfter, accessChanges,
  }
}
