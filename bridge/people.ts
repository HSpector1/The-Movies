import { signedStarTrailer, starTrailerBoard, TRAILER_PREFERENCE } from '../src/core/starTrailers.js'
import { TUNING } from '../src/core/tuning.js'
import { tvAudienceRecognition } from '../src/core/tvAiring.js'
// P10A W0 — the player-safe PEOPLE projection (projection 18).
//
// One TypeScript projection owns everything Unity may know about a person
// (execution order §26–§27; visibility table docs/engineering/P10-INFORMATION-
// VISIBILITY-TABLE.md). Every field below is produced by exactly the selector the
// table names; nothing hidden (actual skills, ceilings, devRate, actual genre
// experience, the seed) is read here except through the public selectors that
// already reduce them (the scouted estimate band is the only trace of a ceiling).
//
// Laws:
//   * population = stable authoritative Talent records only (Actor, Director,
//     Writer, Craft); decorative extras/stagehands/grips/site crew have no record
//     and therefore no profile, no roster row and no attention (REQ-003/031);
//   * joins are by talentId only; same-name people stay distinct (REQ-022);
//   * an ambiguous/stale/duplicate assignment join fails CLOSED (`work.kind ===
//     'ambiguous'`) — never a guess (REQ-008 / design §31.1);
//   * every estimate carries `isEstimate` + its wording; OVR carries its
//     discipline (REQ-011/012);
//   * career rows are frozen `TalentCareerEvent` facts; legacy gaps say so
//     (REQ-020/021); no honors, no classification prose;
//   * attention is one highest-priority reason per person from existing truth
//     (renewal window, contract horizon, ambiguous work, presence block) — no
//     morale/relationship/training invention (REQ-019/040);
//   * returned data is freshly built per call (no reference into GameState).

import { tvCareerCreditsByPerson, type TvCareerCredit } from '../src/core/tvCareerCredits.js'
import { employeeDevelopment, EMPLOYEE_DEVELOPMENT_WEEKS } from '../src/core/employeeDevelopment.js'
import { submissionRosterSnapshot } from './talent-submissions.ts'
import { outreachRosterSnapshot } from './casting-outreach.ts'
import { namedPartCredits, type NamedPartCredit } from '../src/core/namedParts.js'
import { recentStudioStarBreakthroughs, recordedStarPowerPeak, starRecognition, starTitle, type RecordedStarPowerPeak, type StarRecognition } from '../src/core/starRecognition.js'
import { trainingRosterSnapshot } from './actor-training.ts'
import type { BridgeActorTrainingBoard, BridgeCastingOutreachBoard, BridgeEmployeeDevelopmentSnapshot } from './schema/bridge-schema.ts'
import { staffJobTitle } from '../src/core/staffJobs.ts'
import {
  capableButUnprovenLabels,
  screenCareerIdentityLabel,
  employmentInfo,
  findConcept,
  talentAssignmentContext,
  talentProfile,
} from '../ui/src/engine/adapter.ts'
import type { GameState, TalentProfile } from '../ui/src/engine/adapter.ts'
import { lotUpkeepForecast } from '../src/core/lotStaff.ts'
import { studioPresence } from '../src/core/presence.ts'
import { campaignDate } from '../src/core/calendar.ts'
import { ordinaryRenewalWindow } from '../src/core/studioCalendar.ts'
import { latestEmployers, personAlumni, personCareer, personLifecycle } from './lifecycle.ts'
import type { IndustryEmployment } from '../src/core/hollywoodTypes.ts'
import { rivalEmployment } from '../src/core/hollywood.ts'
import { DISCIPLINE_ORDER, PERSON_DISCIPLINE_ORDER, ROLE_TO_DISCIPLINE } from '../src/core/tuning.ts'
import { guaranteedComp, activeContract, busyTalentIds, renewalWindowOpen } from '../src/core/employment.ts'
import {
  caseDisclosure, caseForTalent, caseOpenForTalent, currentProposals, latestCaseIsExtension,
  marketEligibility, publicPreferredOpportunity, publicPreferredTerm, publicPriorityOrder, submitProposal, UNKNOWN,
} from '../src/core/talentMarket.ts'
import type { Disclosed, MarketCaseView } from '../src/core/talentMarket.ts'
import { extensionTerminalReceipt, retirementExtensionFields } from './retirement-extension.ts'
import { trustDescriptor } from '../src/core/promises.ts'
import { promiseHistoryFor, unboxPromise } from './promises.ts'
import { promiseAttentionRows, promiseRowsForPerson, trustBlockFor } from './trust.ts'
import { relationshipBlockFor } from './relationships.ts'
import { contractActionDecisions, contractTermLabel } from './contract.ts'
import { personWorldRoute } from './world.ts'
import type {
  BridgeMarketAttentionRowSnapshot, BridgeMarketCaseSnapshot, BridgeMarketProposalSnapshot,
  BridgeMarketPromiseHistoryRow, BridgePersonContractActionsSnapshot, BridgeRelationshipBlock, BridgeTrustBlock,
  BridgeWorldRouteSnapshot, BridgePersonLifecycle, BridgePersonAlumni, BridgePersonCareer,
} from './schema/bridge-schema.ts'
import type {
  CreativeRole,
  Discipline,
  EmploymentStatus,
  Genre,
  Talent,
  TalentCareerEvent,
} from '../src/core/types.ts'

// ── wire types ───────────────────────────────────────────────────────────────

export type BridgePersonDisciplineSnapshot = {
  discipline: Discipline
  label: string
  isPrimary: boolean
  /** Perceived craft summary for THIS discipline (roleOVR on perceived skills). */
  ovr: number
  tier: string
  /** ≥ 1 credited production in this discipline at a usable OVR. */
  proven: boolean
  /** Usable OVR but no credit yet — never shown as an established identity. */
  capableButUnproven: boolean
  /** Scouted estimate band (never the true ceiling). */
  potentialLow: number
  potentialHigh: number
  potentialTier: string
  isEstimate: true
  workHistory: number
}

export type BridgePersonSpecialtySnapshot = {
  discipline: Discipline
  genre: Genre
  label: string
  /** Perceived experience 0..100 (never actual). */
  perceived: number
}

export type BridgePersonContractSnapshot = {
  annualSalary: number
  weeklySalary: number
  signingBonus: number
  startWeek: number
  endWeekExclusive: number
  termWeeks: number
  remainingWeeks: number
  /** Guaranteed obligation remaining under the current terms. */
  guaranteedRemaining: number
  /** Early-release cost under CURRENT tuning (not permanent law). */
  terminationCost: number
  renewalOpen: boolean
  /** `Not open` · `Opens in N weeks` · `Renewal open` */
  renewalLine: string
  /** P10-R1: the two material actions, their legal windows, and the published renewal terms. */
  actions: BridgePersonContractActionsSnapshot
}

