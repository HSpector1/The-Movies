import { gainPractisedSkill } from './development.js'
import { assignmentRefusal } from './careerLifecycle.js'
import { activeContract, assignmentBlockedTalentIds, canAfford } from './employment.js'
import { facilitySlotKey, occupiedResourceSlots } from './occupancy.js'
import { skillLabel } from './scouting.js'
import { roleOVR } from './talentSummary.js'
import { SKILL_ORDER } from './tuning.js'
import type { GameState, LedgerEntry, Talent } from './types.js'

export const TRAINING_WEEKS = 4
export const TRAINING_WEEKLY_COST = 1_000
const ANNUAL_CYCLES = 2
export type TrainingSkill = typeof SKILL_ORDER.acting[number]
export type ActorTrainingDraft = { talentId: string; facilityId: string; skill: TrainingSkill }
export type ActorTrainingAction =
  | ({ kind: 'startActorTraining'; expectedPrice: number } & ActorTrainingDraft)
  | { kind: 'cancelActorTraining'; courseId: string }
export type TrainingResult = {
  actualBefore: number; actualAfter: number; ceiling: number; startingRatings: number[]
  scoutedBefore: number; scoutedAfter: number; ovrBefore: number; ovrAfter: number
}
export type ActorTrainingCourse = ActorTrainingDraft & {
  id: string; ruleset: 'actor-training/v1'; facilityName: string; pricePaid: number
  slot: number; startWeek: number; workedWeeks: number
  status: 'active' | 'completed' | 'cancelled'; endWeek: number | null; result: TrainingResult | null
}

export function trainingAssignment(course: ActorTrainingCourse) {
  return {
    kind: 'training' as const,
    assignmentId: course.id,
    label: skillLabel(course.skill) + ' training · ' + course.facilityName,
    expectedReturnWeek: course.startWeek + TRAINING_WEEKS,
  }
}

export function activeTrainingAssignment(state: GameState, talentId: string) {
  const course = state.actorTraining?.find(row => row.talentId === talentId && row.status === 'active')
  return course ? trainingAssignment(course) : null
}

export function trainingFeeNote(id: string, refund: boolean) {
  return refund ? id + ' · unused actor training weeks refunded' : id + ' · four weeks of acting instruction'
}
function cashEntry(week: number, id: string, amount: number): LedgerEntry {
  return { week, kind: 'actorTraining', amount, note: trainingFeeNote(id, amount > 0) }
}
export function trainingHeldSlots(courses: ActorTrainingCourse[] | undefined) {
  return (courses ?? []).filter(row => row.status === 'active').map(row => facilitySlotKey(row.facilityId, row.slot))
}
export function operationalTrainingStages(state: GameState) {
  const physical = new Set([
    ...state.property.structures.flatMap(body => body.providesFacilityIds ?? []),
    ...state.placement.facilities.filter(row => row.status === 'operational' && !row.installation).map(row => row.facilityId),
  ])
  return state.operations.facilities.filter(site => site.capability === 'soundstage' && physical.has(site.id))
}

export function actorTrainingFacilities(state: GameState) {
  const held = occupiedResourceSlots(state)
  return operationalTrainingStages(state).map(site => {
    const slots = Array.from({ length: site.capacity }, (_, slot) => {
      const rows = held.get(facilitySlotKey(site.id, slot)) ?? []
      const reason = rows.map(row => {
        if (row.owner === 'actorTraining') return (state.talent.find(person => person.id === row.course.talentId)?.name ?? 'An actor') + ' is training here.'
        if (row.owner === 'tvSeason' && row.kind === 'facility') return 'Reserved for television ' + row.block + '.'
        if (row.owner === 'production' && row.slot !== null) return 'Reserved for film ' + row.reservation.phase + '.'
        if (row.owner === 'installation') return 'Installation work occupies this stage.'
        return 'Reserved by ' + row.ownerId + '.'
      }).join(' ')
      return { slot, reason: reason || null }
    })
    return { facilityId: site.id, name: site.name, capacity: site.capacity, freeSlots: slots.filter(slot => slot.reason === null).length, slots }
  })
}

