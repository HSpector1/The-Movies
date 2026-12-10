import { developmentWorkEthicMultiplier, gainPractisedSkill } from './development.js'
import { ageRunwayMult, ovrCore, roleOVR } from './talentSummary.js'
import { SKILL_ORDER } from './tuning.js'
import { tvWorkBlocks } from './tvReaders.js'
import { TV_PILOT_RULESET } from './tvTypes.js'
import type { TelevisionRoot, TvRole, TvSeason, TvWorkBlock } from './tvTypes.js'
import type { FilmDiscipline, Talent } from './types.js'

const roles = {
  writer: { discipline: 'writing', blocks: ['scripts'], skills: ['dialogue', 'rewriting'] },
  director: { discipline: 'directing', blocks: ['preparation', 'rehearsal', 'shooting'], skills: ['performanceDirection', 'productionManagement'] },
  lead: { discipline: 'acting', blocks: ['rehearsal', 'shooting'], skills: ['actingTechnique', 'screenPresence'] },
  antagonist: { discipline: 'acting', blocks: ['rehearsal', 'shooting'], skills: ['actingTechnique', 'emotionalRange'] },
  support: { discipline: 'acting', blocks: ['rehearsal', 'shooting'], skills: ['actingTechnique', 'dialogueDelivery'] },
  craft: { discipline: 'craft', blocks: ['shooting', 'post'], skills: ['technicalCoordination', 'editing'] },
} as const satisfies Record<TvRole, { discipline: FilmDiscipline; blocks: readonly TvWorkBlock[]; skills: readonly string[] }>

type PracticeSkill = {
  key: string
  ceiling: number
  actualBefore: number
  actualAfter: number
  perceivedBefore: number
  perceivedAfter: number
}
export type TvPracticeEffect = {
  talentId: string
  role: TvRole
  workUnits: number
  ovrBefore: number
  ovrAfter: number
  scoutedBefore: number[]
  skills: PracticeSkill[]
}
export type TvCreditPracticeView = {
  discipline: FilmDiscipline
  workUnits: number
  ovrBefore: number
  ovrAfter: number
  returningRole: boolean
  skills: { key: string; label: string; before: number; after: number }[]
}

function roleWorkUnits(season: TvSeason, role: TvRole): number {
  const relevant: readonly TvWorkBlock[] = roles[role].blocks
  return tvWorkBlocks(season.rulesetVersion)
    .filter(block => relevant.includes(block.block))
    .reduce((total, block) => total + block.units, 0)
}

function maximumGain(season: TvSeason) {
  return season.rulesetVersion === TV_PILOT_RULESET ? 1 : 3
}

function practiseRole(person: Talent, role: TvRole, season: TvSeason) {
  const { discipline, skills: exercised } = roles[role]
  const workUnits = roleWorkUnits(season, role)
  const learning = Math.sqrt(workUnits) * person.devRate[discipline] *
    ageRunwayMult(person.age) * developmentWorkEthicMultiplier(person.workEthic)
  const increment = Math.min(maximumGain(season), Math.round(learning))
  const developed = { ...person.skills[discipline] }
  const skills = exercised.map(key => {
    const before = developed[key]!
    const ceiling = person.ceilings[discipline][key]!
    const after = gainPractisedSkill(before, ceiling, increment)
    developed[key] = after
    return { key, ceiling, actualBefore: before.actual, actualAfter: after.actual,
      perceivedBefore: before.perceived, perceivedAfter: after.perceived }
  })
  const updated = { ...person, skills: { ...person.skills, [discipline]: developed } }
  const scoutedBefore = SKILL_ORDER[discipline].map(key => person.skills[discipline][key]!.perceived)
  const effect: TvPracticeEffect = { talentId: person.id, role, workUnits, skills, scoutedBefore,
    ovrBefore: roleOVR(person, discipline), ovrAfter: roleOVR(updated, discipline) }
  return { updated, effect }
}

/** Apply delivery after same-week film and background work, once per newly eligible commission. */
export function recordTvDeliveryPractice(root: TelevisionRoot | undefined, deliveredId: string | undefined, talent: Talent[]) {
  if (!root?.practiceFromSeasonId || !deliveredId) return { television: root, talent }
  const season = root.seasons.find(row => row.seasonId === deliveredId)
  if (!season || season.status !== 'delivered') throw new Error('TV role practice requires a delivered work.')
  if (season.practice) return { television: root, talent }
  const first = root.seasons.findIndex(row => row.seasonId === root.practiceFromSeasonId)
  if (first < 0) throw new Error('Missing TV role practice opening.')
  if (root.seasons.indexOf(season) < first) return { television: root, talent }

  const byId = new Map(talent.map(person => [person.id, person]))
  const records = season.credits.map(credit => {
    const person = byId.get(credit.talentId)
    if (!person) throw new Error('Unknown credited TV participant ' + credit.talentId)
    const { updated, effect } = practiseRole(person, credit.role, season)
    byId.set(person.id, updated)
    return effect
  })
  return {
    television: { ...root, seasons: root.seasons.map(row => row === season ? { ...season, practice: records } : row) },
    talent: talent.map(person => byId.get(person.id)!),
  }
}

