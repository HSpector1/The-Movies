import { CROSSOVER_LABELS } from './crossoverTalent.js'
import { historicalProspectProfile } from './historicalProspects.js'
import { stream } from './rng.js'
import { supportJob } from './staffJobs.js'
import { GENRE_ORDER, GENRE_SKILL_WEIGHTS, ROLE_TO_DISCIPLINE, SKILL_ORDER } from './tuning.js'
import type { GameState, Genre, Talent } from './types.js'

export type StaffScoutingReport = {
  originLabel: string | null
  biography: string | null
  arrivalWeek: number | null
  beauty: number | null
  attributes: { key: string; label: string; rating: number }[]
  genres: { genre: Genre; rating: number }[]
}

function originLabel(talent: Talent): string | null {
  const historical = historicalProspectProfile(talent.id)
  if (historical) return historical.year + ' prospect · ' + historical.craft
  const match = talent.authored
    ? /^authored-crossover-(wrestling|football|music|stage)-[0-9]{4,}$/.exec(talent.id)
    : /^intake-\d+-(comedy|drama|writer|director|wrestling|football|music|stage)$/.exec(talent.id)
  switch (match?.[1]) {
    case 'comedy':
    case 'drama': return 'Background performer'
    case 'writer': return 'First-time screenwriter'
    case 'director': return 'First-time director'
    case 'wrestling': case 'football': case 'music': case 'stage': return CROSSOVER_LABELS[match[1]]
    default: return null
  }
}

const earlyCareers: Record<string, readonly string[]> = {
  comedy: [
    'Between calls for crowd scenes, rehearsed comic double takes with the other extras.',
    'Started in crowd scenes after learning to keep a live audience laughing through set changes.',
    'Learned comic timing doing short sketches, then took background calls to get onto a film set.',
  ],
  drama: [
    'Began in crowd scenes and stayed after rehearsal to read the dramatic parts opposite the leads.',
    'Worked as a stand-in, learning how a small change of expression reads in close-up.',
    'Came to background work through a local theatre troupe and kept a book of scenes to rehearse.',
  ],
  writer: [
    'Wrote short scenes for a local theatre company before trying a first screenplay.',
    'Started by revising dialogue at rehearsals and brought an original script to the studio gate.',
  ],
  director: [
    'Staged small productions with a travelling troupe before seeking a first directing job in film.',
    'Learned to plan a scene in a rehearsal room and brought those blocking notes to the screen.',
  ],
  actor: [
    'Learned lines by reading opposite other actors at open auditions.',
    'Started out in an amateur theatre company that built its own sets and costumes.',
    'Practised character parts backstage while working as a stand-in.',
  ],
}

const crossoverBiographies: Record<string, string> = {
  wrestling: 'Came to film from professional wrestling, bringing experience performing for a live crowd.',
  football: 'Moved from professional football into acting, bringing a background in physical performance.',
  music: 'Entered films after performing as a recording artist.',
  stage: 'Moved into screen acting after performing on stage.',
}

function biography(talent: Talent, seed: string): string | null {
  const historical = historicalProspectProfile(talent.id)
  if (historical) return historical.biography
  const intake = /^intake-\d+-([a-z]+)$/.exec(talent.id)?.[1]
  const crossover = /^authored-crossover-(wrestling|football|music|stage)-\d+$/.exec(talent.id)?.[1]
  const kind = crossover ?? intake
  if (kind && crossoverBiographies[kind]) return crossoverBiographies[kind]!
  if (talent.authored) return null
  const options = earlyCareers[kind ?? (talent.role === 'actor' ? 'actor' : '')]
  if (!options) return null
  const draw = stream(seed, 'worldgen', 'early-career/v1:' + talent.id)
  return options[Math.floor(draw.uniform(0, options.length))]!
}

// A migrated age anchor is not a recorded arrival. Cohort replacements and annual
// intakes both enter on an exact recorded week, even when an old save first advances midyear.
const arrivalsByRoot = new WeakMap<GameState['talentProvenance'], ReadonlyMap<string, number>>()
export function prospectArrivalWeeks(state: GameState): ReadonlyMap<string, number> {
  const root = state.talentProvenance
  if (!root) return new Map()
  const cached = arrivalsByRoot.get(root)
  if (cached) return cached
  const weeks = new Map<string, number>()
  for (const row of root.rows) {
    if (row.kind === 'authored_exact_week' && /^(intake-\d+-|person-cohort-\d+-|era-prospect-\d+-)/.test(row.personId)) {
      weeks.set(row.personId, row.entryWeek)
    }
  }
  arrivalsByRoot.set(root, weeks)
  return weeks
}

export function skillLabel(key: string): string {
  const words = key.replace(/([A-Z])/g, char => ' ' + char.toLowerCase())
  return words[0]!.toUpperCase() + words.slice(1)
}

/** Skills visible to scouts, weighted for each genre with the same base profile used in
 * production. Project-specific shape and role are unknown while hiring. */
export function scoutingReport(talent: Talent, seed: string, arrivalWeek: number | null = null): StaffScoutingReport {
  const trade = supportJob(talent)
  if (trade) return {
    originLabel: null, biography: null, arrivalWeek, beauty: null, genres: [],
    attributes: [{ key: 'setMaintenance', label: 'Set maintenance', rating: talent.skill }],
  }
  const discipline = ROLE_TO_DISCIPLINE[talent.role]
  const attributes = SKILL_ORDER[discipline].map(key => {
    return { key, label: skillLabel(key),
      rating: Math.round(talent.skills[discipline][key]!.perceived) }
  })
  const genres = discipline === 'research' ? [] : GENRE_ORDER.map(genre => {
    const weights = GENRE_SKILL_WEIGHTS[discipline][genre]
    const sum = weights.reduce<number>((total, weight) => total + weight, 0)
    const weighted = attributes.reduce((total, attr, i) =>
      total + talent.skills[discipline][attr.key]!.perceived * weights[i]!, 0)
    return { genre, rating: Math.round(weighted / sum) }
  })
  const beauty = talent.role === 'actor'
    ? Math.round(stream(seed, 'worldgen', 'appearance/v1:' + talent.id).truncatedNormal(55, 18, 0, 100))
    : null
  return { originLabel: originLabel(talent), biography: biography(talent, seed), arrivalWeek, beauty, attributes, genres }
}
