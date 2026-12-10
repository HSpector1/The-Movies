import { expect } from 'vitest'
import type { GameState } from '../../src/core/types.js'

/** The P06 and P20 witness studios predate these features. Neither has a recorded title or first take. */
export function assertEmptyLaterCheckpointRoots(state: GameState) {
  const { campaignLegacy, corporateCondition, firstTakeSubjects, foundingFunding, p15Sequence, powerRanking,
    rights, sharedMarket, studioClosure, ...earlierState } = state
  const recordedFromWeek = state.market.tick
  expect({ campaignLegacy, corporateCondition, firstTakeSubjects, foundingFunding, p15Sequence, powerRanking,
    rights, sharedMarket, studioClosure }).toEqual({
    campaignLegacy: { version: 1, recordedFromWeek, official: null, endOfRun: null },
    corporateCondition: { version: 1, recordedFromWeek, studios: [], loans: [], events: [], nextLoan: 1, nextEvent: 1 },
    firstTakeSubjects: { version: 1, cutoverOrdinal: 0, facts: [] },
    foundingFunding: { version: 1, recordedFromWeek, fund: null },
    p15Sequence: { version: 1, next: 1 },
    powerRanking: { version: 1, recordedFromWeek, snapshots: [] },
    rights: { version: 2, recordedFromWeek, legacyBoundary: { propertyIds: [], filmIds: [], propertyAnchors: [] },
      properties: [], filmTitles: [], titleEvents: [], licences: [], offers: [], transactions: [], diligence: [],
      estates: [], absorptions: [], nextId: 1 },
    sharedMarket: { version: 1, recordedFromWeek, assessments: [] },
    studioClosure: { version: 1, recordedFromWeek, claims: [], closures: [], estateEvents: [],
      nextClaim: 1, nextClosure: 1, nextEstateEvent: 1 },
  })
  return earlierState
}