export type BridgePersonEmploymentSnapshot = {
  status: EmploymentStatus
  statusLabel: string
  /** Available · Working · Engaged · Free agent · Unavailable */
  availability: string
  contract: BridgePersonContractSnapshot | null
  /** `Talent.salary`: market compensation per production — NOT a contract salary. */
  marketRatePerProduction: number
  /** One-film fee, only when an available freelancer. */
  freelancerFee: number | null
  /** Proposed contract terms exist (founding pool / hiring market) — nothing is signed by viewing. */
  offersAvailable: boolean
}

export type BridgePersonWorkSnapshot = {
  kind: 'available' | 'assigned' | 'ambiguous' | 'undisclosed'
  assignmentKind: 'production' | 'script' | 'research' | null
  assignmentId: string | null
  label: string | null
  /** Exact absence/ambiguity reason when not assigned. */
  reason: string | null
}

export type BridgePersonPresenceSnapshot = {
  onLot: boolean
  engagement: 'production' | 'script' | 'casting' | 'research' | 'roster' | null
  credit: string | null
  facilityId: string | null
  facilityName: string | null
  blockedReason: string | null
  canLocate: boolean
  /** Exact reason Locate is absent (null when it is offered). */
  locateReason: string | null
}

export type BridgePersonAttentionTier = 'info' | 'attention' | 'decision' | 'blocking'

export type BridgePersonAttentionSnapshot = {
  tier: BridgePersonAttentionTier | null
  reason: string | null
  /** Stable key of the cohort this reason belongs to (see BridgePeopleAttentionSnapshot). */
  cohort: string | null
}

export type BridgePersonCareerRowSnapshot = {
  eventId: string
  filmId: string
  filmTitle: string
  releaseWeek: number
  releaseDateLabel: string
  genre: Genre
  roleLabel: string
  discipline: Discipline
  ovrBefore: number
  ovrAfter: number
  starPowerBefore: number
  starPowerAfter: number
  starPowerDelta: number
  genreExpBefore: number
  genreExpAfter: number
  reasonCodes: string[]
  /** The P07 durable result for this film exists (exact deep link by filmId). */
  resultAvailable: boolean
}

export type BridgePersonCareerSnapshot = {
  namedPartCredits?: NamedPartCredit[]
  television?: TvCareerCredit[]
  rows: BridgePersonCareerRowSnapshot[]
  /** Credits captured on released films (P07 participants) but without a frozen career event. */
  creditsWithoutEvents: number
  /** Films released without captured participants at all (global honest gap). */
  uncapturedFilms: number
  provenance: 'recorded' | 'partial' | 'notRecorded' | 'none'
  provenanceNotice: string | null
}

export type BridgePersonProfileSnapshot = {
  lifecycle: BridgePersonLifecycle
  professionCareer: BridgePersonCareer
  alumni: BridgePersonAlumni | null
  talentId: string
  name: string
  /** Another authoritative person shares this name — presentation must show the id. */
  nameShared: boolean
  profession: CreativeRole
  professionLabel: string
  primaryDiscipline: Discipline
  age: number
  authored: boolean
  /** Career identity from qualified disciplines ("Actor / Writer"), or an honest not-established label. */
  careerIdentityLabel: string
  capableButUnproven: string[]
  disciplines: BridgePersonDisciplineSnapshot[]
  /** All discipline/genre perceived cells, including zero; not a specialty classification. */
  genreExperience: BridgePersonSpecialtySnapshot[]
  specialties: BridgePersonSpecialtySnapshot[]
  specialtyLine: string
  scouting: TalentProfile['scouting']
  workEthic: number
  workEthicLabel: string
  workEthicEffect: string
  temperament: string
  starPower: number
  starRecognition: StarRecognition
  recordedStarPowerPeak?: RecordedStarPowerPeak & { current: number }
  starPowerDefinition: string
  potentialNotice: string
  employment: BridgePersonEmploymentSnapshot
  work: BridgePersonWorkSnapshot
  presence: BridgePersonPresenceSnapshot
  attention: BridgePersonAttentionSnapshot
  career: BridgePersonCareerSnapshot
  /** P14B.2: public trust evidence for the player studio, independent of a case. */
  trust: BridgeTrustBlock
  /** P14B.6: published working ties. DTO key `collaborators`, not `relationships`: the
   * landed leak law forbids that key form on every serialized DTO. Only counterparts the
   * player can already see in their own right appear; the rest are named by the `line`
   * without a count and without an identity. */
  collaborators: BridgeRelationshipBlock
  /** Only bound promises issued by the player studio, newest first. */
  promises: BridgeMarketPromiseHistoryRow[]
  /** P14A.1: the contested-expiry case block, present only while the engine holds a case. */
  signedStarTrailer?: NonNullable<ReturnType<typeof signedStarTrailer>>
  marketCase: BridgeMarketCaseSnapshot | null
  /** P14A.3: the world route facts — the open-case status line, the reference that
   * opens that exact case, and whether this person is reached on the player's own lot
   * or from the Industry roster and the profile. */
  worldRoute: BridgeWorldRouteSnapshot
}

export type BridgeRosterRowSnapshot = {
  lifecycleStatus: BridgePersonLifecycle['status']
  lifecycleLine: string
  talentId: string
  name: string
  nameShared: boolean
  profession: CreativeRole
  professionLabel: string
  careerIdentityLabel: string
  /** OVR shown WITH its discipline — a row never shows one OVR while sorting by another. */
  ovr: number
  ovrDiscipline: Discipline
  ovrDisciplineLabel: string
  ovrTier: string
  /** Every discipline's OVR for a discipline-labelled sort. */
  ovrByDiscipline: BridgeRosterOvrSnapshot[]
  starPower: number
  starRecognition: StarRecognition
  specialtyLine: string
  currentWork: string
  availability: string
  status: EmploymentStatus
  contractLine: string
  contractEndWeek: number | null
  attentionTier: BridgePersonAttentionTier | null
  attentionReason: string | null
  canLocate: boolean
  /** employed (contracted) · freelancer (engaged or available) · known (free agent / unavailable) */
  population: 'employed' | 'freelancer' | 'known'
  /** P14A.3: the world route's own status line for this person, or null when the
   * engine holds no OPEN case (the profile carries the whole route). */
  worldStatusLine: string | null
}

export type BridgeRosterOvrSnapshot = { discipline: Discipline; label: string; ovr: number }

export type BridgeRosterSnapshot = {
  training: BridgeActorTrainingBoard
  recentStarBreakthroughs: ReturnType<typeof recentStudioStarBreakthroughs>
  outreach: BridgeCastingOutreachBoard
  development: BridgeEmployeeDevelopmentSnapshot
  rows: BridgeRosterRowSnapshot[]
  counts: {
    employed: number
    freelancer: number
    known: number
    withAttention: number
  }
}

export type BridgePeopleAttentionCohortSnapshot = {
  key: string
  label: string
  tier: BridgePersonAttentionTier
  talentIds: string[]
}

export type BridgePeopleAttentionSnapshot = {
  /** Grouped by decision window / cause; a person appears in at most one cohort (highest tier). */
  cohorts: BridgePeopleAttentionCohortSnapshot[]
  currentWeek: number
}

