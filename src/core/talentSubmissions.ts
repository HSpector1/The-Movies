import { hiringMarketIds } from './employment.js'
import { isOperatingStudio } from './operatingState.js'
import { stream } from './rng.js'
import { prospectArrivalWeeks, scoutingReport } from './scouting.js'
import { resolveShape } from './shape.js'
import { projectFit } from './talentSummary.js'
import type { CastSlot, GameState, Genre } from './types.js'

const parts = ['lead', 'antagonist', 'support'] as const

export type TalentSubmission = {
  id: string
  talentId: string
  source: 'performer' | 'representative'
  receivedWeek: number
  projectId: string | null
  slot: CastSlot | null
  genre: Genre | null
  fit: number | null
  genreRating: number | null
  dismissedWeek: number | null
}
type SearchStatus = 'searching' | 'recommended' | 'unavailable' | 'noMatch'
type RecommendationRequest = {
  projectId: string
  slot: CastSlot
  requestedWeek: number
  completedWeek: number | null
  status: SearchStatus
  submissionId: string | null
}
export type TalentSubmissions = { submissions: TalentSubmission[]; requests: RecommendationRequest[] }
export type TalentSubmissionAction =
  | { kind: 'requestTalentRecommendation'; projectId: string; slot: CastSlot }
  | { kind: 'dismissTalentSubmission'; submissionId: string }

function records(state: GameState): TalentSubmissions {
  return state.talentSubmissions ?? { submissions: [], requests: [] }
}
function studioOpen(state: GameState) {
  return !!state.hollywood && state.founding === null && state.economyEngagedEver && isOperatingStudio(state, state.hollywood.playerStudioId)
}
function screenplay(state: GameState, projectId: string | null) {
  const project = state.scriptDevelopment.projects.find(row => row.id === projectId)
  const concept = state.concepts.find(row => row.id === project?.conceptId)
  return project && concept ? { project, concept } : null
}
export function recommendationInProgress(state: GameState): boolean {
  return state.talentSubmissions?.requests.at(-1)?.status === 'searching'
}
function searchRefusal(state: GameState, projectId: string, slot: CastSlot): string | null {
  if (!studioOpen(state)) return 'A founded, operating studio is needed to request candidates.'
  if (screenplay(state, projectId)?.project.status !== 'ready') return 'Choose a ready screenplay.'
  if (!parts.includes(slot)) return 'Choose a principal acting part.'
  if (records(state).requests.some(row => row.projectId === projectId && row.slot === slot))
    return 'A recommendation has already been requested for this part.'
  if (recommendationInProgress(state) || state.castingOutreach?.some(row => row.status === 'checking' || row.status === 'testing' ||
    row.openedWeek === state.market.tick || row.auditionWeek === state.market.tick))
    return 'The casting office is handling another enquiry, recommendation or self-tape this week.'
  return null
}

function playerSigningWeek(state: GameState, row: TalentSubmission): number | null {
  const industry = state.hollywood
  if (!industry) return null
  return industry.employment.find(deal => deal.studioId === industry.playerStudioId && deal.terms.talentId === row.talentId &&
    deal.terms.startWeek >= row.receivedWeek)?.terms.startWeek ?? null
}
export type SubmissionStatus = 'available' | 'signed' | 'dismissed' | 'unavailable'
function submissionStatus(row: TalentSubmission, signedWeek: number | null, available: boolean): SubmissionStatus {
  if (row.dismissedWeek !== null) return 'dismissed'
  if (signedWeek !== null) return 'signed'
  return available ? 'available' : 'unavailable'
}

export function applyTalentSubmission(state: GameState, action: TalentSubmissionAction): GameState {
  const inbox = records(state)
  if (action.kind === 'requestTalentRecommendation') {
    const failure = searchRefusal(state, action.projectId, action.slot)
    if (failure) throw new Error(failure)
    const request: RecommendationRequest = {
      projectId: action.projectId, slot: action.slot, requestedWeek: state.market.tick,
      status: 'searching', completedWeek: null, submissionId: null,
    }
    return { ...state, talentSubmissions: { ...inbox, requests: [...inbox.requests, request] } }
  }
  const row = inbox.submissions.find(item => item.id === action.submissionId)
  if (!studioOpen(state) || !row || row.dismissedWeek !== null || playerSigningWeek(state, row) !== null)
    throw new Error('This submission is already closed or unavailable to your studio.')
  return {
    ...state, talentSubmissions: {
      ...inbox, submissions: inbox.submissions.map(item =>
        item === row ? { ...item, dismissedWeek: state.market.tick } : item)
    }
  }
}

