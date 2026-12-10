import { cameoRetained } from './cameo.js'
import { nominalShootingWeeks } from './cameoBooking.js'
import { namedPartFeeNote } from './namedParts.js'
import { professionAtWeekIfKnown } from './professionTransitions.js'
import type { GameState } from './types.js'

const keys = (value: unknown, fields: string) => value !== null && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).sort().join(',') === fields.split(' ').sort().join(',')
const whole = (value: number) => Number.isSafeInteger(value) && value >= 0
function check(value: unknown, rule: string): asserts value {
  if (!value) throw new Error('Named screenplay part: ' + rule)
}

export function validateNamedParts(state: GameState) {
  const fees = state.ledger.filter(row => row.note?.startsWith('Named character '))
  if (!Object.hasOwn(state, 'namedParts')) { check(!fees.length, 'unmatched engagement or refund'); return }
  check(state.hollywood && state.founding === null && Array.isArray(state.namedParts) && state.namedParts.length, 'history must name an operating founded studio')
  const projects = new Set<string>(), productions = new Set<string>(), actorWeeks = new Set<string>()
  for (const part of state.namedParts) {
    check(keys(part, 'projectId characterId characterName authoredWeek decision bookings'), 'unexpected script record')
    const project = state.scriptDevelopment.projects.find(row => row.id === part.projectId)
    check(project && !projects.has(part.projectId) && part.characterId === `character-${part.projectId}-small`, 'invalid project or character identity')
    projects.add(part.projectId)
    check(typeof part.characterName === 'string' && part.characterName.length > 0 && part.characterName.length <= 64 &&
      part.characterName.trim() === part.characterName &&
      !/[\u0000-\u001f\u007f]/u.test(part.characterName), 'invalid character name')
    check(whole(part.authoredWeek) && part.authoredWeek >= project.commissionedWeek && part.authoredWeek <= state.market.tick &&
      Array.isArray(part.bookings), 'invalid authoring date or booking history')
    const choice = part.decision
    if (choice !== null) {
      if (choice.kind === 'omit') check(keys(choice, 'kind'), 'an omitted character cannot have a performer or fee')
      else check(keys(choice, 'kind talentId fee workWeek') && choice.kind === 'cast' && state.talent.some(person => person.id === choice.talentId) && whole(choice.fee) && choice.fee > 0 && whole(choice.workWeek) && choice.workWeek > part.authoredWeek, 'invalid cast selection')
    }
    for (const booking of part.bookings) {
      check(keys(booking, 'productionId talentId workWeek fee bookedWeek status cancelledWeek reason credit'), 'unexpected booking record')
      check(!productions.has(booking.productionId) && whole(booking.fee) && booking.fee > 0 && whole(booking.bookedWeek) &&
        booking.bookedWeek >= part.authoredWeek && booking.bookedWeek <= state.market.tick &&
        booking.workWeek === nominalShootingWeeks(booking.bookedWeek)[0], 'invalid booking identity, week or fee')
      productions.add(booking.productionId)
      const actor = state.talent.find(person => person.id === booking.talentId)
      check(actor, 'missing performer')
      const employment = state.hollywood.employment.find(row =>
        row.studioId === state.hollywood!.playerStudioId && row.terms.talentId === actor.id &&
        row.terms.startWeek <= booking.bookedWeek && row.terms.endWeekExclusive > booking.workWeek &&
        (row.endedWeek === null || row.endedWeek >= booking.bookedWeek))
      check(employment, 'performer was not contracted through the planned shoot')
      if (booking.status === 'performed') {
        check(employment.endedWeek === null || employment.endedWeek > booking.workWeek, 'employment ended before the booked work')
      }
      const role = professionAtWeekIfKnown(state, actor.id, booking.bookedWeek)
      check(!role || role === 'actor', 'performer was not an actor when booked')
      const film = state.studio.releasedFilms.find(f => f.productionId === booking.productionId)
      const live = state.studio.activeProductions.find(p => p.id === booking.productionId)
      check(state.ledger.some(row => row.kind === 'production' && row.productionId === booking.productionId &&
        row.week === booking.bookedWeek) && (!live || live.conceptId === project.conceptId) &&
        (!film || film.conceptId === project.conceptId), 'picture does not match its screenplay and start week')
      const company = live?.participants ?? film?.participants
      if (company) check(![company.writer, company.director, ...Object.values(company.cast), ...company.craft].some(person => person.talentId === booking.talentId), 'the same actor already holds another credit on this film')
      const takeFee = (refund: boolean) => {
        const index = fees.findIndex(row => row.kind === 'freelancerFee' && row.note === namedPartFeeNote(booking.productionId, part.characterId, refund) && row.talentId === booking.talentId && row.productionId === booking.productionId && row.week === (refund ? booking.cancelledWeek : booking.bookedWeek) && row.amount === (refund ? booking.fee - cameoRetained(booking.fee) : -booking.fee))
        check(index >= 0, 'missing or mismatched engagement or refund'); fees.splice(index, 1)
      }
      takeFee(false)
      if (booking.status === 'cancelled') {
        check(booking.cancelledWeek !== null && whole(booking.cancelledWeek) && booking.cancelledWeek >= booking.bookedWeek &&
          booking.cancelledWeek <= state.market.tick && booking.cancelledWeek <= booking.workWeek &&
          typeof booking.reason === 'string' && booking.reason.length > 0 && booking.credit === null, 'invalid cancellation')
        takeFee(true)
        continue
      }
      const time = booking.talentId + ':' + booking.workWeek
      check(!actorWeeks.has(time) && !state.cameos?.bookings.some(other => other.status !== 'cancelled' &&
        other.talentId === actor.id && (other.workWeek === booking.workWeek || other.productionId === booking.productionId)) &&
        !state.backgroundCalls?.some(other => other.status !== 'cancelled' && other.talentId === actor.id &&
        (other.week === booking.workWeek || other.productionId === booking.productionId)), 'performer has overlapping appearances')
      actorWeeks.add(time)
      check(booking.reason === null && booking.cancelledWeek === null, 'unearned cancellation')
      if (booking.status === 'booked') check(live && booking.workWeek >= state.market.tick && booking.credit === null, 'invalid future call')
      else {
        check(booking.status === 'performed' && booking.workWeek < state.market.tick && (!!film === !!booking.credit), 'actual work, release and credit disagree')
        check(state.firstTakes.some(take => take.productionId === booking.productionId &&
          (take.week === booking.workWeek || take.week === booking.workWeek + 1)), 'performed booking has no corresponding photography receipt')
      }
      const credit = booking.credit
      if (credit) {
        check(keys(credit, 'projectId characterId characterName productionId filmTitle talentId talentName workWeek releaseWeek fee actingBefore actingAfter') &&
          credit.projectId === part.projectId && credit.characterId === part.characterId &&
          credit.characterName === part.characterName && credit.talentId === actor.id && credit.talentName === actor.name &&
          credit.productionId === booking.productionId && credit.fee === booking.fee && credit.workWeek === booking.workWeek &&
          credit.releaseWeek === film?.releaseTick && credit.releaseWeek > credit.workWeek &&
          credit.filmTitle === state.concepts.find(c => c.id === project.conceptId)?.title, 'released credit has the wrong character, performer, picture or dates')
        check([credit.actingBefore, credit.actingAfter].every(v => Number.isFinite(v) && v >= 1 && v <= 99) &&
          credit.actingAfter >= credit.actingBefore, 'invalid measured acting result')
      }
    }
    if (project.status === 'produced' || project.status === 'inProduction') {
      const latest = part.bookings.find(row => row.productionId === project.productionId)
      check(choice && (choice.kind === 'omit' ? !latest : latest && latest.fee === choice.fee &&
        latest.workWeek === choice.workWeek &&
        latest.talentId === choice.talentId), 'locked package differs from its approved decision')
    }
  }
  check(fees.length === 0, 'orphaned engagement or cancellation refund')
}