export type BridgePeopleProjection = {
  profiles: BridgePersonProfileSnapshot[]
  roster: BridgeRosterSnapshot
  attention: BridgePeopleAttentionSnapshot
}

// ── copy (constant; the wire carries the definition with the number) ────────

export const WORK_ETHIC_EFFECT = 'Affects how readily credited work becomes lasting development.'
export const STAR_POWER_DEFINITION =
  'Public commercial recognition. Separate from craft (OVR) and from awards. Not a rank.'
export const POTENTIAL_NOTICE =
  'Scouted estimate; the true ceiling is not known and may sit outside this band.'
export const OVR_DEFINITION =
  'Perceived craft summary for one discipline — not Movie Quality, not role fit, not potential, not fame.'

const DISCIPLINE_LABEL: Record<Discipline, string> = {
  acting: 'Acting',
  writing: 'Writing',
  directing: 'Directing',
  craft: 'Craft',
  research: 'Research',
}
const GENRE_LABEL: Record<Genre, string> = {
  comedy: 'Comedy',
  drama: 'Drama',
  crime: 'Crime',
  romance: 'Romance',
  horror: 'Horror',
  adventure: 'Adventure',
}
const STATUS_LABEL: Record<EmploymentStatus, string> = {
  contracted: 'Under contract',
  engagedFreelancer: 'Engaged freelancer',
  availableFreelancer: 'Available freelancer',
  freeAgent: 'Free agent',
  unavailable: 'Unavailable',
}
const ROLE_LABEL: Record<string, string> = {
  writer: 'Writer',
  director: 'Director',
  lead: 'Lead',
  antagonist: 'Antagonist',
  support: 'Support',
  craft: 'Craft',
}
const ENGAGEMENTS = new Set(['production', 'script', 'casting', 'roster', 'research'])

/** Top specialty only when the lead over the next genre is meaningful (design §11). */
export const SPECIALTY_LEAD_MIN = 8
/** Contract-horizon warnings are ANALYSIS horizons, not legal windows (design §15). */
export const CONTRACT_HORIZONS_WEEKS = { decision: 12, attention: 26, info: 52 } as const

// ── projection ───────────────────────────────────────────────────────────────

export function peopleProjection(state: GameState): BridgePeopleProjection {
  const week = state.market.tick
  const busy = busyTalentIds(state)
  const presence = studioPresence(state)
  const presenceById = new Map(presence.people.map((p) => [p.talentId, p] as const))
  const withheld = new Map<string, string>()
  let globalWithholding: string | null = null
  for (const w of presence.withheld) {
    if (w.talentId === null) globalWithholding = w.reason
    else withheld.set(w.talentId, w.reason)
  }
  const facilityNameById = new Map<string, string>()
  for (const facility of state.operations?.facilities ?? []) {
    facilityNameById.set(facility.id, facility.name)
  }
  const resultIds = new Set(state.studio.releasedFilms.map((f) => f.productionId))
  const titleOf = (productionId: string): string => {
    const film = state.studio.releasedFilms.find((f) => f.productionId === productionId)
    const concept = findConcept(state, film?.conceptId ?? '')
    return concept?.title ?? productionId
  }
  // Credits captured on released films, per person (never inferred).
  const creditsById = new Map<string, number>()
  let uncapturedFilms = 0
  for (const film of state.studio.releasedFilms) {
    const participants = film.participants
    if (participants === undefined) {
      uncapturedFilms += 1
      continue
    }
    const bump = (id: string): void => {
      creditsById.set(id, (creditsById.get(id) ?? 0) + 1)
    }
    bump(participants.writer.talentId)
    bump(participants.director.talentId)
    bump(participants.cast.lead.talentId)
    bump(participants.cast.antagonist.talentId)
    bump(participants.cast.support.talentId)
    for (const craft of participants.craft) bump(craft.talentId)
  }
  const namedPartsByPerson = new Map<string, NamedPartCredit[]>()
  for (const credit of namedPartCredits(state).sort((a, b) => b.releaseWeek - a.releaseWeek || a.characterId.localeCompare(b.characterId))) {
    const rows = namedPartsByPerson.get(credit.talentId) ?? []
    rows.push(credit)
    namedPartsByPerson.set(credit.talentId, rows)
    creditsById.set(credit.talentId, (creditsById.get(credit.talentId) ?? 0) + 1)
  }
  const backgroundByPerson = new Map<string, BridgePersonCareerRowSnapshot[]>()
  for (const call of state.backgroundCalls ?? []) {
    const c = call.credit
    if (!c) continue
    const rows = backgroundByPerson.get(call.talentId) ?? []
    rows.push({ eventId:call.id, filmId:call.productionId, filmTitle:c.filmTitle, releaseWeek:c.releaseWeek,
      releaseDateLabel:campaignDate(c.releaseWeek).label, genre:c.genre, roleLabel:'Background performer', discipline:'acting',
      ovrBefore:c.actingBefore, ovrAfter:c.actingAfter, starPowerBefore:c.starPowerBefore, starPowerAfter:c.starPowerAfter,
      starPowerDelta:c.starPowerAfter-c.starPowerBefore, genreExpBefore:c.genreExperienceBefore, genreExpAfter:c.genreExperienceAfter,
      reasonCodes:[], resultAvailable:resultIds.has(call.productionId) })
    backgroundByPerson.set(call.talentId,rows)
    creditsById.set(call.talentId,(creditsById.get(call.talentId) ?? 0)+1)
  }
  const eventsById = new Map<string, TalentCareerEvent[]>()
  const authoredCreditsById=new Map<string,number>()
  for(const film of state.hollywood?.films??[]) {
    resultIds.add(film.filmId)
    for(const credit of film.credits) {
      const target=film.provenance==='authored-start/v1'?authoredCreditsById:creditsById
      target.set(credit.talentId,(target.get(credit.talentId)??0)+1)
    }
  }
  for (const event of [...state.careerEvents,...(state.hollywood?.careerEvents??[])]) {
    const list = eventsById.get(event.talentId) ?? []
    list.push(event)
    eventsById.set(event.talentId, list)
  }
  const nameCounts = new Map<string, number>()
  for (const t of state.talent) nameCounts.set(t.name, (nameCounts.get(t.name) ?? 0) + 1)

  const televisionCredits = tvCareerCreditsByPerson(state.television)
  const profiles: BridgePersonProfileSnapshot[] = []
  const lastEmployers = latestEmployers(state)
  for (const talent of [...state.talent].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    const profile = talentProfile(state, talent.id, televisionCredits.get(talent.id) ?? [])
    if (profile === undefined) continue
    profiles.push(
      buildProfile(state, talent, profile, {
        week,
        busy: busy.has(talent.id),
        nameShared: (nameCounts.get(talent.name) ?? 0) > 1,
        presence: presenceById.get(talent.id) ?? null,
        withheldReason: withheld.get(talent.id) ?? globalWithholding,
        facilityNameById,
        resultIds,
        titleOf,
        namedPartCredits: namedPartsByPerson.get(talent.id) ?? [],
        television: televisionCredits.get(talent.id) ?? [],
        background: backgroundByPerson.get(talent.id) ?? [],
        credits: creditsById.get(talent.id) ?? 0,
        authoredCredits: authoredCreditsById.get(talent.id) ?? 0,
        uncapturedFilms,
        lastEmployer: lastEmployers.get(talent.id),
        events: eventsById.get(talent.id) ?? [],
      }),
    )
  }
  const roster = buildRoster(state, profiles)
  const attention = buildAttention(profiles, week)
  return { profiles, roster, attention }
}

