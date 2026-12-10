import { tvCreditPractice, type TvCreditPracticeView } from './tvCareerPractice.js'
import { deliveredTvCreditsByPerson, type DeliveredTvCredit } from './tvReaders.js'
import type { TelevisionRoot } from './tvTypes.js'

export type TvCareerCredit = DeliveredTvCredit & { practice: TvCreditPracticeView | null }

/** Film work and television work retain separate, independently dated evidence. */
export function tvCareerCreditsByPerson(root: TelevisionRoot | undefined): Map<string, TvCareerCredit[]> {
  const result = new Map<string, TvCareerCredit[]>()
  for (const [talentId, credits] of deliveredTvCreditsByPerson(root)) {
    result.set(talentId, credits.map(credit => ({
      ...credit, practice: tvCreditPractice(root, credit.seasonId, talentId),
    })))
  }
  return result
}

/** Player-facing labels apply equally to the profile drawer and the paged Industry archive. */
export function tvPracticeLines(practice: TvCreditPracticeView | null): string[] {
  if (!practice) return ['Skill changes were not recorded for this delivery.']
  const discipline = practice.discipline[0]!.toUpperCase() + practice.discipline.slice(1)
  return [
    discipline + ' OVR ' + practice.ovrBefore + ' → ' + practice.ovrAfter + ' · ' + practice.workUnits
      + (practice.workUnits === 1 ? ' work unit' : ' work units'),
    ...(practice.returningRole ? ['Returned in the same role.'] : []),
    ...practice.skills.map(skill => skill.label + ' ' + skill.before + ' → ' + skill.after),
  ]
}
