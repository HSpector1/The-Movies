/** P13A/P13B: campaign-owned facts. P09 owns every player physical work record. */
export type TechnologyId = 'synchronized-sound' | 'lighting-control-01' | 'programmable-lighting-cues'
export type ResearchStatus = 'active' | 'paused' | 'cancelled' | 'completed'

/** One named occupancy of a Laboratory seat. History is retained; a release closes the row, never deletes it. */
export type ResearchSeat = {
  talentId: string
  laboratoryFacilityId: string
  assignedWeek: number
  releasedWeek: number | null
  /** The effective research grade when this assignment began. Earlier projects use their original staffing policy. */
  researchRating?: number
}
/** P13B-S2: one Laboratory's part of a worked project week — its own seats, its share of the funding, its raw output in 1/20,000 units. */
export type ResearchLabContribution = {
  laboratoryFacilityId: string
  seatTalentIds: string[]
  spend: number
  rawUnits: number
}
/**
 * One worked research week [week, week+1): the seats that earned it, the dollars
 * charged, and the project credit in 1/160,000 units (P13B-S2's rebased base, so
 * the cooperation rule `a + 0.625·b` is exact in integers). `labs` carries the
 * per-Laboratory breakdown; it is `null` only on a receipt written before
 * cooperation began whose seats spanned two Laboratories, where no split is known.
 */
export type ResearchWeekReceipt = {
  week: number
  seatTalentIds: string[]
  spend: number
  units: number
  labs: ResearchLabContribution[] | null
}
/** Immutable P13A single-Scientist prefix, proved by the frozen V20 validator before governed migration. */
export type ResearchLegacyPrefix = {
  scientistId: string
  throughWeek: number
  verifiedWork: number
  expenditure: number
}
/** Current49 producer-owned cancellation link. Absent on genuinely earlier/manual cancellations. */
export type ResearchAbsorptionCancellation = { absorptionId: string; week: number; priorStatus: 'active' | 'paused' }
export type ResearchProject = {
  id: string
  studioId: string
  technologyId: TechnologyId
  laboratoryFacilityId: string
  status: ResearchStatus
  budgetPerWeek: number
  verifiedWork: number
  expenditure: number
  startedWeek: number | null
  completedWeek: number | null
  seats: ResearchSeat[]
  weeks: ResearchWeekReceipt[]
  legacy: ResearchLegacyPrefix | null
  /** Only the current49 absorption producer may write this; frozen readers reject the extra field. */
  absorptionCancellation?: ResearchAbsorptionCancellation
}
export type TechnologyAccess = {
  studioId: string
  technologyId: TechnologyId
  route: 'research' | 'wait' | 'purchase' | 'acquired'
  chosenWeek: number
  acquiredWeek: number | null
  accessCost: number
  researchProjectId: string | null
  /** Current49 grant cites the retained original completed project; never an inventor entitlement. */
  acquiredKnowledge?: { absorptionId: string; sourceStudioId: string; sourceProjectId: string }
}
/**
 * P13B-S5: one priced line of an adoption. `physical` rows mirror the target P09
 * blueprint's own `installationComponents` one-to-one (so S6 can refund unused work
 * per component from the placement's progress); `existing` rows name work this
 * studio already owns and is therefore never charged for twice.
 */
export type TechnologyAdoptionComponent = {
  kind: 'access' | 'equipment' | 'site' | 'installation' | 'capture' | 'post'
  label: string
  cost: number
  weeks: number | null
  source: 'commercial' | 'first-prototype' | 'later-inventor' | 'existing' | 'physical'
  placementId: number | null
  equipmentAssetId: string | null
}
/**
 * P13B-S5: one durable equipment set this studio owns for one technology. Minted
 * once by the adoption that pays for it and never deleted; an UNHELD asset is
 * reused at $0 by a later adoption of the SAME technology, never re-credited.
 */
export type TechnologyEquipmentAsset = {
  id: string
  studioId: string
  technologyId: TechnologyId
  acquiredWeek: number
  source: 'first-prototype' | 'later-inventor' | 'commercial'
  cost: number
  holderAdoptionId: string | null
}
export type TechnologyAdoption = {
  id: string
  studioId: string
  technologyId: TechnologyId
  stageFacilityId: string
  /** Null exactly when this technology has no Post component at all (P13B-S5 lighting). */
  postFacilityId: string | null
  route: 'research' | 'purchase' | 'acquired'
  committedWeek: number
  operationalWeek: number | null
  /**
   * P13B-S6: the week this adoption's remaining physical work was cancelled, or
   * null. A cancelled adoption keeps its component rows, its `physicalProjectIds`
   * and its `equipmentAssetId` as history, holds no equipment asset, is skipped by
   * the weekly completion pass and can never become operational.
   */
  cancelledWeek: number | null
  equipmentCost: number
  installationCost: number
  physicalProjectIds: string[]
  prototypeProjectId: string | null
  components: TechnologyAdoptionComponent[]
  equipmentAssetId: string | null
  /** Current49 absorbed source keeps its paid equipment; this is not ordinary cancellation. */
  absorptionDisposition?: { absorptionId: string; week: number; kind: 'stoppedPending' }
}
export type ProductionTechnology = {
  studioId: string
  productionId: string
  method: 'silent' | 'synchronized-dialogue'
  adoptionId: string | null
  lockedWeek: number | null
}
/**
 * Technology root v4 (Save V24): the v3 corpus — seats across two Laboratories,
 * per-Laboratory receipt rows and the 1/160,000 project-credit base, with
 * `cooperationFromWeek` as the first week written under the cooperation law — plus
 * P13B-S5's durable equipment assets beside the component rows on each adoption.
 */
