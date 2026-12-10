import { appearanceWorked } from './backgroundCalls.js'
import { cameoFee, cameoRetained } from './cameo.js'
import { nominalShootingWeeks } from './cameoBooking.js'
import { assignmentRefusal } from './careerLifecycle.js'
import { outsideWorkConflict } from './crossoverTalent.js'
import { developTalent } from './development.js'
import { activeContract, assignmentBlockedTalentIds, canAfford } from './employment.js'
import { isOperatingStudio } from './operatingState.js'
import { greenlightRightsRefusal } from './rights.js'
import type { ReleaseGrowthRecord } from './releaseCareers.js'
import { stream } from './rng.js'
import { roleOVR } from './talentSummary.js'
import type { GameState, LedgerEntry, Production, Talent } from './types.js'

export type NamedPartAction =
  | { kind: 'authorNamedPart'; projectId: string; characterName: string }
  | { kind: 'chooseNamedPart'; projectId: string; characterId: string; talentId: string | null; expectedFee: number }

type Offer = { talentId: string; fee: number; workWeek: number }
type Decision = { kind: 'omit' } | ({ kind: 'cast' } & Offer)
export type NamedPartCredit = Offer & {
  characterId: string; characterName: string; projectId: string; productionId: string; filmTitle: string
  talentName: string; releaseWeek: number; actingBefore: number; actingAfter: number
}
export type PartBooking = Offer & {
  productionId: string; bookedWeek: number; status: 'booked' | 'performed' | 'cancelled'
  cancelledWeek: number | null; reason: string | null; credit: NamedPartCredit | null
}
export type ScriptNamedPart = {
  projectId: string; characterId: string; characterName: string; authoredWeek: number
  decision: Decision | null; bookings: PartBooking[]
}
export type NamedPartCandidate = Offer & { name: string; acting: number; retained: number; refundable: number; refusal: string | null }
export type NamedPartView = {
  characterId: string; characterName: string; status: 'open' | 'selected' | 'omitted' | PartBooking['status'] | 'credited'
  talentId: string | null; talentName: string | null; fee: number; workWeek: number | null
  retained: number; refundable: number; productionId: string | null; credit: NamedPartCredit | null; refusal: string | null
}

export function namedPartCredits(state: GameState): NamedPartCredit[] {
  return (state.namedParts ?? []).flatMap(part => part.bookings.flatMap(booking => booking.credit ? [booking.credit] : []))
}

export function namedPartFeeNote(productionId: string, characterId: string, refund: boolean) {
  return `Named character ${refund ? 'refund' : 'engagement'} · ${productionId} · ${characterId}`
}

function feeRow(part: ScriptNamedPart, booking: PartBooking, week: number, refund: boolean): LedgerEntry {
  return { week, kind: 'freelancerFee', productionId: booking.productionId, talentId: booking.talentId,
    note: namedPartFeeNote(booking.productionId, part.characterId, refund), amount: refund ? booking.fee - cameoRetained(booking.fee) : -booking.fee }
}

function candidateRows(state: GameState, principalIds: readonly string[], workWeek: number): NamedPartCandidate[] {
  const occupied = assignmentBlockedTalentIds(state, workWeek, workWeek + 1)
  const candidates: NamedPartCandidate[] = []
  for (const person of state.talent) {
    const contract = activeContract(state, person.id)
    if (person.role !== 'actor' || !contract || person.age < 18) continue
    const acting = roleOVR(person, 'acting')
    const fee = cameoFee(acting, person.fame)
    let refusal: string | null = null
    if (principalIds.includes(person.id)) refusal = 'This person already has another role on the picture.'
    else if (contract.endWeekExclusive <= workWeek) refusal = `The studio contract ends before the shoot in week ${workWeek}.`
    else if (occupied.has(person.id) || outsideWorkConflict(state, person.id, workWeek, workWeek + 1)) refusal = `Already booked for other work in week ${workWeek}.`
    else refusal = assignmentRefusal(state, person.id, state.market.tick, 'actor', workWeek + 1)
    if (!refusal && !canAfford(state, fee).ok) refusal = 'The studio cannot cover the quoted engagement fee.'
    candidates.push({ talentId: person.id, name: person.name, acting, fee, retained: cameoRetained(fee), refundable: fee - cameoRetained(fee), workWeek, refusal })
  }
  return candidates.sort((left, right) => left.name.localeCompare(right.name) || left.talentId.localeCompare(right.talentId))
}

