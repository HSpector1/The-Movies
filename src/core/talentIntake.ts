import { openScientistSuccession } from './scientistSupply.js'
import { withTalentProvenance } from './aging.js'
import { openLotStaffPool } from './lotStaff.js'
import { campaignDate } from './calendar.js'
import { historicalProspectClass } from './historicalProspects.js'
import { clamp } from './math.js'
import { stream } from './rng.js'
import { CROSSOVER_BACKGROUNDS, type CrossoverBackground } from './crossoverTalent.js'
import { roleOVR } from './talentSummary.js'
import { GENRE_ORDER, ROLE_TO_DISCIPLINE, SKILL_ORDER } from './tuning.js'
import type { GameState, Talent } from './types.js'
import { generateIndustryTalent, salaryCurve } from './worldgen.js'

type Intake = 'comedy' | 'drama' | 'writer' | 'director' | CrossoverBackground

// Offsets follow SKILL_ORDER. The actors start near one another in perceived OVR
// while individual strengths materially change the production's weighted skills.
const actorOffsets = {
  comedy: [1, -17, 8, 27, -6, 5],
  drama: [3, 20, 6, -22, -5, -3],
  wrestling: [-11, -15, -8, 0, 24, 16],
  football: [-8, -11, -12, -5, 26, 12],
  music: [-11, 10, 6, -9, -6, 20],
  stage: [15, 13, 9, -6, -10, 4],
} as const

function createEntrant(seed: string, year: number, kind: Intake): Talent {
  const id = `intake-${year}-${kind}`
  const draws = stream(seed, 'worldgen', 'talent-intake/v1:' + id)
  const crossover = kind !== 'writer' && kind !== 'director' && kind !== 'comedy' && kind !== 'drama'
  const role = kind === 'writer' || kind === 'director' ? kind : 'actor'
  const age = crossover ? Math.floor(draws.uniform(27, 41)) : role === 'actor' ? 18 : Math.floor(draws.uniform(18, 26))
  const person = generateIndustryTalent(seed, id, role, undefined, age)
  person.fame = crossover ? Math.round(draws.uniform(42, 74)) : Math.round(draws.uniform(1, 6))
  const discipline = ROLE_TO_DISCIPLINE[role]
  for (const genre of GENRE_ORDER) person.genreExperience[discipline][genre] = { actual: 0, perceived: 0 }

  if (kind !== 'writer' && kind !== 'director') {
    // A class shares a starting band, never an identical rating or growth ceiling.
    const center = Math.round(stream(seed, 'worldgen', 'talent-intake-class/v1:' + year).uniform(53, 65))
    SKILL_ORDER.acting.forEach((key, i) => {
      const actual = Math.round(clamp(center + actorOffsets[kind][i]! + draws.uniform(-2, 2), 1, 99))
      person.skills.acting[key] = { actual, perceived: Math.round(clamp(actual + draws.uniform(-2, 2), 1, 99)) }
      person.ceilings.acting[key] = Math.min(99, actual + Math.round(draws.uniform(12, 30)))
    })
  }
  person.skill = roleOVR(person, discipline)
  person.salary = salaryCurve(person)
  return person
}

/** A small guaranteed annual intake alongside population-shortfall replacements.
 * Old campaigns join in their present year, and existing people keep their identities. */
export function openTalentIntake(state: GameState): GameState {
  if (!state.hollywood || state.founding !== null || !state.economyEngagedEver) return state
  const year = Math.floor(state.market.tick / 52)
  const kinds: Intake[] = ['comedy', 'drama', 'writer', 'director']
  if (year % 3 === 0 || !state.talent.some(person => /^intake-\d+-(wrestling|football|music|stage)$/.test(person.id))) {
    const start = Math.floor(stream(state.seed, 'worldgen', 'crossover-background/v1').uniform(0, CROSSOVER_BACKGROUNDS.length))
    kinds.push(CROSSOVER_BACKGROUNDS[(start + Math.floor(year / 3)) % CROSSOVER_BACKGROUNDS.length]!)
  }
  const present = new Set(state.talent.map(person => person.id))
  const entrants: Talent[] = []
  for (const kind of kinds) {
    if (present.has(`intake-${year}-${kind}`)) continue
    entrants.push(createEntrant(state.seed, year, kind))
  }
  // An annual intake already present when a campaign reopens is a completed class.
  const newAnnualClass = state.market.tick % 52 === 0 && !present.has(`intake-${year}-comedy`)
  if (newAnnualClass) {
    entrants.push(...historicalProspectClass(state.seed, campaignDate(state.market.tick).year))
  }
  let next = openLotStaffPool(state, year > 0 && newAnnualClass)
  for (const person of entrants) {
    if (present.has(person.id)) continue
    next = withTalentProvenance({ ...next, talent: [...next.talent, person],
      freeAgents: [...next.freeAgents, person.id] }, person)
  }
  return openScientistSuccession(next)
}
