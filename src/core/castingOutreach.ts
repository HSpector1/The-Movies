import { recommendationInProgress } from './talentSubmissions.js'
import { auditionObservation } from './castingSessions.js'
import { CROSSOVER_LABELS, crossoverBackground, engagementEndWeek, type CrossoverBackground } from './crossoverTalent.js'
import { assignmentBlockedTalentIds, hiringMarketIds } from './employment.js'
import { isOperatingStudio } from './operatingState.js'
import { stream } from './rng.js'
import type { AuditionResult, CastSlot, GameState, Genre, Talent } from './types.js'

const parts = ['lead', 'antagonist', 'support'] as const
const outsideWork: Record<CrossoverBackground, string> = {
  wrestling: 'wrestling appearance', football: 'football engagement', music: 'concert tour', stage: 'theatre run',
}
export type OutreachStatus = 'checking' | 'interested' | 'declined' | 'unavailable' | 'testing' | 'tested' | 'closed'
export type OutreachContact = {
  id: string
  projectId: string
  slot: CastSlot
  talentId: string
  openedWeek: number
  outsideThroughWeek: number
  status: OutreachStatus
  responseWeek: number | null
  auditionWeek: number | null
  endedWeek: number | null
  result: AuditionResult | null
}
export type OutreachAction =
  | { kind: 'inviteCrossover'; projectId: string; slot: CastSlot; talentId: string }
  | { kind: 'requestCrossoverAudition'; contactId: string }
  | { kind: 'closeCrossoverContact'; contactId: string }

function officeBusy(rows: readonly OutreachContact[]): boolean {
  return rows.some(row => row.status === 'checking' || row.status === 'testing')
}

function availableForContact(person: Talent): boolean {
  return person.role === 'actor' && person.age >= 18 && crossoverBackground(person) !== null
}

function screenplay(state: GameState, projectId: string) {
  const project = state.scriptDevelopment.projects.find(candidate => candidate.id === projectId)
  const concept = state.concepts.find(candidate => candidate.id === project?.conceptId)
  return project && concept ? { project, concept } : null
}

function invitationRefusal(state: GameState, projectId: string | undefined, slot: CastSlot | undefined, talentId: string,
  signable: ReadonlySet<string>): string | null {
  if (!state.hollywood || state.founding || !isOperatingStudio(state, state.hollywood.playerStudioId))
    return 'A founded, operating studio is needed to contact a performer.'
  if (!projectId || screenplay(state, projectId)?.project.status !== 'ready') return 'Choose a ready screenplay.'
  if (!slot || !parts.includes(slot)) return 'Choose a lead, antagonist or supporting part.'
  const person = state.talent.find(candidate => candidate.id === talentId)
  if (!person || !availableForContact(person)) return 'Choose an adult crossover actor.'
  if (!signable.has(talentId)) return 'This performer is no longer an available free agent.'
  const rows = state.castingOutreach ?? []
  if (rows.some(row => row.projectId === projectId && row.talentId === talentId && row.slot === slot))
    return 'This performer has already been approached about this part.'
  if (recommendationInProgress(state) || officeBusy(rows)) return 'The casting office is handling another enquiry, recommendation or self-tape this week.'
  if (!rows.some(row => row.talentId === talentId)) {
    const through = engagementEndWeek(state.seed, talentId, state.market.tick)
    if (assignmentBlockedTalentIds(state, state.market.tick, through + 1).has(talentId))
      return 'The performer already has work booked for those dates.'
  }
  return null
}

function projectAndPersonAvailable(state: GameState, row: OutreachContact, freeAgents: ReadonlySet<string>): boolean {
  const target = screenplay(state, row.projectId)
  const person = state.talent.find(candidate => candidate.id === row.talentId)
  return !!person && availableForContact(person) && target?.project.status === 'ready' && !!state.hollywood && isOperatingStudio(state, state.hollywood.playerStudioId)
    && freeAgents.has(row.talentId)
}

function auditionRefusal(state: GameState, row: OutreachContact, freeAgents: ReadonlySet<string>): string | null {
  if (row.status !== 'interested') return 'A self-tape needs a willing response to this part.'
  if (!projectAndPersonAvailable(state, row, freeAgents)) return 'The script or performer is no longer available for this approach.'
  if (state.market.tick <= row.outsideThroughWeek) return `Their outside engagement runs through week ${row.outsideThroughWeek}. A self-tape can start in week ${row.outsideThroughWeek + 1}.`
  if (recommendationInProgress(state) || officeBusy(state.castingOutreach ?? [])) return 'The casting office is handling another enquiry, recommendation or self-tape this week.'
  if (assignmentBlockedTalentIds(state, state.market.tick, state.market.tick + 1).has(row.talentId)) return 'The performer already has work booked this week.'
  return null
}

function resolveContact(state: GameState, row: OutreachContact, freeAgents: ReadonlySet<string>): OutreachContact {
  const week = state.market.tick
  if (row.status !== 'checking' && row.status !== 'testing' && row.status !== 'interested') return row
  if (!projectAndPersonAvailable(state, row, freeAgents))
    return { ...row, status: 'unavailable', endedWeek: week }
  if (row.status === 'interested') return row
  if (row.status === 'checking') {
    if (week <= row.openedWeek) return row
    // A person may refuse one size of part in a particular script without turning down every approach.
    const declinedPart = Math.floor(stream(state.seed, 'worldgen', `outside-role/v1:${row.projectId}:${row.talentId}`).uniform(0, 3))
    const declined = parts[declinedPart] === row.slot
    return { ...row, status: declined ? 'declined' : 'interested', responseWeek: week, endedWeek: declined ? week : null }
  }
  if (week <= row.auditionWeek!) return row
  const person = state.talent.find(candidate => candidate.id === row.talentId)!
  const { project, concept } = screenplay(state, row.projectId)!
  const result = auditionObservation(state.seed, row.id, person, row.slot, concept, project)
  return { ...row, status: 'tested', endedWeek: week, result }
}