export function actorTrainingPreview(state: GameState, draft: ActorTrainingDraft) {
  const week = state.market.tick
  const throughWeekExclusive = week + TRAINING_WEEKS
  const price = TRAINING_WEEKLY_COST * TRAINING_WEEKS
  const person = state.talent.find(row => row.id === draft.talentId)
  const validSkill = SKILL_ORDER.acting.some(key => key === draft.skill)
  const stage = actorTrainingFacilities(state).find(row => row.facilityId === draft.facilityId)
  const slot = stage?.slots.find(row => row.reason === null)?.slot ?? null
  const affordability = canAfford(state, price)
  const contract = activeContract(state, draft.talentId, week)
  const inYear = (state.actorTraining ?? []).filter(row => row.talentId === draft.talentId &&
    row.startWeek > week - 52 && (row.status !== 'cancelled' || row.workedWeeks > 0))
  function refusal() {
    if (state.studioClosure.closures.some(row => row.studioId === state.hollywood?.playerStudioId)) return 'The studio has closed.'
    if (state.founding) return 'Finish founding the studio before booking instruction.'
    if (!person || person.role !== 'actor' || person.age < 18) return 'Choose an adult actor employed by this studio.'
    if (!validSkill) return 'Choose one of the six acting skills.'
    if (!contract || contract.endWeekExclusive < throughWeekExclusive) return 'The actor needs a studio contract covering all four training weeks.'
    const retirement = assignmentRefusal(state, person.id, week, 'actor', throughWeekExclusive)
    if (retirement) return retirement
    if (assignmentBlockedTalentIds(state, week, throughWeekExclusive).has(person.id)) return 'The actor is already committed to other work during the course.'
    if (inYear.length >= ANNUAL_CYCLES) return 'This actor has used both training cycles in the last 52 weeks.'
    if (!stage) return 'Select a working soundstage on the studio lot.'
    if (slot === null) return stage.slots.map(row => row.reason).filter(Boolean).join(' ') || 'No stage slot is available.'
    return affordability.ok ? null : affordability.reason
  }
  return {
    ...draft, startWeek: week, throughWeekExclusive, durationWeeks: TRAINING_WEEKS, weeklyCost: TRAINING_WEEKLY_COST,
    price, slot, facilityName: stage?.name ?? null, minimumGain: 0, maximumGain: 2, capacity: stage?.capacity ?? 0, freeSlots: stage?.freeSlots ?? 0, currentRating: validSkill && person?.skills.acting[draft.skill] ? Math.round(person.skills.acting[draft.skill]!.perceived) : null,
    focusLabel: validSkill ? skillLabel(draft.skill) : 'Unknown acting skill', refusal: refusal()
  }
}

export function actorTrainingCourses(state: GameState) {
  return (state.actorTraining ?? []).map(row => ({
    courseId: row.id, talentId: row.talentId, slot: row.slot, facilityId: row.facilityId, facilityName: row.facilityName, pricePaid: row.pricePaid, skill: row.skill, skillLabel: skillLabel(row.skill),
    status: row.status, startWeek: row.startWeek, endWeek: row.endWeek, throughWeekExclusive: row.startWeek + TRAINING_WEEKS,
    workedWeeks: row.workedWeeks, activeRefund: row.status === 'active' ? (TRAINING_WEEKS - row.workedWeeks) * TRAINING_WEEKLY_COST : 0,
    refundPaid: row.status === 'cancelled' ? (TRAINING_WEEKS - row.workedWeeks) * TRAINING_WEEKLY_COST : 0,
    scoutedBefore: row.result?.scoutedBefore ?? null, scoutedAfter: row.result?.scoutedAfter ?? null,
    ovrBefore: row.result?.ovrBefore ?? null, ovrAfter: row.result?.ovrAfter ?? null,
  }))
}

