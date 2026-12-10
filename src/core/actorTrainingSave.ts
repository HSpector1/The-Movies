import { ageAt } from './aging.js'
import { TRAINING_WEEKS, TRAINING_WEEKLY_COST, operationalTrainingStages, trainingFeeNote, trainingLearning } from './actorTraining.js'
import { gainPractisedSkill } from './development.js'
import { ovrCore } from './talentSummary.js'
import { activeContract, assignmentBlockedTalentIds } from './employment.js'
import { facilitySlotKey, occupiedResourceSlots } from './occupancy.js'
import { SKILL_ORDER } from './tuning.js'
import type { GameState } from './types.js'

const keys = (value: unknown, names: string[]) => value !== null && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === names.length && names.every(name => Object.hasOwn(value, name))
function requireTraining(value: unknown, reason: string): asserts value {
  if (!value) throw new Error('Invalid actor training: ' + reason)
}
const date = (value: number) => Number.isSafeInteger(value) && value >= 0
const rating = (value: number) => Number.isFinite(value) && value >= 1 && value <= 99

export function validateActorTraining(state: GameState) {
  const rows = state.actorTraining
  const money = state.ledger.filter(row => row.kind === 'actorTraining')
  if (!Object.hasOwn(state, 'actorTraining')) {
    requireTraining(!money.length, 'tuition or refund without a course')
    return
  }
  requireTraining(Array.isArray(rows) && rows.length, 'course history must be non-empty')
  const payments = new Map(money.map(row => [row.note, row]))
  requireTraining(payments.size === money.length, 'duplicate payment')
  const otherWork = occupiedResourceSlots(state)
  const stages = new Map(operationalTrainingStages(state).map(site => [site.id, site]))
  const peopleById = new Map(state.talent.map(person => [person.id, person]))
  const provenanceById = new Map(state.talentProvenance.rows.map(row => [row.personId, row]))
  const talentEnds = new Map<string, number>()
  const slotEnds = new Map<string, number>()
  const startsByPerson = new Map<string, number[]>()
  const otherAssignments = { ...state, actorTraining: [] }
  const price = TRAINING_WEEKLY_COST * TRAINING_WEEKS
  const match = (id: string, week: number, amount: number) => {
    const note = trainingFeeNote(id, amount > 0)
    const row = payments.get(note)
    requireTraining(row && row.week === week && row.amount === amount, 'wrong or missing tuition payment')
    payments.delete(note)
  }
  for (const [index, course] of rows.entries()) {
    requireTraining(keys(course, ['id', 'ruleset', 'facilityName', 'pricePaid', 'talentId', 'facilityId', 'skill', 'slot', 'startWeek', 'workedWeeks', 'status', 'endWeek', 'result']) &&
      course.id === 'actor-course-' + (index + 1) && course.ruleset === 'actor-training/v1' && course.pricePaid === price &&
      typeof course.facilityId === 'string' && course.facilityId.length && typeof course.facilityName === 'string' && course.facilityName.trim() &&
      date(course.slot) && date(course.startWeek) && course.startWeek <= state.market.tick && date(course.workedWeeks) &&
      course.workedWeeks <= TRAINING_WEEKS && SKILL_ORDER.acting.includes(course.skill), 'invalid course identity, dates, stage or skill')
    const people = peopleById.get(course.talentId)
    const provenance = provenanceById.get(course.talentId)
    requireTraining(people && provenance && ageAt(provenance, course.startWeek) >= 18, 'course needs an adult participant')
    requireTraining(!index || rows[index - 1]!.startWeek <= course.startWeek, 'course order is not chronological')
    const starts = (startsByPerson.get(course.talentId) ?? []).filter(week => week > course.startWeek - 52)
    requireTraining(starts.length < 2, 'annual training limit exceeded')
    if (course.status !== 'cancelled' || course.workedWeeks > 0) starts.push(course.startWeek)
    startsByPerson.set(course.talentId, starts)
    const key = facilitySlotKey(course.facilityId, course.slot)
    requireTraining((talentEnds.get(course.talentId) ?? 0) <= course.startWeek && (slotEnds.get(key) ?? 0) <= course.startWeek,
      'overlapping participant or stage slot')
    const end = course.endWeek ?? Infinity
    talentEnds.set(course.talentId, end)
    slotEnds.set(key, end)
    match(course.id, course.startWeek, -price)
    if (course.status === 'active') {
      const contract = activeContract(state, course.talentId)
      const stage = stages.get(course.facilityId)
      requireTraining(people.role === 'actor' && contract && contract.startWeek <= course.startWeek &&
        contract.endWeekExclusive >= course.startWeek + TRAINING_WEEKS &&
        !assignmentBlockedTalentIds(otherAssignments, state.market.tick, course.startWeek + TRAINING_WEEKS).has(course.talentId) && stage && course.slot < stage.capacity &&
        !otherWork.get(facilitySlotKey(course.facilityId, course.slot))?.some(claim => claim.owner !== 'actorTraining') && !state.studioClosure.closures.some(row => row.studioId === state.hollywood?.playerStudioId),
        'active course lacks actor, contract or stage slot')
      requireTraining(course.result === null && course.endWeek === null && course.workedWeeks < TRAINING_WEEKS &&
        course.startWeek + course.workedWeeks === state.market.tick, 'active progress disagrees with calendar')
      continue
    }
    requireTraining(course.endWeek === course.startWeek + course.workedWeeks && course.endWeek <= state.market.tick, 'invalid end week')
    if (course.status === 'cancelled') {
      requireTraining(course.result === null && course.workedWeeks < TRAINING_WEEKS, 'cancelled course claimed completion')
      match(course.id, course.endWeek, (TRAINING_WEEKS - course.workedWeeks) * TRAINING_WEEKLY_COST)
      continue
    }
    const r = course.result
    requireTraining(course.status === 'completed' && course.workedWeeks === TRAINING_WEEKS && r &&
      keys(r, ['actualBefore', 'actualAfter', 'ceiling', 'startingRatings', 'scoutedBefore', 'scoutedAfter', 'ovrBefore', 'ovrAfter']) &&
      [r.actualBefore, r.actualAfter, r.ceiling, r.scoutedBefore, r.scoutedAfter, r.ovrBefore, r.ovrAfter].every(rating) &&
      Array.isArray(r.startingRatings) && r.startingRatings.length === SKILL_ORDER.acting.length && r.startingRatings.every(rating),
      'invalid completion record')
    const skillIndex = SKILL_ORDER.acting.indexOf(course.skill)
    const predicted = gainPractisedSkill({ actual: r.actualBefore, perceived: r.scoutedBefore }, r.ceiling, trainingLearning(people))
    const finalRatings = [...r.startingRatings]
    finalRatings[skillIndex] = r.scoutedAfter
    requireTraining(r.ceiling === people.ceilings.acting[course.skill] && predicted.actual === r.actualAfter && predicted.perceived === r.scoutedAfter &&
      r.startingRatings[skillIndex] === r.scoutedBefore && ovrCore(r.startingRatings, 'acting') === r.ovrBefore &&
      ovrCore(finalRatings, 'acting') === r.ovrAfter, 'impossible craft or scouting change')
  }
  requireTraining(!payments.size, 'unmatched course payment')
}
