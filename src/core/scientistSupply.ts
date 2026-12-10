import { withTalentProvenance } from './aging.js'
import { cohortEntrantAge, contractEndRefusal } from './careerLifecycle.js'
import { RESEARCH_SCIENTISTS_PER_STUDIO } from './employment.js'
import { rivalEmployment, uniqueIdentity } from './hollywood.js'
import { isOperatingStudio } from './operatingState.js'
import type { GameState, Talent } from './types.js'
import { generateScientist } from './worldgen.js'

export const RESEARCH_HIRING_TERM = 208
const originalSlot = /^t-sci-0([0-7])$/
const successorSlot = /^intake-\d+-scientist-([0-7])(?:-\d+)?$/

export function isResearchRecruit(id: string): boolean {
  return originalSlot.test(id) || successorSlot.test(id)
}

type PoolState = Pick<GameState, 'seed' | 'talent'>

// Intake people are appended in order. A retired member remains in the archive
// while their position points to the most recent entrant.
function recordedSlots(state: PoolState): (Talent | undefined)[] {
  const slots = Array<Talent | undefined>(RESEARCH_SCIENTISTS_PER_STUDIO).fill(undefined)
  for (const person of state.talent) {
    const match = originalSlot.exec(person.id) ?? successorSlot.exec(person.id)
    if (match) slots[Number(match[1])] = person
  }
  return slots
}

function originalCandidate(seed: string, slot: number): Talent {
  return generateScientist(seed, 't-sci-' + String(slot).padStart(2, '0'))
}

/** The eight programme positions in their established order; an old unopened
 * market derives its original people without inventing a dated career. */
export function researchCandidates(state: PoolState): Talent[] {
  return recordedSlots(state).map((person, slot) => person ?? originalCandidate(state.seed, slot))
    .filter(person => person.role === 'scientist')
}

/** A former applicant can still inspect their retirement refusal. Independent
 * scientists can apply to a lab on the same employment terms as a free agent. */
export function laboratoryCandidates(state: GameState): Talent[] {
  // Default recruitment preserves the historical order of the remaining original applicants.
  const candidates = researchCandidates(state).sort((a, b) => Number(originalSlot.test(b.id)) - Number(originalSlot.test(a.id)))
  const ids = new Set(candidates.map(person => person.id))
  return [...candidates, ...state.talent.filter(person => person.role === 'scientist' && !ids.has(person.id))]
}

/** Record first observation at an operating lab. Old saves keep their already
 * observed people and their dates. No operating laboratory means no intake. */
export function openScientistSuccession(state: GameState): GameState {
  if (!state.hollywood || !isOperatingStudio(state, state.hollywood.playerStudioId) ||
      !state.operations.facilities.some(facility => facility.capability === 'laboratory')) return state
  const week = state.market.tick
  let next = state
  for (const [slot, incumbent] of recordedSlots(state).entries()) {
    if (incumbent?.role === 'scientist' && !rivalEmployment(state, incumbent.id, week) &&
        !contractEndRefusal(state, incumbent.id, week + RESEARCH_HIRING_TERM)) continue
    let person: Talent
    if (incumbent) {
      const id = uniqueIdentity(`intake-${week}-scientist-${slot}`, new Set(next.talent.map(p => p.id)))
      person = generateScientist(state.seed, id, undefined, cohortEntrantAge(state.seed, id))
    } else {
      person = originalCandidate(state.seed, slot)
    }
    next = withTalentProvenance({
      ...next, talent: [...next.talent, { ...person, age: Math.floor(person.age) }], freeAgents: [...next.freeAgents, person.id],
    }, person)
  }
  return next
}
