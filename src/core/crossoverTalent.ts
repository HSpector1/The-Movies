import { stream } from './rng.js'
import type { CustomTalentInput, GameState, Genre, Persona, Talent } from './types.js'

export const CROSSOVER_BACKGROUNDS = ['wrestling', 'football', 'music', 'stage'] as const
export type CrossoverBackground = typeof CROSSOVER_BACKGROUNDS[number]

export function crossoverBackground(person: Pick<Talent, 'id' | 'authored'>): CrossoverBackground | null {
  const match = person.authored
    ? /^authored-crossover-(wrestling|football|music|stage)-[0-9]{4,}$/.exec(person.id)
    : /^intake-\d+-(wrestling|football|music|stage)$/.exec(person.id)
  return match ? match[1] as CrossoverBackground : null
}

/** An outside engagement survives a signed studio contract or a closed approach. */
export function outsideWorkConflict(state: GameState, talentId: string, fromWeek: number, untilWeekExclusive: number): boolean {
  const first = state.castingOutreach?.find(row => row.talentId === talentId && row.responseWeek !== null)
  return !!first && fromWeek <= first.outsideThroughWeek && first.openedWeek < untilWeekExclusive
}

export function engagementEndWeek(seed: string, talentId: string, firstContactWeek: number): number {
  const diary = stream(seed, 'worldgen', `outside-diary/v1:${talentId}`)
  return firstContactWeek + Math.floor(diary.uniform(0, 4))
}

export const CROSSOVER_LABELS: Record<CrossoverBackground, string> = {
  wrestling: 'Professional wrestling', football: 'Professional football',
  music: 'Recording artist', stage: 'Stage performer',
}

type CrossoverProfile = {
  acting: number[]
  persona: Persona
  genres: Partial<Record<Genre, number>>
}

// Acting Technique, Emotional Range, Dialogue, Comic Timing, Physical Performance, Screen Presence.
// These are starting profiles for a game character. Fame is chosen independently by the player.
const backgrounds: Record<CrossoverBackground, CrossoverProfile> = {
  wrestling: { acting: [40, 41, 64, 58, 86, 85], persona: { warmth: 0.1, gravity: 0.25, physicality: 0.95 }, genres: { adventure: 48, comedy: 32 } },
  football: { acting: [38, 42, 44, 38, 91, 67], persona: { warmth: 0, gravity: 0.55, physicality: 0.92 }, genres: { adventure: 42, crime: 27 } },
  music: { acting: [42, 62, 59, 48, 57, 83], persona: { warmth: 0.45, gravity: 0, physicality: 0.3 }, genres: { romance: 39, drama: 33 } },
  stage: { acting: [73, 80, 85, 58, 50, 69], persona: { warmth: 0.25, gravity: 0.6, physicality: 0.05 }, genres: { drama: 62, comedy: 43 } },
}

export function crossoverTalentInput(name: string, age: number, background: CrossoverBackground, fame: number): CustomTalentInput {
  const profile = backgrounds[background]
  if (!profile || !CROSSOVER_BACKGROUNDS.includes(background)) throw new Error('Choose a crossover background.')
  if (!name.trim() || name.trim().length > 80) throw new Error('Enter a name between 1 and 80 characters.')
  if (!Number.isInteger(age) || age < 18 || age > 70) throw new Error('Enter an age from 18 to 70.')
  if (!Number.isInteger(fame) || fame < 0 || fame > 100) throw new Error('Enter starting star power from 0 to 100.')
  const secondary = () => [24, 26, 25, 23, 25, 24]
  return {
    name: name.trim(), role: 'actor', crossoverBackground: background, age, fame, workEthic: 68, actual: { ...profile.persona },
    skills: { acting: [...profile.acting], writing: secondary(), directing: secondary(), craft: secondary(), research: secondary() },
    ceilings: { acting: profile.acting.map(skill => Math.min(99, skill + 18)) },
    genreExperience: { acting: { ...profile.genres } },
  }
}
