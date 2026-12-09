import { CROSSOVER_LABELS } from './crossoverTalent.js'
import { stream } from './rng.js'
import { supportJob } from './staffJobs.js'
import { GENRE_ORDER, GENRE_SKILL_WEIGHTS, ROLE_TO_DISCIPLINE, SKILL_ORDER } from './tuning.js'
import type { Genre, Talent } from './types.js'

export type StaffScoutingReport = {
  originLabel: string | null
  beauty: number | null
  attributes: { key: string; label: string; rating: number }[]
  genres: { genre: Genre; rating: number }[]
}

function originLabel(talent: Talent): string | null {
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

/** Skills visible to scouts, weighted for each genre with the same base profile used in
 * production. Project-specific shape and role are unknown while hiring. */
export function scoutingReport(talent: Talent, seed: string): StaffScoutingReport {
  const trade = supportJob(talent)
  if (trade) return {
    originLabel: null, beauty: null, genres: [],
    attributes: [{ key: 'setMaintenance', label: 'Set maintenance', rating: talent.skill }],
  }
  const discipline = ROLE_TO_DISCIPLINE[talent.role]
  const attributes = SKILL_ORDER[discipline].map(key => {
    const words = key.replace(/([A-Z])/g, char => ' ' + char.toLowerCase())
    return { key, label: words[0]!.toUpperCase() + words.slice(1),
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
  return { originLabel: originLabel(talent), beauty, attributes, genres }
}
