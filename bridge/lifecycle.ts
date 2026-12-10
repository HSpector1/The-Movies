// C.2-RM: public retirement facts only; no intent prediction or game-state writes.
import { latestStudioFilmCredit } from '../src/core/alumniCredits.ts'
import { ageAt, anchorOf, nextBirthdayWeek } from '../src/core/aging.ts'
import { campaignDate } from '../src/core/calendar.ts'
import { latestCompletedRetirement, retirementRecordFor, retirementWindow } from '../src/core/careerLifecycle.ts'
import { recentCareerEvents } from '../src/core/studioCalendar.ts'
import type { GameState, Talent, TalentProvenanceRow } from '../src/core/types.ts'
import type { IndustryEmployment } from '../src/core/hollywoodTypes.ts'
import type { BridgePersonAlumni, BridgePersonCareer, BridgePersonLifecycle, BridgeMarketAttentionRowSnapshot } from './schema/bridge-schema.ts'

/** Completed professions and final industry departure are distinct public facts. */
export function personCareer(state: GameState, person: Talent): BridgePersonCareer {
  const root = state.careerLifecycle
  const current = retirementRecordFor(state, person.id)
  const final = root.industryRetirements.find(row => row.personId === person.id)
  const change = root.professionChanges.find(row => row.personId === person.id)
  const evaluation = change ? root.transitionEvaluations.find(row => row.id === change.evaluationId) : undefined
  const status = final ? 'retired' : current?.status !== 'retired' ? 'working'
    : person.role === 'actor' && state.hollywood !== null
      && root.transitionDue.some(row => row.personId === person.id && row.week > state.market.tick)
      ? 'awaitingTransition' : 'pendingReconciliation'
  const line = status === 'working' ? `Working in ${person.role}.`
    : status === 'awaitingTransition' ? 'Retired from acting; a possible next profession is awaiting review.'
      : status === 'pendingReconciliation' ? 'Profession retirement is recorded; industry departure has not yet been determined.'
        : `Retired from the industry in Week ${final!.week}.`
  const anchor = root.professionAnchors.find(row => row.personId === person.id)
  return {
    status, line,
    recordingNotice: anchor?.kind === 'existing' && root.transitionBoundaryWeek > 0
      ? `Profession changes and industry departure are recorded prospectively from Week ${root.transitionBoundaryWeek}; earlier decisions are not reconstructed.` : null,
    professionRetirements: root.records
      .filter(row => row.personId === person.id && row.status === 'retired' && row.retiredWeek !== null)
      .sort((a, b) => a.retiredWeek! - b.retiredWeek! || (a.profession < b.profession ? -1 : a.profession > b.profession ? 1 : 0))
      .map(row => ({ profession: row.profession, announcedWeek: row.announcedWeek, effectiveWeek: row.effectiveWeek,
        retiredWeek: row.retiredWeek!, retiredLabel: campaignDate(row.retiredWeek!).label, extensionUsed: row.extensionUsed })),
    lastChange: change ? {
      fromProfession: change.from, toProfession: change.to, week: change.week, dateLabel: campaignDate(change.week).label,
      reason: evaluation?.reason === 'onlyEligibleTarget' ? `Chose ${change.to} as the eligible next profession.`
        : evaluation?.reason === 'strongerPublicTuple' ? `Chose ${change.to} on the stronger public professional record.`
          : `Recorded a change from acting to ${change.to}.`,
    } : null,
    industryRetiredWeek: final?.week ?? null,
    industryRetiredLabel: final ? campaignDate(final.week).label : null,
  }
}

const provenanceByRows = new WeakMap<readonly TalentProvenanceRow[], ReadonlyMap<string, TalentProvenanceRow>>()