export function tvCreditPractice(root: TelevisionRoot | undefined, seasonId: string, talentId: string): TvCreditPracticeView | null {
  const season = root?.seasons.find(row => row.seasonId === seasonId)
  const effect = season?.practice?.find(row => row.talentId === talentId)
  if (!root || !season || !effect) return null
  const returningRole = root.seasons.some(prior => prior.seriesId === season.seriesId && prior.status === 'delivered' &&
    prior.deliveredWeek! < season.deliveredWeek! && prior.credits.some(credit => credit.role === effect.role && credit.talentId === talentId))
  return {
    discipline: roles[effect.role].discipline, workUnits: effect.workUnits, ovrBefore: effect.ovrBefore,
    ovrAfter: effect.ovrAfter, returningRole,
    skills: effect.skills.map(skill => {
      const words = skill.key.replace(/[A-Z]/g, ch => ' ' + ch.toLowerCase())
      return { key: skill.key, label: words[0]!.toUpperCase() + words.slice(1),
        before: Math.round(skill.perceivedBefore), after: Math.round(skill.perceivedAfter) }
    }),
  }
}

function hasKeys(value: unknown, keys: string[]) {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
}

function rating(value: number) { return Number.isFinite(value) && value >= 1 && value <= 99 }

export function validateTvPractice(root: TelevisionRoot, season: TvSeason, fail: (reason: string) => never) {
  const first = root.seasons.findIndex(row => row.seasonId === root.practiceFromSeasonId)
  const expects = first >= 0 && root.seasons.indexOf(season) >= first && season.status === 'delivered'
  if (!expects) {
    if (Object.hasOwn(season, 'practice')) fail('Only eligible delivered TV work earns role practice.')
    return
  }
  if (!Array.isArray(season.practice) || season.practice.length !== season.credits.length) {
    fail('TV practice requires all six signed participants.')
  }
  for (const [index, effect] of season.practice.entries()) {
    const credit = season.credits[index]!
    if (!hasKeys(effect, ['talentId', 'role', 'workUnits', 'ovrBefore', 'ovrAfter', 'scoutedBefore', 'skills']) ||
      effect.talentId !== credit.talentId || effect.role !== credit.role || effect.workUnits !== roleWorkUnits(season, credit.role) ||
      !Number.isInteger(effect.ovrBefore) || !Number.isInteger(effect.ovrAfter) ||
      !rating(effect.ovrBefore) || !rating(effect.ovrAfter) || effect.ovrBefore > effect.ovrAfter) {
      fail('TV practice disagrees with its signed role or work.')
    }
    const { discipline, skills: required } = roles[credit.role]
    const order: readonly string[] = SKILL_ORDER[discipline]
    if (!Array.isArray(effect.scoutedBefore) || effect.scoutedBefore.length !== order.length || !effect.scoutedBefore.every(rating) ||
      ovrCore(effect.scoutedBefore, discipline) !== effect.ovrBefore) fail('Invalid starting TV practice rating.')
    const scoutedAfter = [...effect.scoutedBefore]
    if (!Array.isArray(effect.skills) || effect.skills.length !== required.length) fail('Missing TV role practice skills.')
    for (const [i, skill] of effect.skills.entries()) {
      if (!hasKeys(skill, ['key', 'ceiling', 'actualBefore', 'actualAfter', 'perceivedBefore', 'perceivedAfter']) ||
        skill.key !== required[i] || ![skill.ceiling, skill.actualBefore, skill.actualAfter, skill.perceivedBefore, skill.perceivedAfter].every(rating)) {
        fail('Invalid TV practice skill or ceiling.')
      }
      const position = order.indexOf(skill.key)
      if (effect.scoutedBefore[position] !== skill.perceivedBefore) fail('Invalid starting TV practice skill.')
      scoutedAfter[position] = skill.perceivedAfter
    }
    // One bounded amount of learning was applied to both skills, each with its own ceiling.
    const attainable = Array.from({ length: maximumGain(season) + 1 }, (_, gain) => gain).some(gain =>
      effect.skills.every(skill => {
        const after = gainPractisedSkill({ actual: skill.actualBefore, perceived: skill.perceivedBefore }, skill.ceiling, gain)
        return after.actual === skill.actualAfter && after.perceived === skill.perceivedAfter
      }))
    if (!attainable || ovrCore(scoutedAfter, discipline) !== effect.ovrAfter) {
      fail('TV practice is inconsistent with its earned skills and scouting.')
    }
  }
}
