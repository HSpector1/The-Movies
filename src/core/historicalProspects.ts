import { clamp } from './math.js'
import { stream } from './rng.js'
import { roleOVR } from './talentSummary.js'
import { GENRE_ORDER, SKILL_ORDER } from './tuning.js'
import type { Talent } from './types.js'
import { generateIndustryTalent, salaryCurve } from './worldgen.js'

type ActingSkill = typeof SKILL_ORDER.acting[number]
type Prospect = Readonly<{
  year: number
  name: string
  craft: string
  biography: string
  strengths: readonly [ActingSkill, ActingSkill]
}>

// Fictional people with recurring identities. Their screen careers begin in the simulation.
const roster: readonly Prospect[] = [
  {
    year: 1920, name: 'Nell Aldermere', craft: 'Physical comic',
    biography: 'Touring small theatres, she learned to sell a joke with a hat, a chair and a pause.',
    strengths: ['comicTiming', 'physicalPerformance'],
  },
  {
    year: 1920, name: 'Tomas Fenwick', craft: 'Silent melodrama player',
    biography: 'He played touring melodramas and practised making a change of mind visible without a line.',
    strengths: ['emotionalRange', 'screenPresence'],
  },
  {
    year: 1930, name: 'Iona Calderay', craft: 'Radio dialogue player',
    biography: 'She voiced two members of the same family in a local radio serial.',
    strengths: ['dialogueDelivery', 'emotionalRange'],
  },
  {
    year: 1930, name: 'Remy Ashby', craft: 'Revue dancer',
    biography: 'He moved from a dance chorus to comic turns in a touring musical revue.',
    strengths: ['physicalPerformance', 'comicTiming'],
  },
  {
    year: 1940, name: 'Cora Bellhaven', craft: 'Radio mystery player',
    biography: 'Listeners knew her as the witness who always kept one detail to herself.',
    strengths: ['dialogueDelivery', 'actingTechnique'],
  },
  {
    year: 1940, name: 'Rafe Elwood', craft: 'Stock company player',
    biography: 'He alternated between an inspector and a suspect in a repertory company.',
    strengths: ['emotionalRange', 'screenPresence'],
  },
  {
    year: 1950, name: 'Elsie Mirrenfield', craft: 'Live television comic',
    biography: 'She learned to cover a missed cue without losing the live studio audience.',
    strengths: ['comicTiming', 'dialogueDelivery'],
  },
  {
    year: 1950, name: 'Dario Kell', craft: 'Location stunt player',
    biography: 'He doubled riders on location and began reading for the speaking parts between stunts.',
    strengths: ['physicalPerformance', 'screenPresence'],
  },
  {
    year: 1960, name: 'Alma Terrell', craft: 'Workshop actor',
    biography: 'Her theatre workshop developed scenes from interviews with people in its neighbourhood.',
    strengths: ['actingTechnique', 'emotionalRange'],
  },
  {
    year: 1960, name: 'Nico Cairn', craft: 'Small-gauge film player',
    biography: 'He worked with a camera cooperative, rehearsing street scenes where passers-by might enter the frame.',
    strengths: ['screenPresence', 'physicalPerformance'],
  },
  {
    year: 1970, name: 'Mina Ossory', craft: 'Ensemble improviser',
    biography: 'She built scenes with a small ensemble, finding the line that let her partner finish the joke.',
    strengths: ['comicTiming', 'dialogueDelivery'],
  },
  {
    year: 1970, name: 'Ellis Ravencourt', craft: 'Location drama player',
    biography: 'He learned to hold a close-up on a small crew that could rarely afford another take.',
    strengths: ['screenPresence', 'emotionalRange'],
  },
  {
    year: 1980, name: 'Vera Pennywell', craft: 'Practical effects performer',
    biography: 'She rehearsed suit work with a creature-effects workshop before asking to read on camera.',
    strengths: ['physicalPerformance', 'actingTechnique'],
  },
  {
    year: 1980, name: 'Tobin Quade', craft: 'Video sketch comic',
    biography: 'He taped late-night sketches with friends and took the best scenes to casting calls.',
    strengths: ['comicTiming', 'screenPresence'],
  },
  {
    year: 1990, name: 'Nessa Corven', craft: 'Independent drama player',
    biography: 'Her first screen tests came from a local group making short dramas on borrowed film stock.',
    strengths: ['emotionalRange', 'actingTechnique'],
  },
  {
    year: 1990, name: 'Gideon Valeux', craft: 'Voice ensemble player',
    biography: 'He voiced several characters at a time in small animation recording sessions.',
    strengths: ['dialogueDelivery', 'comicTiming'],
  },
  {
    year: 2000, name: 'Ari Davenby', craft: 'Performance capture player',
    biography: 'She practised matching physical movement to a character while working in a capture volume.',
    strengths: ['physicalPerformance', 'actingTechnique'],
  },
  {
    year: 2000, name: 'Luca Senley', craft: 'Digital short player',
    biography: 'He learned to play to a close camera by shooting short scenes and watching the footage back.',
    strengths: ['screenPresence', 'emotionalRange'],
  },
  {
    year: 2010, name: 'Juno Elver', craft: 'Web sketch performer',
    biography: 'She wrote and performed short ensemble sketches, revising their timing after each recording.',
    strengths: ['comicTiming', 'dialogueDelivery'],
  },
  {
    year: 2010, name: 'Marek Winterby', craft: 'Interactive drama player',
    biography: 'He recorded branching scenes, keeping a character consistent through several possible endings.',
    strengths: ['emotionalRange', 'actingTechnique'],
  },
]

function prospectId(prospect: Prospect): string {
  return 'era-prospect-' + prospect.year + '-' + prospect.name.toLowerCase().replaceAll(' ', '-')
}
const profiles = new Map(roster.map(prospect => [prospectId(prospect), prospect]))

export function historicalProspectProfile(personId: string): Prospect | undefined {
  return profiles.get(personId)
}

export function historicalProspectClass(seed: string, calendarYear: number): Talent[] {
  return roster.filter(prospect => prospect.year === calendarYear).map(prospect => {
    const id = prospectId(prospect)
    const draw = (purpose: string) => stream(seed, 'worldgen', 'historical-prospect/v1:' + id + ':' + purpose)
    const person = generateIndustryTalent(seed, id, 'actor', prospect.name, Math.floor(draw('age').uniform(18, 25)))
    const current = draw('current skills')
    const scouts = draw('scouting')
    const potential = draw('potential')
    const startingCraft = current.uniform(38, 57)
    for (const skill of SKILL_ORDER.acting) {
      const priorCraft = prospect.strengths.includes(skill) ? 12 : 0
      const actual = Math.round(clamp(startingCraft + priorCraft + current.uniform(-8, 8), 1, 99))
      person.skills.acting[skill] = { actual, perceived: Math.round(clamp(actual + scouts.uniform(-5, 5), 1, 99)) }
      person.ceilings.acting[skill] = Math.max(actual, Math.round(potential.uniform(52, 99)))
    }
    for (const genre of GENRE_ORDER) person.genreExperience.acting[genre] = { actual: 0, perceived: 0 }
    person.fame = Math.floor(draw('initial fame').uniform(0, 6))
    person.skill = roleOVR(person, 'acting')
    person.salary = salaryCurve(person)
    return person
  })
}