export function namedPartBoard(state: GameState, projectId: string, principalIds: readonly string[] = []) {
  const project = state.scriptDevelopment.projects.find(row => row.id === projectId)
  const record = state.namedParts?.find(row => row.projectId === projectId)
  const locked = project?.status === 'inProduction' || project?.status === 'produced'
  let reason: string | null = null
  if (!project) reason = 'Choose a screenplay developed by this studio.'
  else if (!state.hollywood || state.founding || !isOperatingStudio(state, state.hollywood.playerStudioId)) reason = 'An operating studio is required.'
  else if (locked) reason = 'The cast is locked for this picture.'
  else if (state.productionQueue.some(row => row.kind === 'greenlightScriptProject' && row.scriptProjectId === projectId)) reason = 'The screenplay already has a package waiting in the production queue.'
  if (reason === null && project && state.hollywood) reason = greenlightRightsRefusal(state, state.hollywood.playerStudioId, project.conceptId, state.market.tick)
  const canChoose = reason === null && !!record && project?.status === 'ready'
  const canAuthor = reason === null && !record
  if (reason === null && record && project?.status !== 'ready') reason = 'Accept the finished screenplay before choosing an actor or omitting this character.'
  const workWeek = nominalShootingWeeks(state.market.tick)[0]!
  const candidates = canChoose ? candidateRows(state, [...principalIds, project!.writerId], workWeek) : []
  let part: NamedPartView | null = null
  if (record) {
    const booking = locked ? record.bookings.find(row => row.productionId === project?.productionId) : undefined
    const chosen = record.decision?.kind === 'cast' ? record.decision : null
    const person = booking ?? chosen
    const candidate = candidates.find(row => row.talentId === chosen?.talentId)
    let refusal: string | null = booking?.reason ?? null
    if (canChoose && chosen) {
      if (!candidate) refusal = 'The selected performer is no longer a contracted adult studio actor.'
      else if (candidate.refusal) refusal = candidate.refusal
      else if (chosen.workWeek !== candidate.workWeek || chosen.fee !== candidate.fee) refusal = 'The shooting week or fee has changed. Review and choose the performer again.'
    }
    part = { characterId: record.characterId, characterName: record.characterName,
      status: booking?.credit ? 'credited' : booking?.status ?? (chosen ? 'selected' : record.decision ? 'omitted' : 'open'),
      talentId: person?.talentId ?? null, talentName: state.talent.find(row => row.id === person?.talentId)?.name ?? null,
      fee: person?.fee ?? 0, retained: cameoRetained(person?.fee ?? 0), refundable: (person?.fee ?? 0) - cameoRetained(person?.fee ?? 0), workWeek: person?.workWeek ?? null, productionId: project?.productionId ?? null,
      credit: booking?.credit ?? null, refusal }
  }
  return { projectId, canAuthor, canChoose, reason, part, candidates }
}

function actionRefusal(board: ReturnType<typeof namedPartBoard>, action: NamedPartAction): string | null {
  if (action.kind === 'authorNamedPart') {
    if (!board.canAuthor) return board.reason ?? 'This screenplay already has its named character.'
    const name = typeof action.characterName === 'string' && action.characterName.trim()
    if (!name || name.length > 64 || /[\u0000-\u001f\u007f]/u.test(name)) return 'Enter a character name of 1–64 printable characters.'
    return null
  }
  if (!board.canChoose || board.part?.characterId !== action.characterId) return board.reason ?? 'Choose the named character from this ready screenplay.'
  if (action.talentId === null) return action.expectedFee === 0 ? null : 'Omitting the character has no fee.'
  const offer = board.candidates.find(row => row.talentId === action.talentId)
  if (!offer || offer.refusal) return offer?.refusal ?? 'Choose a contracted adult actor.'
  return offer.fee === action.expectedFee ? null : 'The fee changed. Review the current named character offer.'
}

export function namedPartActionRefusal(state: GameState, action: NamedPartAction): string | null {
  return actionRefusal(namedPartBoard(state, action.projectId), action)
}

export function applyNamedPart(state: GameState, action: NamedPartAction): GameState {
  const board = namedPartBoard(state, action.projectId)
  const refusal = actionRefusal(board, action)
  if (refusal) throw new Error(refusal)
  if (action.kind === 'authorNamedPart') {
    const row: ScriptNamedPart = { projectId: action.projectId, characterId: `character-${action.projectId}-small`,
      authoredWeek: state.market.tick, characterName: action.characterName.trim(), decision: null, bookings: [] }
    return { ...state, namedParts: [...(state.namedParts ?? []), row] }
  }
  const offer = board.candidates.find(row => row.talentId === action.talentId)
  const decision: Decision = offer ? { kind: 'cast', talentId: offer.talentId, fee: offer.fee, workWeek: offer.workWeek } : { kind: 'omit' }
  return { ...state, namedParts: state.namedParts!.map(row => row.characterId === action.characterId ? { ...row, decision } : row) }
}

