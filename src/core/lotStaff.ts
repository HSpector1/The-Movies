import { isBuilderWorking } from './constructionBuilders.js'
import { withTalentProvenance } from './aging.js'
import { retirementRecordFor } from './careerLifecycle.js'
import { productionBoundToSet } from './sets.js'
import { supportJob } from './staffJobs.js'
import { TUNING } from './tuning.js'
import { tvSeasonHoldingSet } from './tvReaders.js'
import type { GameState, StudioSet } from './types.js'
import { generateIndustryTalent, salaryCurve } from './worldgen.js'

/** Founding (or the first advance of a previously founded save) opens the same named labor pool. */
export function openLotStaffPool(state: GameState): GameState {
  if (!state.hollywood || state.founding !== null || !state.economyEngagedEver) return state
  let next = state
  const taken = new Set(state.talent.map(person => person.id))
  for (const job of ['Cleaner', 'Builder'] as const) {
    const active = state.talent.filter(person => {
      if (supportJob(person) !== job) return false
      const retirement = retirementRecordFor(state, person.id, person.role)
      return !retirement || retirement.status === 'announced'
    }).length
    let ordinal = 1
    for (let count = active; count < 2; count++) {
      let id: string
      do { id = `lot-${job.toLowerCase()}-${String(ordinal++).padStart(2, '0')}` } while (taken.has(id))
      taken.add(id)
      const drawn = generateIndustryTalent(state.seed, id, 'craft')
      const person = { ...drawn, age: Math.floor(drawn.age), fame: 0 }
      person.salary = salaryCurve(person)
      next = withTalentProvenance({ ...next, talent: [...next.talent, person] }, drawn)
    }
  }
  return next
}

/** Each paid tradesperson maintains one idle standing set per week. Builders address damage
 * below shooting condition and cleaners maintain shootable sets. Worst condition gets priority. */
export function maintainStudioSets(state: GameState): readonly StudioSet[] {
  let sets: readonly StudioSet[] = state.sets
  for (const contract of state.contracts) {
    if (contract.startWeek > state.market.tick || contract.endWeekExclusive <= state.market.tick) continue
    const person = state.talent.find(candidate => candidate.id === contract.talentId)
    const job = person && supportJob(person)
    if (!person || !job) continue
    if (job === 'Builder' && state.placement.builderBookings?.some(b =>
      b.talentId === person.id && isBuilderWorking(b, state.market.tick))) continue
    let target: StudioSet | undefined
    for (const set of sets) {
      const needsBuilder = set.condition < TUNING.SET_CONDITION_UNUSABLE_THRESHOLD
      if (set.status !== 'standing' || set.condition >= TUNING.SET_CONDITION_INITIAL ||
          (job === 'Builder') !== needsBuilder || productionBoundToSet(state, set.id) ||
          tvSeasonHoldingSet(state.television, set.id)) continue
      if (target === undefined || set.condition < target.condition) target = set
    }
    if (!target) continue
    const points = 1 + Math.floor(person.skill / 25)
    sets = sets.map(set => set === target
      ? { ...set, condition: Math.min(TUNING.SET_CONDITION_INITIAL, set.condition + points) }
      : set)
  }
  return sets
}