export function actorTrainingBoard(state: GameState) {
  return {
    facilities: actorTrainingFacilities(state),
    actors: state.talent.filter(person => person.age >= 18 && person.role === 'actor' && activeContract(state, person.id)).map(person => ({
      talentId: person.id, name: person.name, skills: SKILL_ORDER.acting.map(skill => ({ key: skill, label: skillLabel(skill), rating: Math.round(person.skills.acting[skill]!.perceived) })),
    })),
    courses: actorTrainingCourses(state),
  }
}

export function startActorTraining(state: GameState, action: Extract<ActorTrainingAction, { kind: 'startActorTraining' }>): GameState {
  const { talentId, facilityId, skill } = action
  const preview = actorTrainingPreview(state, { talentId, facilityId, skill })
  if (action.expectedPrice !== preview.price) throw new Error('The actor training quote has changed.')
  if (preview.refusal || preview.slot === null || !preview.facilityName) throw new Error(preview.refusal ?? 'No training slot remains.')
  const rows = state.actorTraining ?? []
  const course: ActorTrainingCourse = {
    id: 'actor-course-' + (rows.length + 1), talentId, facilityId, skill, slot: preview.slot,
    ruleset: 'actor-training/v1', facilityName: preview.facilityName, pricePaid: preview.price,
    startWeek: state.market.tick, workedWeeks: 0, status: 'active', endWeek: null, result: null
  }
  return {
    ...state, actorTraining: [...rows, course], studio: { ...state.studio, cash: state.studio.cash - preview.price },
    ledger: [...state.ledger, cashEntry(state.market.tick, course.id, -preview.price)]
  }
}

export function cancelActorTraining(state: GameState, id: string): GameState {
  const row = state.actorTraining?.find(course => course.id === id)
  if (!row || row.status !== 'active') throw new Error('Only an active actor training course can be cancelled.')
  const refund = (TRAINING_WEEKS - row.workedWeeks) * TRAINING_WEEKLY_COST
  return {
    ...state, actorTraining: state.actorTraining!.map(course => course === row ? { ...row, status: 'cancelled', endWeek: state.market.tick } : course),
    studio: { ...state.studio, cash: state.studio.cash + refund }, ledger: [...state.ledger, cashEntry(state.market.tick, id, refund)]
  }
}

export function trainingLearning(person: Pick<Talent, 'devRate' | 'workEthic'>) {
  return Math.min(2, Math.round(person.devRate.acting * (0.75 + person.workEthic / 198)))
}

function complete(person: Talent, skill: TrainingSkill) {
  const before = person.skills.acting[skill]!
  const ceiling = person.ceilings.acting[skill]!
  const { actual, perceived } = gainPractisedSkill(before, ceiling, trainingLearning(person))
  const startingRatings = SKILL_ORDER.acting.map(key => person.skills.acting[key]!.perceived)
  const updated = { ...person, skills: { ...person.skills, acting: { ...person.skills.acting, [skill]: { actual, perceived } } } }
  const result = {
    actualBefore: before.actual, actualAfter: actual, ceiling, startingRatings, scoutedBefore: before.perceived, scoutedAfter: perceived,
    ovrBefore: roleOVR(person, 'acting'), ovrAfter: roleOVR(updated, 'acting')
  }
  return { updated, result }
}

/** Called once at the boundary after the stage spent the week reserved and other earned work settled. */
export function advanceActorTraining(state: GameState): GameState {
  if (!state.actorTraining?.some(course => course.status === 'active')) return state
  const people = new Map(state.talent.map(person => [person.id, person]))
  const courses = state.actorTraining.map((course): ActorTrainingCourse => {
    if (course.status !== 'active') return course
    if (course.startWeek + course.workedWeeks + 1 !== state.market.tick) throw new Error('Actor training week out of sequence.')
    const workedWeeks = course.workedWeeks + 1
    if (workedWeeks < TRAINING_WEEKS) return { ...course, workedWeeks }
    const person = people.get(course.talentId)
    if (!person) throw new Error('The enrolled actor has no personnel record.')
    const { updated, result } = complete(person, course.skill)
    people.set(person.id, updated)
    return { ...course, workedWeeks, status: 'completed', endWeek: state.market.tick, result }
  })
  return { ...state, actorTraining: courses, talent: state.talent.map(person => people.get(person.id)!) }
}
