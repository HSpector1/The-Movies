import { constructionDuty } from './constructionBuilders.js'
import { withTalentProvenance } from './aging.js'
import { hiringMarketIds } from './employment.js'
import { isOperatingStudio } from './operatingState.js'
import { retirementRecordFor } from './careerLifecycle.js'
import { productionBoundToSet } from './sets.js'
import { supportJob } from './staffJobs.js'
import { TUNING } from './tuning.js'
import { tvAssignmentLabel, tvSeasonEngaging, tvSeasonHoldingSet } from './tvReaders.js'
import type { GameState, StudioSet } from './types.js'
import { generateIndustryTalent, salaryCurve } from './worldgen.js'

/** Open both trades at founding. Each annual intake restores two signable choices per trade. */
export function openLotStaffPool(state: GameState, annualIntake = false): GameState {
  if (!state.hollywood || state.founding !== null || !state.economyEngagedEver) return state
  let next = state
  const taken = new Set(state.talent.map(person => person.id))
  const available = annualIntake && isOperatingStudio(state, state.hollywood.playerStudioId)
    ? new Set(hiringMarketIds(state)) : null
  for (const job of ['Cleaner', 'Builder'] as const) {
    const workers = state.talent.filter(person => supportJob(person) === job)
    const candidates = workers.filter(person => {
      if (available) return available.has(person.id)
      const retirement = retirementRecordFor(state, person.id, person.role)
      return !retirement || retirement.status === 'announced'
    }).length
    let ordinal = 1
    for (let count = candidates; count < 2; count++) {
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

type UpkeepForecast = {
  kind: 'upkeep' | 'standby' | 'engaged'
  setId: string | null
  before: number | null
  after: number | null
  label: string
}

function occupancy(state: GameState, setId: string): string | null {
  const productionId = productionBoundToSet(state, setId)
  if (productionId) {
    const film = state.studio.activeProductions.find(row => row.id === productionId)
    return state.concepts.find(row => row.id === film?.conceptId)?.title ?? 'a film production'
  }
  const seasonId = tvSeasonHoldingSet(state.television, setId)
  const season = seasonId && state.television?.seasons.find(row => row.seasonId === seasonId)
  return season && state.television ? tvAssignmentLabel(state.television, season) : null
}

/** Allocate in payroll order. Later workers see condition after earlier shifts, including a repair
 * that makes a set fit to clean. A set held at either end of the production step was used this week. */
function planUpkeep(state: GameState, start: GameState) {
  const shifts = new Map<string, UpkeepForecast>()
  let sets = state.sets
  for (const contract of state.contracts) {
    if (contract.startWeek > state.market.tick || contract.endWeekExclusive <= state.market.tick) continue
    const job = supportJob({ id: contract.talentId })
    if (!job) continue
    const person = state.talent.find(row => row.id === contract.talentId)
    if (!person || !supportJob(person)) continue
    const season = tvSeasonEngaging(start.television, person.id)
    const assignment = constructionDuty(state, person.id) ??
      (season && start.television ? tvAssignmentLabel(start.television, season) : null)
    if (assignment) {
      shifts.set(person.id, { kind: 'engaged', setId: null, before: null, after: null, label: assignment })
      continue
    }
    let target: StudioSet | undefined
    let held: string | null = null
    for (const set of sets) {
      if (set.status !== 'standing' || set.condition >= TUNING.SET_CONDITION_INITIAL ||
          (job === 'Builder') !== (set.condition < TUNING.SET_CONDITION_UNUSABLE_THRESHOLD)) continue
      const holder = occupancy(state, set.id) ?? (start === state ? null : occupancy(start, set.id))
      if (holder) held ??= set.name + ' is in use by ' + holder + '.'
      else if (!target || set.condition < target.condition) target = set
    }
    if (!target) {
      const threshold = TUNING.SET_CONDITION_UNUSABLE_THRESHOLD
      const reason = held ?? (job === 'Builder' ? 'No idle standing set is below ' + threshold + ' condition.'
        : 'No idle, shootable set needs cleaning.')
      shifts.set(person.id, { kind: 'standby', setId: null, before: null, after: null, label: 'On standby · ' + reason })
      continue
    }
    const after = Math.min(TUNING.SET_CONDITION_INITIAL, target.condition + 1 + Math.floor(person.skill / 25))
    const task = job === 'Builder' ? 'Repair ' : 'Clean '
    shifts.set(person.id, { kind: 'upkeep', setId: target.id, before: target.condition, after,
      label: 'Next shift · ' + task + target.name + ' · ' + target.condition + ' → ' + after + '/100' })
    sets = sets.map(set => set === target ? { ...set, condition: after } : set)
  }
  return { sets, shifts }
}

const forecastByState = new WeakMap<GameState, Map<string, UpkeepForecast>>()

/** Upcoming paid shift given the assignments in the current snapshot. Browsing cannot perform it. */
export function lotUpkeepForecast(state: GameState, talentId: string): UpkeepForecast | null {
  if (!supportJob({ id: talentId })) return null
  let shifts = forecastByState.get(state)
  if (!shifts) {
    shifts = planUpkeep(state, state).shifts
    forecastByState.set(state, shifts)
  }
  return shifts.get(talentId) ?? null
}

export function maintainStudioSets(state: GameState, start = state): readonly StudioSet[] {
  return planUpkeep(state, start).sets
}
