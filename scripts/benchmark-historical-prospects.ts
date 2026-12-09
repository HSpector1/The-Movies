// Run with node_modules/.bin/vite-node --script scripts/benchmark-historical-prospects.ts
import { applyActions } from '../src/core/actions.js'
import { beginFounding, activeContract, busyTalentIds, contractOffer, FOUNDING_MINIMUMS, hiringMarketIds } from '../src/core/employment.js'
import { historicalProspectProfile } from '../src/core/historicalProspects.js'
import { scoutingReport } from '../src/core/scouting.js'
import { supportJob } from '../src/core/staffJobs.js'
import { tick } from '../src/core/tick.js'
import { generateWorld } from '../src/core/worldgen.js'
import type { CreativeRole, GameState, Talent } from '../src/core/types.js'

const years = 100
const seeds = 20
// A controlled research endowment holds the opportunity to shoot constant across all twenty worlds.
// It is a documented harness input. A player career receives the game's normal starting capital.
const endowment = 4_000_000_000
const termWeeks = 208
const programWeeks = 396
const roles = ['actor', 'director', 'writer', 'craft'] as const

function foundResearchStudio(seed: string): GameState {
  let state = beginFounding(generateWorld(seed))
  for (const role of roles) {
    const applicants = state.talent.filter(person =>
      state.founding!.applicantIds.includes(person.id) && person.role === role)
    applicants.sort((a, b) => contractOffer(state, a.id, termWeeks).annualSalary - contractOffer(state, b.id, termWeeks).annualSalary)
    for (const person of applicants.slice(0, FOUNDING_MINIMUMS[role])) {
      state = applyActions(state, [{ kind: 'signContract', talentId: person.id, termWeeks }])
    }
  }
  state = applyActions(state, [{ kind: 'foundStudio' }])
  return {
    ...state, studio: { ...state.studio, cash: state.studio.cash + endowment }, ledger: [...state.ledger,
    { kind: 'studioRevenue', week: 0, amount: endowment, note: 'Historical prospect benchmark opening endowment' }]
  }
}

type Company = { writer: string; director: string; actor: string; craft: string }
type Slate = { company: Company; prospects: [string, string] }

function castDecade(state: GameState, year: number): { state: GameState; slate: Slate } {
  const arrivals = state.talent.filter(person => historicalProspectProfile(person.id)?.year === year)
  if (arrivals.length !== 2) throw new Error('Incomplete historical class in ' + year)
  for (const person of arrivals) {
    state = applyActions(state, [{ kind: 'signContract', talentId: person.id, termWeeks }])
  }
  function hire(role: Exclude<CreativeRole, 'scientist'>) {
    const market = new Set(hiringMarketIds(state))
    const busy = busyTalentIds(state)
    const choices = state.talent.filter(person => person.role === role && person.age < 42 &&
      !supportJob(person) && !historicalProspectProfile(person.id) && !busy.has(person.id) &&
      (activeContract(state, person.id) || market.has(person.id)))
    const score = (person: Talent) => role === 'actor' ? person.fame : person.skill
    choices.sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id))
    const person = choices[0]
    if (!person) throw new Error('No available ' + role + ' in ' + year)
    if (!activeContract(state, person.id)) state = applyActions(state, [{ kind: 'signContract', talentId: person.id, termWeeks }])
    return person.id
  }
  const company = { writer: hire('writer'), director: hire('director'), actor: hire('actor'), craft: hire('craft') }
  return { state, slate: { company, prospects: [arrivals[0]!.id, arrivals[1]!.id] } }
}