/** A self-tape takes one remote casting-office assignment. It creates no contract, film credit or studio hold. */
export function advanceCastingOutreach(state: GameState): GameState {
  const rows = state.castingOutreach
  if (!rows?.some(row => row.status === 'checking' || row.status === 'testing' || row.status === 'interested')) return state
  const freeAgents = new Set(hiringMarketIds(state))
  const advanced = rows.map(row => resolveContact(state, row, freeAgents))
  return advanced.some((row, i) => row !== rows[i]) ? { ...state, castingOutreach: advanced } : state
}

export function applyCastingOutreach(state: GameState, action: OutreachAction): GameState {
  const rows = state.castingOutreach ?? []
  const week = state.market.tick
  const freeAgents = new Set(hiringMarketIds(state))
  if (action.kind === 'inviteCrossover') {
    const { projectId, slot, talentId } = action
    const refusal = invitationRefusal(state, projectId, slot, talentId, freeAgents)
    if (refusal) throw new Error(refusal)
    const existing = rows.find(row => row.talentId === talentId)
    const outsideThroughWeek = existing?.outsideThroughWeek
      ?? engagementEndWeek(state.seed, talentId, week)
    const contact: OutreachContact = {
      id: `outreach-${rows.length + 1}`, projectId, slot, talentId, openedWeek: week,
      outsideThroughWeek, status: 'checking', responseWeek: null, auditionWeek: null, endedWeek: null, result: null
    }
    return { ...state, castingOutreach: [...rows, contact] }
  }
  const contact = rows.find(row => row.id === action.contactId)
  if (!contact) throw new Error('The casting approach could not be found.')
  let replacement: OutreachContact
  if (action.kind === 'requestCrossoverAudition') {
    const refusal = auditionRefusal(state, contact, freeAgents)
    if (refusal) throw new Error(refusal)
    replacement = { ...contact, status: 'testing', auditionWeek: week }
  } else {
    if (contact.status !== 'checking' && contact.status !== 'interested' && contact.status !== 'testing')
      throw new Error('This casting approach has already ended.')
    replacement = { ...contact, status: 'closed', endedWeek: week }
  }
  return { ...state, castingOutreach: rows.map(row => row === contact ? replacement : row) }
}

export function castingOutreachBoard(state: GameState, projectId?: string, slot?: CastSlot) {
  const freeAgents = new Set(hiringMarketIds(state))
  const projects: { projectId: string; title: string; genre: Genre }[] = []
  for (const project of state.scriptDevelopment.projects) {
    const concept = state.concepts.find(candidate => candidate.id === project.conceptId)
    if (project.status === 'ready' && concept) projects.push({ projectId: project.id, title: concept.title, genre: concept.genre })
  }
  const candidates = state.talent.filter(person => freeAgents.has(person.id) && availableForContact(person)).map(person => ({
    talentId: person.id, name: person.name, originLabel: CROSSOVER_LABELS[crossoverBackground(person)!],
    inviteRefusal: invitationRefusal(state, projectId, slot, person.id, freeAgents),
  }))
  const contacts = [...(state.castingOutreach ?? [])].reverse().map(row => {
    const person = state.talent.find(candidate => candidate.id === row.talentId)
    const background = person ? crossoverBackground(person) : null
    const statusLabel: Record<OutreachStatus, string> = {
      checking: `Checking interest. Reply due week ${row.openedWeek + 1}.`,
      interested: 'Interested in reading for this part.',
      declined: 'Declined this part in this screenplay.',
      unavailable: 'The script or performer became unavailable.',
      testing: `Self-tape expected week ${(row.auditionWeek ?? 0) + 1}.`,
      tested: 'Self-tape received. Review the performance range before offering a contract.',
      closed: 'Closed by your studio.',
    }
    return {
      id: row.id, projectId: row.projectId, slot: row.slot, talentId: row.talentId, status: row.status, openedWeek: row.openedWeek,
      responseWeek: row.responseWeek, auditionWeek: row.auditionWeek, endedWeek: row.endedWeek, result: row.result ? { ...row.result } : null,
      name: person?.name ?? 'Performer unavailable', title: screenplay(state, row.projectId)?.concept.title ?? 'Screenplay unavailable',
      originLabel: background ? CROSSOVER_LABELS[background] : 'Crossover performer', statusLabel: statusLabel[row.status],
      availableWeek: row.responseWeek === null ? null : Math.max(row.responseWeek, row.outsideThroughWeek + 1),
      commitmentLabel: row.responseWeek === null || !background ? null : `Outside ${outsideWork[background]} through week ${row.outsideThroughWeek}.`,
      auditionRefusal: auditionRefusal(state, row, freeAgents), canClose: row.status === 'checking' || row.status === 'interested' || row.status === 'testing'
    }
  })
  return { projects, candidates, contacts }
}