type ProfileInputs = {
  namedPartCredits: NamedPartCredit[]
  television: TvCareerCredit[]
  background: BridgePersonCareerRowSnapshot[]
  week: number
  busy: boolean
  nameShared: boolean
  presence: ReturnType<typeof studioPresence>['people'][number] | null
  withheldReason: string | null
  facilityNameById: Map<string, string>
  resultIds: Set<string>
  titleOf: (productionId: string) => string
  credits: number
  authoredCredits: number
  uncapturedFilms: number
  events: TalentCareerEvent[]
  lastEmployer: IndustryEmployment | undefined
}

function buildProfile(
  state: GameState,
  talent: Talent,
  profile: TalentProfile,
  input: ProfileInputs,
): BridgePersonProfileSnapshot {
  const primary = ROLE_TO_DISCIPLINE[talent.role]
  const identity = profile.careerIdentity
  const disciplineOrder = talent.role === 'scientist' ? PERSON_DISCIPLINE_ORDER : DISCIPLINE_ORDER
  const disciplines: BridgePersonDisciplineSnapshot[] = disciplineOrder.map((d) => {
    const summary = profile.disciplines.find((row) => row.discipline === d)!
    const standing = identity.disciplines.find((row) => row.discipline === d)
    return {
      discipline: d,
      label: DISCIPLINE_LABEL[d],
      isPrimary: d === primary,
      ovr: summary.ovr,
      tier: summary.tier,
      proven: standing?.proven ?? false,
      capableButUnproven: standing?.capableButUnproven ?? false,
      potentialLow: summary.potentialLow,
      potentialHigh: summary.potentialHigh,
      potentialTier: summary.potentialTier,
      isEstimate: true,
      workHistory: summary.workHistory,
    }
  })
  const specialties = topSpecialties(profile, primary)
  const specialtyLine =
    specialties.length === 0
      ? 'No clear specialty'
      : `Top specialty: ${specialties.map((s) => s.label).join(' · ')}`
  const work = buildWork(state, talent.id)
  const lifecycle = personLifecycle(state, talent)
  const employment = buildEmployment(state, talent, input.week, input.busy, work.kind === 'ambiguous')
  const presence = buildPresence(input)
  if (lifecycle.status === 'retired') presence.canLocate = false
  if (lifecycle.status === 'finishing_commitments' || lifecycle.status === 'retired') {
    employment.offersAvailable = false
    employment.availability = lifecycle.status === 'retired' ? 'Retired from profession' : 'Finishing existing commitments; no new work'
    if (work.kind === 'available') work.reason = lifecycle.line
  }
  const career = buildCareer(input, state.television, talent.id)
  const identityLabel = screenCareerIdentityLabel(profile)
  const viewerStudioId = state.hollywood?.playerStudioId ?? ''
  const marketCase = marketCaseProjection(state, talent.id, viewerStudioId, input.week)
  const attention = decideAttention(employment, work, presence, input.week, lifecycle, marketCase)
  const peak = recordedStarPowerPeak(state, talent.id)
  const privateTrailer = viewerStudioId === state.hollywood?.playerStudioId ? signedStarTrailer(state, talent.id) : null
  return {
    lifecycle,
    professionCareer: personCareer(state, talent),
    alumni: personAlumni(state, talent, input.credits, input.authoredCredits, input.uncapturedFilms, input.lastEmployer),
    talentId: talent.id,
    name: talent.name,
    nameShared: input.nameShared,
    profession: talent.role,
    professionLabel: staffJobTitle(talent),
    primaryDiscipline: primary,
    age: talent.age,
    authored: talent.authored,
    careerIdentityLabel: identityLabel.length > 0 ? identityLabel : 'Career identity not yet established',
    capableButUnproven: capableButUnprovenLabels(identity),
    disciplines,
    // Reuse the perceived-only TalentProfile producer and its canonical genre order.
    // Keep every discipline: an Actor commissioned to write needs Writing experience,
    // while the existing specialties field remains the home-discipline summary.
    genreExperience: disciplineOrder.flatMap((discipline) =>
      profile.genreExperience[discipline].map((cell) => ({
        discipline,
        genre: cell.genre,
        label: GENRE_LABEL[cell.genre],
        // JSON has one zero: match initial and journal-replayed wire envelopes.
        perceived: cell.perceived === 0 ? 0 : cell.perceived,
      })),
    ),
    specialties,
    specialtyLine,
    scouting: profile.scouting,
    workEthic: talent.workEthic,
    workEthicLabel: profile.workEthicLabel,
    workEthicEffect: WORK_ETHIC_EFFECT,
    temperament: profile.temperament,
    starPower: talent.fame,
    ...(peak ? { recordedStarPowerPeak: { current: talent.fame, ...peak } } : {}),
    starRecognition: starRecognition(state, talent.id),
    starPowerDefinition: STAR_POWER_DEFINITION,
    potentialNotice: POTENTIAL_NOTICE,
    employment,
    work,
    presence,
    attention,
    career,
    trust: trustBlockFor(state, talent.id, viewerStudioId, input.week),
    collaborators: relationshipBlockFor(state, talent.id, viewerStudioId, input.week),
    promises: promiseRowsForPerson(state, talent.id, viewerStudioId, input.week),
    marketCase,
    ...(privateTrailer ? { signedStarTrailer: privateTrailer } : {}),
    // The world route reuses the presence answer this profile already holds, so the
    // player-only Presence Projection is built ONCE per projection, not once per person.
    worldRoute: personWorldRoute(state, talent.id, input.presence !== null),
  }
}

function topSpecialties(profile: TalentProfile, primary: Discipline): BridgePersonSpecialtySnapshot[] {
  const cells = [...profile.genreExperience[primary]].sort(
    (a, b) => b.perceived - a.perceived || (a.genre < b.genre ? -1 : 1),
  )
  if (cells.length === 0) return []
  const first = cells[0]!
  const third = cells[2]
  // A meaningful lead: the top genre clears the third-best by the minimum, and it is non-zero.
  if (first.perceived <= 0) return []
  if (third !== undefined && first.perceived - third.perceived < SPECIALTY_LEAD_MIN) return []
  const picked = cells.slice(0, 2).filter((c) => c.perceived > 0 && first.perceived - c.perceived < SPECIALTY_LEAD_MIN)
  return picked.map((c) => ({ discipline: primary, genre: c.genre, label: GENRE_LABEL[c.genre], perceived: c.perceived }))
}