export type StudioTechnology = {
  version: 4
  recordingStartedWeek: number
  cooperationFromWeek: number
  projects: ResearchProject[]
  access: TechnologyAccess[]
  adoptions: TechnologyAdoption[]
  productions: ProductionTechnology[]
  /** P13B-S5: every equipment set this campaign's studios own. Never deleted. */
  equipment: TechnologyEquipmentAsset[]
  nextEquipmentId: number
}

/** Frozen P13B-S3 shape (technology root v3, Save V23): no component rows, no equipment assets, a Post on every adoption. */
export type TechnologyAdoptionV3 = Omit<TechnologyAdoption, 'postFacilityId' | 'components' | 'equipmentAssetId' | 'cancelledWeek' | 'route' | 'absorptionDisposition'> & { postFacilityId: string; route: 'research' | 'purchase' }
export type TechnologyAccessLegacy = Omit<TechnologyAccess, 'route' | 'acquiredKnowledge'> & { route: 'research' | 'wait' | 'purchase' }
export type StudioTechnologyV3 = Omit<StudioTechnology, 'version' | 'adoptions' | 'equipment' | 'nextEquipmentId' | 'access'> & { version: 3; adoptions: TechnologyAdoptionV3[]; access: TechnologyAccessLegacy[] }

/** Frozen P13B-S1 shape (technology root v2, Save V21): single-pool receipts over 1/20,000, no per-Laboratory rows. */
export type ResearchWeekReceiptV2 = Omit<ResearchWeekReceipt, 'labs'>
export type ResearchProjectV2 = Omit<ResearchProject, 'weeks' | 'absorptionCancellation'> & { weeks: ResearchWeekReceiptV2[] }
export type StudioTechnologyV2 = Omit<StudioTechnologyV3, 'version' | 'cooperationFromWeek' | 'projects'> & { version: 2; projects: ResearchProjectV2[] }

/** Frozen P13A shape (technology root v1, Save V20). Validated exactly as delivered; never written by the live engine. */
export type ResearchProjectV1 = Omit<ResearchProject, 'seats' | 'weeks' | 'legacy' | 'absorptionCancellation'> & { scientistId: string }
export type StudioTechnologyV1 = Omit<StudioTechnologyV2, 'version' | 'projects'> & { version: 1; projects: ResearchProjectV1[] }

export type TechnologyAction =
  | { kind: 'installAcousticInstruments'; laboratoryFacilityId: string }
  | { kind: 'recruitScientist'; laboratoryFacilityId: string; scientistId?: string }
  /** Earlier action records omitted the technology and team policy; replay them as flat-rate sound. New laboratory intents request a rated team. */
  | { kind: 'assignResearchScientist'; laboratoryFacilityId: string; scientistId: string; technologyId?: TechnologyId; useScientistRatings?: true }
  | { kind: 'releaseResearchSeat'; projectId: string; scientistId: string }
  | { kind: 'beginResearch'; projectId: string; budgetPerWeek: number }
  | { kind: 'setResearchBudget'; projectId: string; budgetPerWeek: number }
  | { kind: 'pauseResearch'; projectId: string }
  | { kind: 'cancelResearch'; projectId: string }
  | { kind: 'resumeResearch'; projectId: string }
  | { kind: 'waitForTechnology'; technologyId: TechnologyId }
  | { kind: 'purchaseTechnology'; technologyId: TechnologyId }
  /** P13A intent, retained: `adoptTechnology` for synchronized sound, by its own name. */
  | { kind: 'adoptSynchronizedSound'; stageFacilityId: string; postFacilityId: string }
  /** P13B-S5: the per-technology adoption. Lighting refuses a `postFacilityId`; sound requires one unless an operational sound Post already stands. */
  | { kind: 'adoptTechnology'; technologyId: TechnologyId; stageFacilityId: string; postFacilityId?: string }
  | { kind: 'setProductionTechnology'; productionId: string; method: ProductionTechnology['method']; adoptionId: string | null }
