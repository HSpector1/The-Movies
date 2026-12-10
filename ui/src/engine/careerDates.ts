import { latestEmployers, personCareer, personLifecycle, retirementAttentionRows } from '../../../bridge/lifecycle.ts'
import { retirementExtensionFields } from '../../../bridge/retirement-extension.ts'
import { latestStudioFilmCredit } from '../../../src/core/alumniCredits.ts'
import { campaignDate } from '../../../src/core/calendar.ts'
import type { CreativeRole, GameState } from '../../../src/core/types.ts'

const professionWork: Record<CreativeRole, string> = { actor: 'acting', director: 'directing', writer: 'writing', craft: 'crew work', scientist: 'research' }

/** A profession can end while the person is still choosing another career. */
export function careerNews(state: GameState) {
  const rows = retirementAttentionRows(state)
  const departures = state.careerLifecycle.records.flatMap(record => {
    if (record.retiredWeek === null || state.market.tick - record.retiredWeek >= 13) return []
    return [{ cause: 'professionRetired', talentId: record.personId,
      reason: `Retired from ${professionWork[record.profession]} in ${campaignDate(record.retiredWeek).label}.` }]
  })
  return [...rows, ...departures]
}

export function careerDates(state: GameState, talentId: string) {
  const person = state.talent.find(row => row.id === talentId)
  if (!person) return undefined
  const lifecycle = personLifecycle(state, person)
  const career = personCareer(state, person)
  const events: { week: number; label: string }[] = []
  for (const record of state.careerLifecycle.records.filter(r => r.personId === talentId)) {
    events.push({ week: record.announcedWeek, label: `Announced retirement from ${professionWork[record.profession]} at age ${record.ageAtAnnouncement}.` })
    if (record.finishingFromWeek !== null) events.push({ week: record.finishingFromWeek, label: `Finishing existing ${professionWork[record.profession]} commitments.` })
    if (record.retiredWeek !== null) events.push({ week: record.retiredWeek, label: `Retired from ${professionWork[record.profession]}.` })
  }
  if (career.lastChange) events.push({ week: career.lastChange.week, label: `Changed profession from ${career.lastChange.fromProfession} to ${career.lastChange.toProfession}.` })
  if (career.industryRetiredWeek !== null) events.push({ week: career.industryRetiredWeek, label: 'Retired from the industry.' })
  const owner = state.hollywood?.playerStudioId
  const extension = owner ? retirementExtensionFields(state, talentId, owner).retirementExtension : null
  const prior = career.professionRetirements.length ? latestEmployers(state).get(talentId) : undefined
  const studioName = prior ? state.hollywood?.identities.find(studio => studio.studioId === prior.studioId)?.name : undefined
  const formerEmployer = prior && studioName ? `${studioName} · ${campaignDate(prior.terms.startWeek).label} to ${campaignDate(prior.endedWeek ?? prior.terms.endWeekExclusive).label}` : null
  const workStatus = career.status === 'retired' ? 'Retired from the industry' :
    lifecycle.status === 'retired' ? `Retired from ${professionWork[lifecycle.profession]}` :
    lifecycle.status === 'finishing_commitments' ? 'Finishing existing commitments' : null
  return { lifecycle, career, workStatus, events: events.sort((a,b) => a.week - b.week), extension, formerEmployer, latestFilm: career.professionRetirements.length ? latestStudioFilmCredit(state, talentId) : null }
}