function buildEmployment(state: GameState, talent: Talent, week: number, busy: boolean, ambiguous: boolean): BridgePersonEmploymentSnapshot {
  const other=rivalEmployment(state,talent.id,week)
  if(other) {
    const name=state.hollywood!.identities.find(s=>s.studioId===other.studioId)!.name
    return {status:'unavailable',statusLabel:`With ${name}`,availability:'Under exclusive studio contract',contract:null,marketRatePerProduction:talent.salary,freelancerFee:null,offersAvailable:false}
  }
  const info = employmentInfo(state, talent.id)
  const contract = activeContract(state, talent.id)
  const ordinaryWindow = contract ? ordinaryRenewalWindow(state, contract) : null
  const wire: BridgePersonContractSnapshot | null =
    info.contract && contract
      ? {
          annualSalary: info.contract.annualSalary,
          weeklySalary: info.contract.weeklySalary,
          signingBonus: info.contract.signingBonus,
          startWeek: info.contract.startWeek,
          endWeekExclusive: info.contract.endWeekExclusive,
          termWeeks: info.contract.termWeeks,
          remainingWeeks: info.contract.remainingWeeks,
          guaranteedRemaining: Math.round(guaranteedComp(contract, week)),
          terminationCost: info.contract.terminationCost,
          renewalOpen: ordinaryWindow !== null && info.contract.renewalOpen,
          renewalLine: ordinaryWindow === null ? 'Ordinary renewal unavailable under the recorded retirement boundary' : renewalLine(contract.endWeekExclusive, week, renewalWindowOpen(contract, week)),
          // P10-R1: the two material actions and their legal windows, decided by the same
          // authorities the quote family re-asks (the sheet can never disagree with the Profile).
          actions: contractActionDecisions(state, talent.id),
        }
      : null
  return {
    status: info.status,
    statusLabel: STATUS_LABEL[info.status],
    availability: availabilityOf(info.status, busy, ambiguous),
    contract: wire,
    marketRatePerProduction: talent.salary,
    freelancerFee: info.freelancerFee,
    offersAvailable: info.offerOptions.length > 0,
  }
}

function renewalLine(endWeekExclusive: number, week: number, open: boolean): string {
  if (open) return 'Renewal open'
  const opensIn = endWeekExclusive - CONTRACT_HORIZONS_WEEKS.decision - week
  return opensIn > 0 ? `Opens in ${String(opensIn)} weeks` : 'Not open'
}

function availabilityOf(status: EmploymentStatus, busy: boolean, ambiguous: boolean): string {
  if (ambiguous) return 'Unknown'
  switch (status) {
    case 'contracted':
      // A film credit may still be displayed as work context, but only the
      // shared active-assignment owner determines whether this person is busy.
      return busy ? 'Working' : 'Available'
    case 'engagedFreelancer':
      return 'Engaged'
    case 'availableFreelancer':
      return 'Available'
    case 'freeAgent':
      return 'Free agent'
    case 'unavailable':
      return 'Unavailable'
  }
}

function buildWork(state: GameState, talentId: string): BridgePersonWorkSnapshot {
  const other=rivalEmployment(state,talentId,state.market.tick)
  if(other)return {kind:'undisclosed',assignmentKind:null,assignmentId:null,label:null,reason:'Another studio’s current assignments are not disclosed. Open the public Industry record for announced films and credits.'}
  const context = talentAssignmentContext(state, talentId)
  if (context.kind === 'assigned') {
    if (context.assignment.kind === 'training') {
      return { kind: 'assigned', assignmentKind: null, assignmentId: null, label: `${context.assignment.label} · Returns week ${context.assignment.expectedReturnWeek}`, reason: null }
    }
    if (context.assignment.kind === 'television') {
      return { kind: 'assigned', assignmentKind: null, assignmentId: null, label: 'Television · ' + context.assignment.label, reason: null }
    }
    return {
      kind: 'assigned',
      assignmentKind: context.assignment.kind,
      assignmentId: context.assignment.assignmentId,
      label: context.assignment.label,
      reason: null,
    }
  }
  if (context.kind === 'ambiguous') {
    return {
      kind: 'ambiguous',
      assignmentKind: null,
      assignmentId: null,
      label: null,
      reason: 'Current work could not be determined from the studio records.',
    }
  }
  const shift = lotUpkeepForecast(state, talentId)
  if (shift?.kind === 'upkeep' || shift?.kind === 'engaged') {
    return { kind: 'assigned', assignmentKind: null, assignmentId: null, label: shift.label, reason: null }
  }
  return { kind: 'available', assignmentKind: null, assignmentId: null, label: null,
    reason: shift?.label ?? 'No current assignment.' }
}

function buildPresence(input: ProfileInputs): BridgePersonPresenceSnapshot {
  if (input.withheldReason !== null && input.presence === null) {
    return {
      onLot: false,
      engagement: null,
      credit: null,
      facilityId: null,
      facilityName: null,
      blockedReason: null,
      canLocate: false,
      locateReason: `Presence withheld: ${input.withheldReason}`,
    }
  }
  const p = input.presence
  if (p === null) {
    return {
      onLot: false,
      engagement: null,
      credit: null,
      facilityId: null,
      facilityName: null,
      blockedReason: null,
      canLocate: false,
      locateReason: 'Not on the lot this week.',
    }
  }
  const engagement = ENGAGEMENTS.has(p.engagement) ? (p.engagement as BridgePersonPresenceSnapshot['engagement']) : null
  return {
    onLot: true,
    engagement,
    credit: p.credit,
    facilityId: p.site,
    facilityName: p.site === null ? null : (input.facilityNameById.get(p.site) ?? null),
    blockedReason: p.blockedReason,
    canLocate: true,
    locateReason: null,
  }
}