export function prepareNamedPart(state: GameState, projectId: string | undefined, productionId: string, principalIds: readonly string[]) {
  const part = state.namedParts?.find(row => row.projectId === projectId)
  if (!part || part.decision?.kind === 'omit') return null
  if (!part.decision) throw new Error(`Cast or explicitly omit ${part.characterName} before greenlighting.`)
  const board = namedPartBoard(state, part.projectId, principalIds)
  if (!board.canChoose || board.part?.refusal) throw new Error(board.part?.refusal ?? board.reason ?? 'The named role cannot be booked.')
  const { talentId, workWeek, fee } = part.decision
  const booking: PartBooking = { productionId, talentId, workWeek, fee, bookedWeek: state.market.tick,
    status: 'booked', cancelledWeek: null, reason: null, credit: null }
  return { characterId: part.characterId, booking, row: feeRow(part, booking, state.market.tick, false) }
}

/** Only an actual take during the contracted week earns the performance. An unused booking keeps the reviewed reservation charge. */
export function settleNamedParts(state: GameState, cancellation: (booking: PartBooking) => string | null,
  shot: (booking: PartBooking) => boolean = () => false) {
  let changed = false
  const refunds: LedgerEntry[] = []
  if (!state.namedParts?.some(part => part.bookings.some(booking => booking.status === 'booked'))) return { parts: state.namedParts, refunds }
  const parts = state.namedParts.map(part => {
    const bookings = part.bookings.map((booking): PartBooking => {
      if (booking.status !== 'booked') return booking
      if (shot(booking)) { changed = true; return { ...booking, status: 'performed' } }
      const reason = cancellation(booking)
      if (!reason) return booking
      changed = true
      refunds.push(feeRow(part, booking, state.market.tick, true))
      return { ...booking, status: 'cancelled', cancelledWeek: state.market.tick, reason }
    })
    return { ...part, bookings }
  })
  return { parts: changed ? parts : state.namedParts, refunds }
}

export function cancelNamedParts(state: GameState, cancellation: (booking: PartBooking) => string | null) {
  const { parts, refunds } = settleNamedParts(state, cancellation)
  return refunds.length ? { ...state, namedParts: parts!, ledger: [...state.ledger, ...refunds],
    studio: { ...state.studio, cash: refunds.reduce((cash, row) => cash + row.amount, state.studio.cash) } } : state
}

export function workNamedParts(state: GameState, after: readonly Production[], held: { has(id: string): boolean }) {
  return settleNamedParts(state, booking => booking.workWeek <= state.market.tick ? 'No shooting take was completed in the booked week.' : null,
    booking => booking.workWeek === state.market.tick && appearanceWorked(state.studio.activeProductions.find(p => p.id === booking.productionId),
      after.find(p => p.id === booking.productionId), held.has(booking.productionId)))
}

export function releaseNamedParts(seed: string, parts: ScriptNamedPart[] | undefined, talent: Talent[], records: readonly ReleaseGrowthRecord[]) {
  if (!records.length || !parts?.some(part => part.bookings.some(booking => booking.status === 'performed' && !booking.credit))) return { parts, talent }
  const people = new Map(talent.map(person => [person.id, person]))
  let changed = false
  const updated = parts.map(part => ({ ...part, bookings: part.bookings.map((booking): PartBooking => {
    const release = records.find(row => row.filmResult.productionId === booking.productionId)
    if (!release || booking.status !== 'performed' || booking.credit) return booking
    const actor = people.get(booking.talentId)!
    const after = developTalent(actor, 'acting', release.develop.ctx, stream(seed, 'develop', `named-part:${booking.productionId}:${part.characterId}`), 0.35)
    people.set(actor.id, after)
    changed = true
    const credit: NamedPartCredit = { projectId: part.projectId, characterId: part.characterId, characterName: part.characterName,
      productionId: booking.productionId, filmTitle: release.develop.ctx.concept.title, talentId: actor.id, talentName: actor.name,
      workWeek: booking.workWeek, releaseWeek: release.filmResult.releaseTick, fee: booking.fee, actingBefore: roleOVR(actor, 'acting'), actingAfter: roleOVR(after, 'acting') }
    return { ...booking, credit }
  }) }))
  return changed ? { parts: updated, talent: talent.map(person => people.get(person.id)!) } : { parts, talent }
}
