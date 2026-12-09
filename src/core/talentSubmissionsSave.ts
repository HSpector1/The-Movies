import { ageAt } from './aging.js'
import { professionAtWeekIfKnown } from './professionTransitions.js'
import { prospectArrivalWeeks } from './scouting.js'
import type { CastSlot, GameState } from './types.js'

const keys = (value: unknown, expected: string[]) => value !== null && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === expected.length && expected.every(key => Object.hasOwn(value, key))
const slots: CastSlot[] = ['lead', 'antagonist', 'support']

export function validateTalentSubmissions(state: GameState): void {
  if (!Object.hasOwn(state, 'talentSubmissions')) return
  function requireFact(value: unknown, reason: string): asserts value {
    if (!value) throw new Error('validateSaveP18: talent submissions ' + reason)
  }
  const root = state.talentSubmissions
  requireFact(root && keys(root, ['submissions', 'requests']) && Array.isArray(root.submissions) && Array.isArray(root.requests) &&
    root.submissions.length + root.requests.length > 0 && !!state.hollywood, 'need a recorded arrival or request')
  const date = (week: unknown): week is number => Number.isSafeInteger(week) && Number(week) >= 0 && Number(week) <= state.market.tick
  const grade = (rating: unknown) => Number.isSafeInteger(rating) && Number(rating) >= 0 && Number(rating) <= 100
  const dates = prospectArrivalWeeks(state)
  const people = new Set<string>()
  const classes = new Set<number>()
  const matched = new Set<string>()
  const briefs = new Set<string>()
  const recommendedIds = new Set<string>()
  const occupied = new Set<number>()
  for (const contact of state.castingOutreach ?? []) {
    occupied.add(contact.openedWeek)
    if (contact.auditionWeek !== null) occupied.add(contact.auditionWeek)
  }
  let previousWeek = -1
  for (const row of root.requests) {
    requireFact(keys(row, ['projectId', 'slot', 'requestedWeek', 'completedWeek', 'status', 'submissionId']) && slots.includes(row.slot),
      'request has invalid fields or role')
    const project = state.scriptDevelopment.projects.find(script => script.id === row.projectId)
    requireFact(project && project.commissionedWeek <= row.requestedWeek && date(row.requestedWeek) && row.requestedWeek > previousWeek,
      'request needs a known screenplay and a consecutive office assignment')
    const brief = JSON.stringify([row.projectId, row.slot])
    requireFact(!briefs.has(brief) && !occupied.has(row.requestedWeek), 'duplicate or conflicting recommendation request')
    previousWeek = row.requestedWeek
    briefs.add(brief)
    requireFact(['searching', 'recommended', 'unavailable', 'noMatch'].includes(row.status), 'invalid search status')
    if (row.status === 'searching') {
      requireFact(row.completedWeek === null && row.requestedWeek === state.market.tick && row.submissionId === null, 'overdue or resolved pending search')
    } else {
      requireFact(date(row.completedWeek) && row.completedWeek === row.requestedWeek + 1, 'invalid recommendation receipt date')
      requireFact(row.status === 'recommended' ? typeof row.submissionId === 'string' : row.submissionId === null,
        'completed recommendation has the wrong applicant link')
      if (row.submissionId !== null) {
        requireFact(!recommendedIds.has(row.submissionId), 'two requests claim the same submission')
        recommendedIds.add(row.submissionId)
      }
    }
  }
  previousWeek = -1
  for (const row of root.submissions) {
    requireFact(keys(row, ['id', 'talentId', 'source', 'receivedWeek', 'projectId', 'slot', 'genre', 'fit', 'genreRating', 'dismissedWeek']) &&
      row.id === 'submission-' + row.talentId && !people.has(row.talentId) && date(row.receivedWeek) && row.receivedWeek >= previousWeek,
      'invalid or duplicate applicant identity or date')
    const person = state.talent.find(p => p.id === row.talentId)
    const origin = state.talentProvenance.rows.find(p => p.personId === row.talentId)
    requireFact(person && origin && (origin.kind !== 'authored_exact_week' || row.receivedWeek >= origin.entryWeek) &&
      ageAt(origin, row.receivedWeek) >= 18 && (professionAtWeekIfKnown(state, row.talentId, row.receivedWeek) ?? person.role) === 'actor',
      'applicant must have been an adult actor')
    people.add(row.talentId)
    previousWeek = row.receivedWeek
    requireFact(row.dismissedWeek === null || (date(row.dismissedWeek) && row.dismissedWeek >= row.receivedWeek), 'invalid dismissal date')
    if (row.source === 'performer') {
      const match = /^intake-(\d+)-(comedy|drama|wrestling|football|music|stage)$/.exec(row.talentId)
      const year = Number(match?.[1])
      requireFact(match && !classes.has(year) && dates.get(row.talentId) === row.receivedWeek - 1 &&
        row.projectId === null && row.slot === null && row.genre === null && row.fit === null && row.genreRating === null,
        'performer submission needs one real new intake and general interest')
      classes.add(year)
    } else {
      const request = root.requests.find(r => r.submissionId === row.id)
      const project = state.scriptDevelopment.projects.find(p => p.id === row.projectId)
      const concept = state.concepts.find(c => c.id === project?.conceptId)
      requireFact(row.source === 'representative' && request?.status === 'recommended' && request.completedWeek === row.receivedWeek &&
        request.projectId === row.projectId && request.slot === row.slot && concept && row.genre === concept.genre && grade(row.fit) && grade(row.genreRating),
        'recommendation needs its completed brief and dated scouting grades')
      matched.add(row.id)
    }
  }
  requireFact(root.requests.every(row => row.submissionId === null || matched.has(row.submissionId)), 'request links to an unknown applicant')
}