function buildCareer(input: ProfileInputs, root: GameState['television'], talentId: string): BridgePersonCareerSnapshot {
  const principalRows: BridgePersonCareerRowSnapshot[] = [...input.events]
    .sort((a, b) => b.releaseWeek - a.releaseWeek || (a.eventId < b.eventId ? -1 : 1))
    .slice(0,24)
    .map((e) => ({
      eventId: e.eventId,
      filmId: e.filmId,
      filmTitle: e.filmTitle,
      releaseWeek: e.releaseWeek,
      releaseDateLabel: campaignDate(e.releaseWeek).label,
      genre: e.genre,
      roleLabel: ROLE_LABEL[e.role] ?? e.role,
      discipline: e.discipline,
      ovrBefore: e.ovrBefore,
      ovrAfter: e.ovrAfter,
      starPowerBefore: e.starPowerBefore,
      starPowerAfter: e.starPowerAfter,
      starPowerDelta: e.starPowerDelta,
      genreExpBefore: e.genreExpBefore === 0 ? 0 : e.genreExpBefore,
      genreExpAfter: e.genreExpAfter === 0 ? 0 : e.genreExpAfter,
      reasonCodes: [...e.reasonCodes],
      resultAvailable: input.resultIds.has(e.filmId),
    }))
  const rows = input.background.length ? [...principalRows, ...input.background]
    .sort((a,b) => b.releaseWeek-a.releaseWeek || (a.eventId < b.eventId ? -1 : 1)).slice(0,24) : principalRows
  const eventCount = input.events.length + input.background.length + input.namedPartCredits.length
  const creditsWithoutEvents = Math.max(0, input.credits - eventCount)
  let provenance: BridgePersonCareerSnapshot['provenance']
  let notice: string | null
  if (rows.length === 0 && input.credits === 0) {
    if (input.uncapturedFilms > 0) {
      provenance = 'notRecorded'
      notice = `Not recorded: ${String(input.uncapturedFilms)} earlier ${input.uncapturedFilms === 1 ? 'film has' : 'films have'} no captured participants, so this person's part in them is unknown.`
    } else {
      provenance = 'none'
      notice = null
    }
  } else if (creditsWithoutEvents > 0) {
    provenance = 'partial'
    notice = `Partial attribution: ${String(creditsWithoutEvents)} credited ${creditsWithoutEvents === 1 ? 'film has' : 'films have'} no recorded career change (pre-history save).`
  } else {
    provenance = 'recorded'
    notice = null
  }
  const latest = input.television[0]
  const televisionNotice = latest
    ? `Television: ${latest.seriesTitle}, ${latest.workLabel.toLowerCase()} · ${latest.roleLabel} · Delivered week ${latest.deliveredWeek}.`
      + (input.television.length > 1 ? ` Open the Industry record for all ${input.television.length} delivered season credits.` : '')
    : null
  const coverage=[televisionNotice,notice,eventCount>24?`Showing the latest 24 of ${eventCount} recorded career changes. Open the Industry record for the complete filmography.`:null,
    input.authoredCredits>0?`${input.authoredCredits} separately labelled authored starting credits are in the Industry record; they did not replay career growth in this campaign.`:null].filter(Boolean).join(' ')
  return { rows, ...(input.namedPartCredits.length ? { namedPartCredits: input.namedPartCredits.slice(0,24) } : {}),
    ...(input.television.length ? { television: input.television.slice(0,24).map(credit => {
      const audienceRecognition = tvAudienceRecognition(root, credit.seasonId, talentId)
      return audienceRecognition ? { ...credit, audienceRecognition } : credit
    }) } : {}), creditsWithoutEvents, uncapturedFilms: input.uncapturedFilms, provenance, provenanceNotice: coverage||null }
}

function decideAttention(
  employment: BridgePersonEmploymentSnapshot,
  work: BridgePersonWorkSnapshot,
  presence: BridgePersonPresenceSnapshot,
  week: number,
  lifecycle: BridgePersonLifecycle,
  marketCase: BridgeMarketCaseSnapshot | null,
): BridgePersonAttentionSnapshot {
  // Highest tier first; one reason per person.
  if (work.kind === 'ambiguous') {
    return { tier: 'blocking', reason: work.reason, cohort: 'work-ambiguous' }
  }
  if (presence.onLot && presence.blockedReason !== null) {
    return { tier: 'attention', reason: presence.blockedReason, cohort: 'presence-blocked' }
  }
  if (marketCase?.retirementExtension?.viewerCanOffer) {
    return { tier: 'decision', reason: 'One final retirement extension may be offered by your studio.', cohort: 'retirement-extension' }
  }
  if (lifecycle.status === 'finishing_commitments') return { tier: 'info', reason: lifecycle.line, cohort: 'finishing-commitments' }
  if (lifecycle.status === 'announced' && lifecycle.announcedWeek !== null && week >= lifecycle.announcedWeek && week - lifecycle.announcedWeek < 13) {
    return { tier: 'info', reason: lifecycle.line, cohort: 'retirement-announced' }
  }
  if (lifecycle.status !== 'active') return { tier: null, reason: null, cohort: null }
  const c = employment.contract
  if (c !== null) {
    if (c.renewalOpen) {
      return {
        tier: 'decision',
        reason: `Renewal window open — contract ends Week ${String(c.endWeekExclusive)}.`,
        cohort: 'renewal-open',
      }
    }
    if (c.remainingWeeks <= CONTRACT_HORIZONS_WEEKS.attention) {
      return {
        tier: 'attention',
        reason: `Contract ends in ${String(c.remainingWeeks)} weeks (Week ${String(c.endWeekExclusive)}).`,
        cohort: 'contract-ends-26',
      }
    }
    if (c.remainingWeeks <= CONTRACT_HORIZONS_WEEKS.info) {
      return {
        tier: 'info',
        reason: `Contract ends within a year (Week ${String(c.endWeekExclusive)}).`,
        cohort: 'contract-ends-52',
      }
    }
  }
  void week
  return { tier: null, reason: null, cohort: null }
}

function buildRoster(state: GameState, profiles: BridgePersonProfileSnapshot[]): BridgeRosterSnapshot {
  const rows: BridgeRosterRowSnapshot[] = profiles.filter(p => p.lifecycle.status !== 'retired').map((p) => {
    const primary = p.disciplines.find((d) => d.isPrimary)!
    const population: BridgeRosterRowSnapshot['population'] =
      p.employment.status === 'contracted'
        ? 'employed'
        : p.employment.status === 'engagedFreelancer' || p.employment.status === 'availableFreelancer'
          ? 'freelancer'
          : 'known'
    return {
      lifecycleStatus: p.lifecycle.status, lifecycleLine: p.lifecycle.line,
      talentId: p.talentId,
      name: p.name,
      nameShared: p.nameShared,
      profession: p.profession,
      professionLabel: p.professionLabel,
      careerIdentityLabel: p.careerIdentityLabel,
      ovr: primary.ovr,
      ovrDiscipline: primary.discipline,
      ovrDisciplineLabel: primary.label,
      ovrTier: primary.tier,
      ovrByDiscipline: p.disciplines.map((d) => ({ discipline: d.discipline, label: d.label, ovr: d.ovr })),
      starPower: p.starPower,
      starRecognition: p.starRecognition,
      specialtyLine: p.specialtyLine,
      currentWork: p.work.kind === 'assigned' ? (p.work.label ?? '') : p.work.kind === 'ambiguous' ? 'Unknown' : p.lifecycle.status === 'finishing_commitments' ? 'Finishing existing commitments' : 'Available',
      availability: p.employment.availability,
      status: p.employment.status,
      contractLine: contractLine(p.employment),
      contractEndWeek: p.employment.contract?.endWeekExclusive ?? null,
      attentionTier: p.attention.tier,
      attentionReason: p.attention.reason,
      canLocate: p.presence.canLocate,
      population,
      worldStatusLine: p.worldRoute.statusLine,
    }
  })
  const employeeIds = new Set(rows.filter(row => row.population === 'employed').map(row => row.talentId))
  const employees = state.talent.filter(person => employeeIds.has(person.id))
  const reports = employeeDevelopment(state, employees)
  const throughWeek = state.market.tick
  return {
    ...submissionRosterSnapshot(state),
    outreach: outreachRosterSnapshot(state),
    training: trainingRosterSnapshot(state),
    recentStarBreakthroughs: recentStudioStarBreakthroughs(state),
    development: {
      fromWeek: Math.max(0, throughWeek - EMPLOYEE_DEVELOPMENT_WEEKS + 1), throughWeek,
      rows: [...employeeIds].map(talentId => ({ talentId, ...reports.get(talentId)! })),
    },
    rows,
    counts: {
      employed: rows.filter((r) => r.population === 'employed').length,
      freelancer: rows.filter((r) => r.population === 'freelancer').length,
      known: rows.filter((r) => r.population === 'known').length,
      withAttention: rows.filter((r) => r.attentionTier !== null).length,
    },
  }
}