function greenlight(state: GameState, slate: Slate): GameState {
  const number = state.studio.releasedFilms.length
  const concept = state.concepts[(number * 7 + 1) % state.concepts.length]!
  const actors = slate.prospects.map(id => state.talent.find(person => person.id === id)!)
  function genreFit(person: Talent) {
    return scoutingReport(person, state.seed).genres.find(row => row.genre === concept.genre)!.rating
  }
  actors.sort((a, b) => genreFit(b) - genreFit(a) || a.id.localeCompare(b.id))
  return applyActions(state, [{
    kind: 'greenlight', production: {
      conceptId: concept.id, writerId: slate.company.writer, directorId: slate.company.director,
      cast: { lead: actors[0]!.id, antagonist: slate.company.actor, support: actors[1]!.id }, craftIds: [slate.company.craft],
      shape: { opening: 'slowSetup', midpoint: 'revelation', ending: 'bittersweet' },
      promise: { genre: concept.genre, intendedSegments: ['adult'], ranges: { intimacy: [-0.5, 0.5], tonalWeight: [-0.5, 0.5], kineticEnergy: [-0.5, 0.5] } },
      budget: { negative: concept.baseNegativeCost * 1.05, marketing: 1_800_000 }
    }
  }])
}

function runCentury(seed: string) {
  let state = foundResearchStudio(seed)
  let slate: Slate | undefined
  for (let week = 0; week < years * 52; week++) {
    const decadeWeek = week % 520
    if (decadeWeek === 0) {
      const cast = castDecade(state, 1920 + week / 52)
      state = cast.state
      slate = cast.slate
    }
    if (!slate) throw new Error('Missing decade cast')
    const members = [...slate.prospects, ...Object.values(slate.company)]
    if (decadeWeek === 208) {
      // Existing contracts expired this week. An unavailable performer can take a different path.
      for (const id of members) {
        if (!activeContract(state, id) && hiringMarketIds(state).includes(id)) {
          state = applyActions(state, [{ kind: 'signContract', talentId: id, termWeeks }])
        }
      }
    }
    const filming = state.studio.activeProductions[0]
    if (filming?.remainingTicks === 1) state = applyActions(state, [{ kind: 'commitPictureToRelease', productionId: filming.id }])
    if (!filming && decadeWeek < programWeeks && members.every(id => activeContract(state, id) && !busyTalentIds(state).has(id))) {
      state = greenlight(state, slate)
    }
    state = tick(state, { develop: true })
  }
  const people = state.talent.filter(person => historicalProspectProfile(person.id))
  const credits = [...state.careerEvents, ...(state.hollywood?.careerEvents ?? [])].filter(event => historicalProspectProfile(event.talentId))
  const standings = people.map(person => {
    const films = credits.filter(event => event.talentId === person.id)
    const peak = Math.max(0, ...films.map(event => event.starPowerAfter))
    return {
      name: person.name, id: person.id, releasedCredits: films.length, peakStarPower: peak,
      startingOVR: films[0]?.ovrBefore ?? null, finalCreditedOVR: films.at(-1)?.ovrAfter ?? null
    }
  }).sort((a, b) => b.peakStarPower - a.peakStarPower || a.id.localeCompare(b.id))
  if (people.length !== 20 || !standings[0]?.releasedCredits || !state.talent.some(person => person.id === 'intake-100-comedy')) {
    throw new Error('A century of classes, released work and the subsequent ordinary intake must be observable.')
  }
  return {
    seed, weeks: state.market.tick, films: state.studio.releasedFilms.length, credits: credits.length,
    candidates: people.length, leader: standings[0], standings
  }
}

const requested = process.argv[2]
const indices = requested === undefined ? Array.from({ length: seeds }, (_, i) => i) : [Number(requested)]
const leaders = new Set<string>()
for (const index of indices) {
  if (!Number.isInteger(index) || index < 0 || index >= seeds) throw new Error('Seed index must be 0–19.')
  const result = runCentury('historical-century-' + String(index).padStart(2, '0'))
  leaders.add(result.leader.id)
  console.log(JSON.stringify(result))
}
if (indices.length === seeds && leaders.size < 2) throw new Error('All twenty fictional histories produced the same leading performer.')