export function personLifecycle(state: GameState, person: Talent): BridgePersonLifecycle {
  const rows = state.talentProvenance.rows
  let indexed = provenanceByRows.get(rows)
  if (!indexed) {
    indexed = new Map(rows.map(row => [row.personId, row]))
    provenanceByRows.set(rows, indexed)
  }
  const provenance = indexed.get(person.id)
  const record = retirementRecordFor(state, person.id)
  const profession = record?.profession ?? person.role
  const window = retirementWindow(profession)!
  const status = record?.status ?? 'active'
  const line = status === 'retired' ? `Retired from ${profession} in Week ${record!.retiredWeek}.`
    : status === 'finishing_commitments' ? `Finishing existing commitments before retiring from ${profession}; no new work or contract may attach. Final completion is not yet known.`
      : status === 'announced' ? `Retirement from ${profession} announced; recorded boundary Week ${record!.effectiveWeek}. Existing obligations may finish afterward.`
        : `Active in ${profession}; no retirement announcement recorded.`
  // Only a crossing after entry or migration is a recorded birthday. An opening age
  // alone says nothing about the date of the last birthday or the person's birth date.
  const anchor = provenance ? anchorOf(provenance) : null
  const age = provenance ? ageAt(provenance, state.market.tick) : null
  const birthday = provenance && anchor && age !== null && age === Math.floor(person.age) && age > Math.floor(anchor.age)
    ? `Turned ${age} in ${campaignDate(nextBirthdayWeek(provenance, age - 1)).label}. `
    : provenance?.kind === 'legacy_age_anchor' ? 'Earlier birthdays were not recorded. ' : ''
  const planningLine = birthday + `Retirement eligibility starts at age ${window.start}; age ${window.hard} is the announcement boundary, not automatic removal.`
    + (status === 'announced' && profession === 'writer' ? ' A currently contracted writer may begin writing and finish it after the recorded boundary.' : '')
  return {
    status, profession, eligibleAge: window.start, hardAge: window.hard, eligible: person.age >= window.start,
    line, planningLine, announcedWeek: record?.announcedWeek ?? null, effectiveWeek: record?.effectiveWeek ?? null,
    finishingFromWeek: record?.finishingFromWeek ?? null, retiredWeek: record?.retiredWeek ?? null,
    announcedLabel: record ? campaignDate(record.announcedWeek).label : null,
    effectiveLabel: record ? campaignDate(record.effectiveWeek).label : null,
    retiredLabel: record?.retiredWeek == null ? null : campaignDate(record.retiredWeek).label,
    extensionUsed: record?.extensionUsed ?? null, extendedFromWeek: record?.extendedFromWeek ?? null,
  }
}

/** One history pass per People projection; later ordinals break equal end dates. */
export function latestEmployers(state: GameState): ReadonlyMap<string, IndustryEmployment> {
  const result = new Map<string, IndustryEmployment>()
  for (const row of state.hollywood?.employment ?? []) {
    // An actor may return as a director. A current contract's future end cannot
    // be used to date their former employer.
    if ((row.endedWeek ?? row.terms.endWeekExclusive) > state.market.tick) continue
    const prior = result.get(row.terms.talentId)
    if (prior === undefined || (row.endedWeek ?? row.terms.endWeekExclusive) >= (prior.endedWeek ?? prior.terms.endWeekExclusive)) result.set(row.terms.talentId, row)
  }
  return result
}

export function personAlumni(state: GameState, person: Talent, campaignCredits: number, authoredCredits: number, uncapturedFilms: number, last: IndustryEmployment | undefined): BridgePersonAlumni | null {
  const record = latestCompletedRetirement(state, person.id)
  if (record?.status !== 'retired' || record.retiredWeek === null) return null
  return {
    profession: record.profession, retiredWeek: record.retiredWeek, retiredLabel: campaignDate(record.retiredWeek).label,
    extensionUsed: record.extensionUsed, recordedCredits: campaignCredits + authoredCredits, authoredCredits, campaignCredits, uncapturedFilms,
    creditBasis: ['Recorded credits count each credited role on a released picture, including separately recorded authored starting credits.', latestStudioFilmCredit(state, person.id)].filter(Boolean).join(' '),
    recordingNotice: uncapturedFilms > 0 ? `${uncapturedFilms} earlier player films have no captured participants; this global recording gap cannot be assigned to a particular person.` : null,
    honorsNotice: 'Honors are not recorded.',
    lastEmployer: last ? { studioId: last.studioId, studioName: state.hollywood!.identities.find(s => s.studioId === last.studioId)!.name,
      fromWeek: last.terms.startWeek, toWeek: last.endedWeek ?? last.terms.endWeekExclusive } : null,
    filmographyRef: { view: 'person', targetId: person.id }, employmentRef: { view: 'employment', targetId: person.id },
  }
}

/** Presentation news retention only; never an automatic advance stop. */
export function retirementAttentionRows(state: GameState, week = state.market.tick): BridgeMarketAttentionRowSnapshot[] {
  const rows: { row: BridgeMarketAttentionRowSnapshot; order: number; week: number }[] = []
  for (const record of state.careerLifecycle?.records ?? []) {
    if (record.status === 'finishing_commitments') rows.push({ order: 0, week: record.finishingFromWeek!, row: {
      cause: 'finishingCommitments', talentId: record.personId, reason: `Finishing existing ${record.profession} commitments before retirement; final completion is not yet known.` } })
    if (record.status !== 'retired' && week >= record.announcedWeek && week - record.announcedWeek < 13) rows.push({ order: 1, week: record.announcedWeek, row: {
      cause: 'retirementAnnounced', talentId: record.personId, reason: `Retirement from ${record.profession} announced in Week ${record.announcedWeek}; recorded boundary Week ${record.effectiveWeek}.` } })
  }
  for (const event of recentCareerEvents(state, week)) rows.push({
    order: event.kind === 'professionChanged' ? 2 : 3, week: event.week,
    row: { cause: event.kind, talentId: event.talentId, reason: event.line },
  })
  return rows.sort((a, b) => a.order - b.order || a.week - b.week || (a.row.talentId < b.row.talentId ? -1 : a.row.talentId > b.row.talentId ? 1 : 0)).map(item => item.row)
}