function contractLine(employment: BridgePersonEmploymentSnapshot): string {
  const c = employment.contract
  if (c !== null) return `Under contract through Week ${String(c.endWeekExclusive)} · ${c.renewalLine}`
  switch (employment.status) {
    case 'engagedFreelancer':
      return 'Freelancer · engaged on one film'
    case 'availableFreelancer':
      return 'Freelancer · available'
    case 'freeAgent':
      return 'Free agent · no contract'
    default:
      return 'No contract'
  }
}

const COHORT_LABEL: Record<string, { label: string; tier: BridgePersonAttentionTier; order: number }> = {
  'work-ambiguous': { label: 'Current work could not be determined', tier: 'blocking', order: 0 },
  'presence-blocked': { label: 'Blocked on the lot this week', tier: 'attention', order: 1 },
  'retirement-extension': { label: 'One final retirement extension', tier: 'decision', order: 1.1 },
  'finishing-commitments': { label: 'Finishing existing commitments', tier: 'info', order: 1.2 },
  'retirement-announced': { label: 'Retirement announced', tier: 'info', order: 1.3 },
  'renewal-open': { label: 'Renewal window open', tier: 'decision', order: 2 },
  'contract-ends-26': { label: 'Contracts ending within 26 weeks', tier: 'attention', order: 3 },
  'contract-ends-52': { label: 'Contracts ending within a year', tier: 'info', order: 4 },
}

function buildAttention(profiles: BridgePersonProfileSnapshot[], week: number): BridgePeopleAttentionSnapshot {
  const byCohort = new Map<string, string[]>()
  for (const p of profiles) {
    if (p.attention.cohort === null) continue
    const list = byCohort.get(p.attention.cohort) ?? []
    list.push(p.talentId)
    byCohort.set(p.attention.cohort, list)
  }
  const cohorts = [...byCohort.entries()]
    .map(([key, talentIds]) => ({ key, label: COHORT_LABEL[key]!.label, tier: COHORT_LABEL[key]!.tier, talentIds }))
    .sort((a, b) => COHORT_LABEL[a.key]!.order - COHORT_LABEL[b.key]!.order)
  return { cohorts, currentWeek: week }
}

// ── P14A.1 — the Profile's market case block (companion §2.1.3/§2.1.5/§2.1.11) ─
//
// The thin player surface of A.1 and nothing more: no workspace (A.2), no world route
// (A.3), no Pulse fold. Every fact below is the engine's own, read at the CURRENT week:
// the case and its derived decision week (`caseForTalent`), what this viewer may lawfully
// know (`caseDisclosure` — the viewer's own figures re-derived at the read week, every
// other issuer's premium tier, salary and bonus the literal `UNKNOWN` marker), and the
// person's public preference facts (`publicPriorityOrder` / `publicPreferredTerm`).
// Nothing here is persisted and nothing is invented: a competing studio's real numbers
// are not read, not rounded, not banded and not estimated anywhere in this module.

/**
 * §2.1.11 interrupts "for a decision week crossing the configured stop horizon". The
 * companion configures no NUMBER, and this bridge has no multi-week run control: the
 * session advances exactly ONE authoritative week per `advanceWeek` intent and stops on
 * a decision. Read under that existing convention, the horizon is one week — the last
 * week on which the player can still act before the decision week is crossed. If the
 * Owner later configures a wider horizon this constant is the single place it moves.
 */
export const MARKET_DECISION_STOP_HORIZON_WEEKS = 1

/** The three outcomes the settlement step itself produces (`settleCase`); an invalidated
 * case was closed by a release, which is not a settlement. */
const SETTLEMENT_OUTCOMES = new Set(['settled', 'declined', 'expired'])

const DESCRIPTOR_LABEL: Record<string, string> = {
  compensation: 'compensation',
  term: 'term length',
  standing: 'studio standing',
  incumbency: 'staying where they are',
  // P14B.1: D3 and D4 joined the engine's own public order at T2 — an unproven
  // person now weighs `opportunity` FIRST, so both need a published phrase here.
  opportunity: 'the opportunity offered',
  trust: 'a studio’s record with them',
  // P14B.5: D5 joined the public order at index 2 (unproven) / 3 (proven), so the
  // `line` VALUE (which reads [0]/[1]) does not move; the record stays total.
  relationships: 'friends on the roster',
}

const unbox = (value: Disclosed<number>): number | null => (value === UNKNOWN ? null : value)

/** Has this issuer already replaced an earlier proposal on this case? A.1 persists no
 * per-viewer read-state, so "terms revised after review" is derived from the REVISION
 * itself: a second `proposalSubmitted` receipt from the same studio inside the open span
 * (the limit is recorded — a revision the player has already read still shows). */
function hasRevised(state: GameState, view: MarketCaseView, studioId: string): boolean {
  let count = 0
  for (const receipt of state.talentMarket.receipts) {
    if (receipt.kind !== 'proposalSubmitted') continue
    if (receipt.talentId !== view.talentId || receipt.studioId !== studioId) continue
    if (receipt.week < view.openedWeek) continue
    count += 1
    if (count > 1) return true
  }
  return false
}

/** The engine's own dry run: would re-submitting this exact proposal be refused NOW?
 * (UX-014's live response window — most often the D-12 gate on the bonus.) */
function proposalWouldFailNow(state: GameState, proposal: { talentId: string; issuerStudioId: string; termWeeks: number; premiumTier: number }): boolean {
  try {
    submitProposal(state, proposal)
    return false
  } catch {
    return true
  }
}

/** Exported for the P14A.2 workspace (`bridge/market.ts`), which gathers these same
 * rows across every case instead of re-deriving a second attention vocabulary. */