/** A newly arrived adult writes the following week. Loading an older studio never fabricates mail for past classes. */
function receivePerformer(state: GameState): GameState {
  const week = state.market.tick
  const inbox = records(state)
  const year = Math.floor((week - 1) / 52)
  const prefix = 'intake-' + year + '-'
  if (inbox.submissions.some(row => row.source === 'performer' && row.talentId.startsWith(prefix))) return state
  const dates = prospectArrivalWeeks(state)
  const arrivals = state.talent.filter(person => person.role === 'actor' && person.age >= 18 &&
    person.id.startsWith(prefix) && dates.get(person.id) === week - 1 &&
    !inbox.submissions.some(row => row.talentId === person.id))
  if (arrivals.length === 0) return state
  const available = new Set(hiringMarketIds(state))
  const adults = arrivals.filter(person => available.has(person.id)).sort((a, b) => a.id.localeCompare(b.id))
  if (adults.length === 0) return state
  const choice = Math.floor(stream(state.seed, 'worldgen', 'acting-self-submission/v1:' + year).uniform(0, adults.length))
  const talentId = adults[choice]!.id
  const submission: TalentSubmission = {
    id: 'submission-' + talentId, talentId, source: 'performer', receivedWeek: week,
    projectId: null, slot: null, genre: null, fit: null, genreRating: null, dismissedWeek: null
  }
  return { ...state, talentSubmissions: { ...inbox, submissions: [...inbox.submissions, submission] } }
}

function finishRecommendation(state: GameState, request: RecommendationRequest): GameState {
  const brief = screenplay(state, request.projectId)
  const inbox = records(state)
  let submission: TalentSubmission | null = null
  let status: SearchStatus = 'unavailable'
  if (studioOpen(state) && brief?.project.status === 'ready') {
    const { concept, project } = brief
    const shape = resolveShape(project.shape)
    const available = new Set(hiringMarketIds(state))
    const seen = new Set(inbox.submissions.map(row => row.talentId))
    const ratings = state.talent.filter(person => person.role === 'actor' && person.age >= 18 && available.has(person.id) && !seen.has(person.id))
      .map(person => ({ person, fit: projectFit(person, 'acting', concept, request.slot, shape, project.promise, project.shape) }))
      .sort((a, b) => b.fit - a.fit || a.person.id.localeCompare(b.person.id))
    const best = ratings[0]
    if (best) {
      const { person, fit } = best
      const genreRating = scoutingReport(person, state.seed).genres.find(row => row.genre === concept.genre)!.rating
      submission = {
        id: 'submission-' + person.id, talentId: person.id, source: 'representative', receivedWeek: state.market.tick,
        projectId: project.id, slot: request.slot, genre: concept.genre, fit: Math.round(fit), genreRating, dismissedWeek: null
      }
    }
    status = submission ? 'recommended' : 'noMatch'
  }
  const completed = { ...request, status, completedWeek: state.market.tick, submissionId: submission?.id ?? null }
  return {
    ...state, talentSubmissions: {
      submissions: submission ? [...inbox.submissions, submission] : inbox.submissions,
      requests: inbox.requests.map(row => row === request ? completed : row),
    }
  }
}

export function advanceTalentSubmissions(state: GameState): GameState {
  const next = studioOpen(state) ? receivePerformer(state) : state
  const pending = next.talentSubmissions?.requests.at(-1)
  return pending?.status === 'searching' && pending.requestedWeek < next.market.tick ? finishRecommendation(next, pending) : next
}

/** Each arrival links to the same Free Agent identity and normal contract. Dated recommendation grades stay as received. */
export function talentSubmissionsBoard(state: GameState) {
  const inbox = records(state)
  const available = new Set(inbox.submissions.length ? hiringMarketIds(state) : [])
  const people = new Map(state.talent.map(person => [person.id, person]))
  const submissions = [...inbox.submissions].reverse().map(row => {
    const person = people.get(row.talentId)
    const signedWeek = playerSigningWeek(state, row)
    const status = submissionStatus(row, signedWeek, available.has(row.talentId) && studioOpen(state))
    const statusLabel = {
      available: 'Available to review in Free Agents', signed: 'Signed by your studio',
      dismissed: 'Dismissed by your studio', unavailable: 'Currently unavailable to sign',
    }[status]
    return {
      ...row, name: person?.name ?? 'Performer unavailable', title: screenplay(state, row.projectId)?.concept.title ?? null,
      sourceLabel: row.source === 'performer' ? 'Performer submission' : 'Representative recommendation',
      status, statusLabel, signedWeek, canDismiss: studioOpen(state) && row.dismissedWeek === null && signedWeek === null
    }
  })
  const requests = [...inbox.requests].reverse().map(row => ({ ...row, title: screenplay(state, row.projectId)?.concept.title ?? 'Screenplay unavailable' }))
  const briefs = state.scriptDevelopment.projects.filter(project => project.status === 'ready').flatMap(project => {
    const brief = screenplay(state, project.id)
    return brief ? parts.map(slot => ({
      projectId: project.id, title: brief.concept.title, genre: brief.concept.genre, slot,
      refusal: searchRefusal(state, project.id, slot)
    })) : []
  })
  return { submissions, requests, briefs }
}
