import { crossoverBackground, engagementEndWeek } from './crossoverTalent.js'
import { CASTING_RESULT_HALF_WIDTH } from './tuning.js'
import type { GameState } from './types.js'

const fields = ['id', 'projectId', 'slot', 'talentId', 'openedWeek', 'outsideThroughWeek', 'status', 'responseWeek', 'auditionWeek', 'endedWeek', 'result']
const statuses = ['checking', 'interested', 'declined', 'unavailable', 'testing', 'tested', 'closed']
const exact = (value: object, keys: string[]) => Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))

export function validateCastingOutreach(state: GameState): void {
  const rows = state.castingOutreach
  if (!Object.hasOwn(state, 'castingOutreach')) return
  function requireFact(ok: unknown, reason: string): asserts ok {
    if (!ok) throw new Error(`validateSaveP18: casting outreach ${reason}`)
  }
  requireFact(Array.isArray(rows) && rows.length > 0, 'must contain recorded contacts')
  const week = state.market.tick
  const date = (value: number | null) => value !== null && Number.isSafeInteger(value) && value >= 0 && value <= week
  const dates = new Map<string, number>()
  const briefs = new Set<string>()
  const assignments: [number, number][] = []
  let lastOpened = -1
  for (const [index, row] of rows.entries()) {
    requireFact(row && typeof row === 'object' && exact(row, fields), 'contact has unexpected fields')
    requireFact(row.id === `outreach-${index + 1}` && statuses.includes(row.status), 'has an invalid identity or status')
    requireFact(['lead', 'antagonist', 'support'].includes(row.slot), 'has an invalid part')
    const person = state.talent.find(candidate => candidate.id === row.talentId)
    requireFact(person && crossoverBackground(person), 'needs a known crossover performer')
    requireFact(state.scriptDevelopment.projects.some(project => project.id === row.projectId), 'needs a known screenplay')
    const brief = JSON.stringify([row.projectId, row.slot, row.talentId])
    requireFact(!briefs.has(brief), 'contains a duplicate invitation')
    briefs.add(brief)
    requireFact(date(row.openedWeek) && row.openedWeek >= lastOpened, 'has invalid invitation chronology')
    lastOpened = row.openedWeek
    if (dates.has(row.talentId)) {
      requireFact(dates.get(row.talentId) === row.outsideThroughWeek, 'changes an existing outside commitment')
    } else {
      requireFact(row.outsideThroughWeek === engagementEndWeek(state.seed, row.talentId, row.openedWeek),
        'has an invalid outside commitment')
      dates.set(row.talentId, row.outsideThroughWeek)
    }
    requireFact(row.responseWeek === null || (date(row.responseWeek) && row.responseWeek === row.openedWeek + 1), 'has an invalid response date')
    requireFact(row.auditionWeek === null || (date(row.auditionWeek) && row.responseWeek !== null &&
      row.auditionWeek >= row.responseWeek && row.auditionWeek > row.outsideThroughWeek), 'has an invalid audition date')
    requireFact(row.endedWeek === null || (date(row.endedWeek) && row.endedWeek >= (row.auditionWeek ?? row.responseWeek ?? row.openedWeek)), 'has an invalid closing date')
    const terminal = row.status === 'closed' || row.status === 'declined' || row.status === 'tested' || row.status === 'unavailable'
    requireFact(terminal === (row.endedWeek !== null), 'has inconsistent closing status')
    requireFact(row.status !== 'checking' || (row.responseWeek === null && row.openedWeek === week), 'contains an overdue enquiry')
    if (row.status === 'interested' || row.status === 'declined' || row.status === 'tested' || row.status === 'testing')
      requireFact(row.responseWeek !== null, 'needs a dated reply')
    if (row.status === 'declined') requireFact(row.endedWeek === row.responseWeek, 'has an invalid refusal date')
    if (row.status === 'testing' || row.status === 'tested') requireFact(row.auditionWeek !== null, 'needs a dated audition')
    if (row.status === 'checking' || row.status === 'interested' || row.status === 'declined') requireFact(row.auditionWeek === null, 'cannot have an audition yet')
    if (row.status === 'testing') requireFact(row.auditionWeek === week, 'contains an overdue self-tape')
    requireFact((row.status === 'tested') === (row.result !== null), 'has inconsistent audition evidence')
    if (row.result !== null) {
      const { estimate, low, high } = row.result
      requireFact(row.auditionWeek !== null && row.endedWeek === row.auditionWeek + 1, 'has an invalid observed week')
      requireFact(exact(row.result, ['talentId', 'estimate', 'low', 'high']) && row.result.talentId === row.talentId &&
        Number.isInteger(estimate) && estimate >= 0 && estimate <= 100 &&
        low === Math.max(0, estimate - CASTING_RESULT_HALF_WIDTH) && high === Math.min(100, estimate + CASTING_RESULT_HALF_WIDTH),
        'has an invalid performance range')
    }
    assignments.push([row.openedWeek, row.responseWeek ?? row.endedWeek ?? week + 1])
    if (row.auditionWeek !== null) assignments.push([row.auditionWeek, row.endedWeek ?? week + 1])
  }
  assignments.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  let through = -1
  for (const [start, end] of assignments) {
    if (start === end) continue
    requireFact(start >= through, 'double-books the casting office')
    through = end
  }
}