export function marketAttentionRows(
  state: GameState,
  view: MarketCaseView,
  viewerStudioId: string,
  week: number,
): BridgeMarketAttentionRowSnapshot[] {
  const rows: BridgeMarketAttentionRowSnapshot[] = []
  const add = (cause: BridgeMarketAttentionRowSnapshot['cause'], reason: string): void => {
    rows.push({ cause, talentId: view.talentId, reason })
  }
  if (latestCaseIsExtension(state, view.talentId)) {
    const extension = retirementExtensionFields(state, view.talentId, viewerStudioId, week).retirementExtension
    if (extension?.viewerCanOffer) {
      add('retirementExtensionOpen', `One final extension may be offered before Week ${view.decisionWeek}; the contract would end in Week ${extension.endWeekExclusive}.`)
    } else if (view.subjectStudioId === viewerStudioId && SETTLEMENT_OUTCOMES.has(view.status)) {
      add('settlementCompleted', `The one final extension case closed in Week ${view.decisionWeek}.`)
    }
    return rows
  }
  const proposals = currentProposals(state, view.talentId)
  const mine = proposals.find((p) => p.issuerStudioId === viewerStudioId)
  // Interrupt only what is this studio's business: a case it has bid on, or one about
  // its own employee. Everything else is grouped, not interrupted (§2.1.11).
  if (mine === undefined && view.subjectStudioId !== viewerStudioId) return rows
  const open = caseOpenForTalent(state, view.talentId, week)
  if (open && view.decisionWeek - week <= MARKET_DECISION_STOP_HORIZON_WEEKS) {
    add('decisionWeekNear', `This case decides in Week ${String(view.decisionWeek)} — the next week crosses it.`)
  }
  if (mine !== undefined) {
    const others = proposals.filter((p) => p.issuerStudioId !== viewerStudioId)
    if (others.some((p) => p.submittedWeek >= mine.submittedWeek)) {
      add('newCompetingProposal', 'Another studio has a competing proposal on this case.')
    }
    if (others.some((p) => hasRevised(state, view, p.issuerStudioId))) {
      add('termsRevised', 'A competing studio has revised its proposal on this case.')
    }
    if (open && proposalWouldFailNow(state, mine)) {
      add('proposalWouldFail', 'Your proposal would be refused if it were submitted this week.')
    }
  }
  if (SETTLEMENT_OUTCOMES.has(view.status)) {
    add('settlementCompleted', `This case closed in Week ${String(view.decisionWeek)}.`)
  }
  return rows
}

/**
 * The case block for one person as ONE studio may lawfully see it, or null when the
 * engine holds no case for them (a free agent, a person in term, a world with no
 * industry, and every state a migration lifted — the V27→V28 lift never fabricates a
 * case, so a converted save reads null here until discovery runs).
 */
function ownTrailerForProposal(state: GameState, issuer: string, talentId: string) {
  const placementId = currentProposals(state, talentId).find(row => row.issuerStudioId === issuer)?.trailerPlacementId
  return placementId === undefined ? {} : { trailerPlacementId: placementId }
}

export function marketCaseProjection(
  state: GameState,
  talentId: string,
  viewerStudioId: string,
  week: number = state.market.tick,
): BridgeMarketCaseSnapshot | null {
  if (state.hollywood === null) return null
  const view = caseForTalent(state, talentId, week)
  if (view === null) return null
  const disclosure = caseDisclosure(state, talentId, viewerStudioId, week)
  const studios = state.hollywood.identities
  const proposals: BridgeMarketProposalSnapshot[] = disclosure.proposals.map((row) => {
    const common = {
      issuerStudioId: row.issuerStudioId,
      issuerStudioName: studios.find(studio => studio.studioId === row.issuerStudioId)?.name ?? row.issuerStudioId,
      submittedWeek: row.submittedWeek,
      termWeeks: row.termWeeks,
      effectiveWeek: row.effectiveWeek,
    }
    const premiumTier = unbox(row.premiumTier)
    const annualSalary = unbox(row.annualSalary)
    const signingBonus = unbox(row.signingBonus)
    // P14B.1: the promise travels on the SAME disclosure test as the figures — the
    // engine set both from one issuer check, so a competing row can only say UNKNOWN.
    return premiumTier === null || annualSalary === null || signingBonus === null
      ? { disclosure: 'undisclosed' as const, ...common, premiumTier: UNKNOWN, annualSalary: UNKNOWN, signingBonus: UNKNOWN, promise: UNKNOWN }
      : { disclosure: 'own' as const, ...common, premiumTier, annualSalary, signingBonus, promise: unboxPromise(row.promise),
          ...ownTrailerForProposal(state, row.issuerStudioId, talentId) }
  })
  const person = state.talent.find(target => target.id === talentId)
  const lifecycle = retirementExtensionFields(state, talentId, viewerStudioId, week)
  const mayPropose = caseOpenForTalent(state, talentId, week) && marketEligibility(state, talentId, week).proposers.includes(viewerStudioId)
  const canOfferTrailer = mayPropose && viewerStudioId === state.hollywood.playerStudioId && person && starTitle(person.fame) && !lifecycle.retirementExtension
  const trailerOffers = canOfferTrailer ? TUNING.CONTRACT_TERM_OPTIONS.flatMap(termWeeks =>
    starTrailerBoard(state, talentId, view.decisionWeek, termWeeks).map(({status, ...option}) => ({...option, termWeeks}))) : []
  const priorityOrder = [...publicPriorityOrder(state, talentId)]
  const preferredTermWeeks = publicPreferredTerm(state, talentId)
  return {
    talentId: view.talentId,
    ...(canOfferTrailer ? { trailerOffers, trailerPreference: TRAILER_PREFERENCE } : {}),
    ...lifecycle,
    termWeeksOptions: !mayPropose ? [] : lifecycle.retirementExtension ? [lifecycle.retirementExtension.requiredTermWeeks] : [...TUNING.CONTRACT_TERM_OPTIONS],
    premiumTierOptions: mayPropose ? [...TUNING.MARKET_PREMIUM_TIERS] : [],
    subjectStudioId: view.subjectStudioId,
    status: view.status,
    decisionWeek: view.decisionWeek,
    // The same authoritative campaign calendar Industry and the Profile already speak.
    decisionWeekLabel: campaignDate(view.decisionWeek).label,
    preferences: {
      priorityOrder,
      preferredTermWeeks,
      // P14B.4: the engine's own public archetype reader, never a second copy.
      preferredOpportunity: publicPreferredOpportunity(state, talentId),
      line: `Prefers terms of ${contractTermLabel(preferredTermWeeks)} · Weighs ${DESCRIPTOR_LABEL[priorityOrder[0] ?? 'compensation']!} first, then ${DESCRIPTOR_LABEL[priorityOrder[1] ?? 'term']!}`,
    },
    proposals,
    attentionRows: [
      ...marketAttentionRows(state, view, viewerStudioId, week),
      ...promiseAttentionRows(state, viewerStudioId, week, talentId),
    ],
    settlementReasons: latestCaseIsExtension(state, talentId)
      ? [...(extensionTerminalReceipt(state, talentId)?.kind === 'settled' ? extensionTerminalReceipt(state, talentId)!.reasons : [])]
      : [...disclosure.settlementReasons],
    // P14B.1 §4.5: the public descriptor label for THIS viewing studio, derived on
    // read through the engine's own service. The Profile carries its driver text.
    trustLabel: trustDescriptor(state, talentId, viewerStudioId, week).label,
    promiseHistory: promiseHistoryFor(state, talentId, viewerStudioId),
  }
}
