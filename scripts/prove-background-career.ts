// Replays one scouted actor's career from founding through her first release above 60
// Star Power and an alternate studio's first Star title above 70. The slates contain producer decisions.
// Run npm run proof:background-career from the repository root.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { applyActions, exportSave, importSave, makeSave, migrateToLive, tick } from '../src/core/index.js'
import { activeContract, contractOffer, renewalWindowOpen } from '../src/core/employment.js'
import { openMarketCaseFor, proposalDraft, submitProposal } from '../src/core/talentMarket.js'
import { sameSubject } from '../src/core/rights.js'
import { rightsDeskView, saleOfferRefusal } from '../src/core/rightsDesk.js'
import { roleOVR } from '../src/core/talentSummary.js'
import { starRecognition, recentStudioStarBreakthroughs } from '../src/core/starRecognition.js'
import type { Action, GameState, Genre } from '../src/core/types.js'
import { backgroundProspect, releaseFilm, shootingWeek } from '../tests/helpers/background-film.js'
import { greenlightPayload } from '../tests/helpers/p16-fixtures.js'

const actor = backgroundProspect
const cast = { lead: actor, antagonist: 't-act-02', support: 't-act-23' }
const writerId = 't-wri-03'
const directorId = 'intake-0-director'
const craftIds = ['t-cra-07']
const shape = { opening: 'mysteryHook', midpoint: 'revelation', ending: 'bittersweet' } as const

// Commission week, market concept (null commissions a new comedy), production budget,
// marketing spend. The studio picked these from its script board and package forecasts.
// Later originals join the film library in order. The final package uses a less costly
// ready-to-commission premise while the studio waits for its previous theatrical run.
type FilmDecision = readonly [week: number, concept: string | null, production: number, marketing: number, originalGenre?: Genre]
const SLATE: readonly FilmDecision[] = [
  [104, 'c-09', 4_121_907, 1_196_605],
  [114, 'c-25', 1_814_883, 539_671],
  [124, 'c-04', 3_166_318, 568_597],
  [134, 'c-11', 3_440_130, 590_577],
  [144, 'c-27', 3_824_664, 1_110_723],
  [154, 'c-16', 3_943_631, 1_092_766],
  [164, null, 3_086_197, 1_447_435],
  [176, 'c-24', 3_436_402, 1_019_521],
  [186, 'c-06', 2_745_149, 956_778],
  [196, null, 2_586_072, 1_336_186],
  [208, 'c-23', 3_178_375, 934_733],
  [218, 'c-07', 2_314_975, 853_104],
  [228, null, 3_433_530, 1_299_218],
  [240, null, 3_982_745, 1_328_886],
  [252, null, 3_593_836, 1_255_188],
  [264, null, 4_211_959, 1_322_672],
  [276, null, 3_848_673, 1_235_248],
  [291, null, 3_467_269, 1_145_566],
  [303, null, 2_747_857, 1_064_256],
  [315, null, 3_176_047, 1_028_236],
  [327, null, 3_534_452, 1_023_093],
  [339, null, 1_949_226, 908_299],
  [350, null, 3_012_029, 878_693],
  [361, null, 4_795_109, 1_093_276],
  [372, null, 3_026_406, 809_065],
  [383, null, 3_723_317, 840_141],
  [394, null, 2_415_832, 709_356],
  [410, 'c-14', 2_414_412, 690_859],
]

function reload(state: GameState): GameState {
  return migrateToLive(importSave(exportSave(makeSave(state)))).state
}

function observe(state: GameState) {
  const talent = state.talent.find(person => person.id === actor)!
  return {
    week: state.market.tick, age: talent.age, starPower: talent.fame, acting: roleOVR(talent, 'acting'),
    credits: talent.workHistory.acting, salary: activeContract(state, actor)!.annualSalary,
    oneYearAsk: contractOffer(state, actor, 52).annualSalary,
  }
}

function advanceProductionWeek(state: GameState): GameState {
  const owner = state.hollywood!.playerStudioId
  const week = state.market.tick
  for (const contract of state.contracts) {
    const { talentId } = contract
    if (!renewalWindowOpen(contract, week) || !openMarketCaseFor(state, talentId)) continue
    if (state.talentMarket.proposals.some(p => p.talentId === talentId && p.issuerStudioId === owner)) continue
    state = submitProposal(state, { issuerStudioId: owner, talentId, termWeeks: 208, premiumTier: 1.25 })
  }
  for (const film of state.studio.activeProductions) {
    const workflow = () => state.operations.workflows.find(w => w.productionId === film.id)
    if (workflow()?.blocker?.kind === 'set-unavailable' && !state.sets.some(s => s.status === 'under-construction')) {
      const set = state.sets.find(s => s.status === 'standing' && s.condition < 30)
      if (set) state = applyActions(state, [{ kind: 'repairSet', setId: set.id }])
    }
    if (workflow()?.shootingTask?.status === 'unassigned') {
      state = applyActions(state, [{ kind: 'assignShootingDirector', productionId: film.id, directorId: film.directorId }])
    }
    if (workflow()?.shootingTask?.status === 'blocked') state = applyActions(state, [{ kind: 'clearSceneryLoadIn', productionId: film.id }])
    if (workflow()?.shootingTask?.status === 'ready') state = applyActions(state, [{ kind: 'scheduleShootingTake', productionId: film.id }])
  }

  // Finance the last productions by offering the most valuable eligible library title at
  // 75% of its public valuation. The rival independently decides and pays on the next tick.
  if (week >= 390 && state.studio.cash < 9_000_000) {
    const desk = rightsDeskView(state)
    const title = desk.titles.filter(t => t.value && !t.saleRefusal)
      .sort((a, b) => b.value! - a.value!)
      .find(t => !state.rights.offers.some(o => o.status === 'rejected' && sameSubject(o.instrument.subject, t.subject)))
    if (title) {
      const price = Math.floor(title.value! * 0.75)
      const buyer = desk.counterparties.find(c => !saleOfferRefusal(state, c.studioId, title.subject, price))
      if (buyer) state = applyActions(state, [{ kind: 'makeRightsOffer', offer: {
        counterpartyId: buyer.studioId, direction: 'sell', instrument: { kind: 'title', subject: title.subject }, price,
      } }])
    }
  }
  const next = tick(state, { develop: true })
  assert.ok(activeContract(next, actor), `Player lost the performer at week ${next.market.tick}`)
  return next
}

function produce(
  state: GameState, [week, conceptId, negative, marketing, originalGenre = 'comedy']: FilmDecision,
  writer = writerId, craft = craftIds,
): GameState {
  while (state.market.tick < week) state = advanceProductionWeek(state)
  assert.equal(state.market.tick, week)
  const concept = conceptId === null ? null : state.concepts.find(c => c.id === conceptId)
  if (conceptId !== null) assert.ok(concept)
  const genre = concept?.genre ?? originalGenre
  const promise = { genre, intendedSegments: ['adult' as const], ranges: {
    intimacy: [-0.35, 0.65] as [number, number], tonalWeight: [-0.3, 0.7] as [number, number],
    kineticEnergy: [-0.65, 0.35] as [number, number],
  } }
  const commission: Action = conceptId === null
    ? { kind: 'commissionOriginalScreenplay', screenplay: { writerId: writer, genre, shape, promise } }
    : { kind: 'commissionScript', project: { conceptId, writerId: writer, shape, promise } }
  state = applyActions(state, [commission])
  const projectId = state.scriptDevelopment.projects.at(-1)!.id
  while (state.scriptDevelopment.projects.at(-1)!.status !== 'review') {
    assert.ok(state.market.tick < week + 12, 'The writer never delivered the screenplay')
    state = advanceProductionWeek(state)
  }
  state = applyActions(state, [
    { kind: 'acceptScript', projectId },
    { kind: 'greenlightScriptProject', production: { projectId, directorId, craftIds: craft, cast, budget: { negative, marketing } } },
  ])
  const productionId = state.studio.activeProductions[0]!.id
  while (state.studio.activeProductions[0]!.remainingTicks !== 1) {
    assert.ok(state.market.tick < week + 30, 'The film never reached release review')
    state = advanceProductionWeek(state)
  }
  return advanceProductionWeek(applyActions(state, [{ kind: 'commitPictureToRelease', productionId }]))
}

const { s: founded, film } = shootingWeek()
const initial = observe(founded)
assert.equal(initial.age, 18)
assert.equal(initial.starPower, 3)
assert.equal(initial.credits, 0)

let game = applyActions(founded, [{ kind: 'bookBackgroundActor', productionId: film, talentId: actor }])
game = releaseFilm(tick(game, { develop: true }), film)
const extra = observe(game)
const background = game.backgroundCalls![0]!.credit!
assert.equal(background.filmTitle, 'Song of the Meridian')
assert.equal(extra.credits, 1)

const principals = game.studio.releasedFilms[0]!.participants!
for (const role of ['support', 'lead'] as const) {
  const choice = greenlightPayload(game, game.concepts[game.studio.releasedFilms.length]!)
  const originalCast = principals.cast
  game = applyActions(game, [{ kind: 'greenlight', production: {
    ...choice, writerId: principals.writer.talentId, directorId: principals.director.talentId,
    craftIds: principals.craft.map(person => person.talentId),
    cast: { lead: originalCast.lead.talentId, antagonist: originalCast.antagonist.talentId, support: originalCast.support.talentId, [role]: actor },
  } }])
  game = reload(releaseFilm(game, game.studio.activeProductions[0]!.id))
  assert.equal(game.careerEvents.filter(event => event.talentId === actor).at(-1)!.role, role)
}
const firstLead = observe(game)
assert.equal(firstLead.salary, initial.salary)
assert.ok(firstLead.oneYearAsk > initial.oneYearAsk)

const previous = activeContract(game, actor)!
while (!renewalWindowOpen(previous, game.market.tick)) game = tick(game, { develop: true })
const owner = game.hollywood!.playerStudioId
const submitted = game.market.tick
assert.ok(openMarketCaseFor(game, actor))
const proposal = proposalDraft(game, owner, actor, 52, 1.25)
game = reload(submitProposal(game, { issuerStudioId: owner, talentId: actor, termWeeks: 52, premiumTier: 1.25 }))
assert.deepEqual(activeContract(game, actor), previous)
while (game.market.tick < previous.endWeekExclusive) game = tick(game, { develop: true })
game = reload(game)
const renewal = activeContract(game, actor)!
assert.equal(renewal.startWeek, 104)
assert.equal(renewal.annualSalary, 231_439)
assert.equal(renewal.endWeekExclusive, 156)
assert.equal(game.ledger.find(e => e.week === renewal.startWeek && e.talentId === actor && e.kind === 'signingBonus')!.amount, -renewal.signingBonus)
assert.ok(game.talentMarket.receipts.some(e => e.week === renewal.startWeek && e.talentId === actor && e.studioId === owner && e.kind === 'settled'))

game = applyActions(game, [{ kind: 'activateStudioOperations' }, { kind: 'activateScriptDevelopment' }, { kind: 'activateCastingSessions' }])
for (const talentId of [cast.antagonist, cast.support, writerId, directorId, ...craftIds]) {
  game = applyActions(game, [{ kind: 'signContract', talentId, termWeeks: 208 }])
}
// Both histories share the same first 15 films, including the normal background call and renewal.
const studioChange = SLATE.findIndex(([week]) => week === 228)
assert.notEqual(studioChange, -1)
for (const choices of SLATE.slice(0, studioChange)) game = produce(game, choices)
const sharedStudio = game
for (const choices of SLATE.slice(studioChange)) game = produce(game, choices)
game = reload(game)
const current = observe(game)
const leadCredits = game.careerEvents.filter(e => e.talentId === actor && e.role === 'lead')
const crossing = leadCredits.find(e => e.starPowerBefore < 60 && e.starPowerAfter >= 60)!
assert.equal(crossing.filmId, 'prod-0411')
assert.equal(crossing.filmTitle, 'The Forgotten Undertaker')
assert.equal(game.market.tick, 420)
assert.equal(current.age, 26)
assert.equal(current.credits, 31)
assert.equal(current.acting, 68)
assert.equal(current.salary, 843_798)
assert.equal(current.oneYearAsk, 925_493)
assert.equal(current.starPower, crossing.starPowerAfter)
assert.equal(game.backgroundCalls![0]!.credit!.filmTitle, background.filmTitle)
const contractHistory = game.hollywood!.employment
  .filter(e => e.studioId === owner && e.terms.talentId === actor)
  .map(e => e.terms)
assert.deepEqual(contractHistory.map(c => c.startWeek), [0, 104, 156, 364])
assert.deepEqual(contractHistory.map(c => c.annualSalary), [149_891, 231_439, 304_856, 843_798])
assert.equal(game.originalScreenplays.nextOrdinal, 17)
const sales = game.rights.transactions.filter(t => t.kind === 'titleSale' && t.payeeId === owner)
// A second producer keeps Alma and the director, hires a new writer and craft lead,
// and commissions a different slate. Earlier jobs, cash, bids and contractual terms carry forward.
const starSlate: readonly FilmDecision[] = [
  [228, null, 4_680_000, 1_820_000, 'drama'],
  [240, null, 4_680_000, 1_820_000, 'drama'],
  [252, null, 4_680_000, 1_820_000, 'drama'],
  [264, null, 4_680_000, 1_820_000, 'crime'],
  [276, null, 4_680_000, 1_820_000, 'drama'],
  [291, null, 4_680_000, 1_820_000, 'drama'],
  [303, 'c-18', 4_680_000, 1_820_000],
  [313, 'c-12', 4_680_000, 1_820_000],
  [323, null, 4_680_000, 1_820_000, 'drama'],
  [335, 'c-17', 4_680_000, 1_820_000],
  [345, null, 4_680_000, 1_820_000, 'drama'],
  [357, null, 4_607_303, 1_791_728, 'drama'],
  [369, 'c-14', 3_904_776, 1_518_524],
  [379, null, 2_999_951, 846_140, 'drama'],
  [391, 'c-19', 3_516_374, 1_367_478],
  [401, 'c-15', 3_454_437, 1_343_392],
  [411, 'c-13', 1_580_870, 814_388],
  [421, 'c-03', 3_320_485, 1_291_300],
  [431, null, 734_152, 510_174, 'drama'],
  [443, null, 1_367_244, 704_337, 'drama'],
  [455, 'c-21', 807_705, 561_286],
  [468, null, 725_027, 503_832, 'drama'],
  [480, null, 669_032, 464_920, 'drama'],
  [492, 'c-28', 632_622, 439_618],
  [502, 'c-22', 561_504, 390_198],
  [512, null, 494_807, 343_848, 'drama'],
  [524, null, 628_972, 324_015, 'drama'],
  [536, 'c-29', 273_446, 190_021],
  [546, 'c-05', 399_058, 205_575],
  [556, 'c-26', 268_381, 138_257],
]
let starStudio = sharedStudio
const newWriter = 'intake-1-writer'
const newCraftLead = 't-cra-03'
for (const [incoming, outgoing] of [[newWriter, writerId], [newCraftLead, craftIds[0]!]] as const) {
  starStudio = applyActions(starStudio, [
    { kind: 'signContract', talentId: incoming, termWeeks: 208 },
    { kind: 'releaseTalent', talentId: outgoing },
  ])
}
for (const decision of starSlate) starStudio = produce(starStudio, decision, newWriter, [newCraftLead])
starStudio = reload(starStudio)
const starCareer = observe(starStudio)
const title = starRecognition(starStudio, actor)
const first = title.firstBreakthrough
assert.equal(title.title, 'Star')
assert.ok(first)
assert.equal(first.filmTitle, 'Return to Regiment')
assert.equal(first.week, 565)
assert.equal(first.starPower, starCareer.starPower)
assert.equal(starCareer.credits, 45)
assert.equal(starCareer.age, 28)
assert.equal(starCareer.acting, 72)
assert.equal(starCareer.oneYearAsk, 1_178_278)
assert.ok(starStudio.studio.cash > 0)
assert.ok(recentStudioStarBreakthroughs(starStudio).some(row => row.talentId === actor && row.breakthrough.filmId === first.filmId))
assert.equal(starStudio.backgroundCalls?.find(row => row.talentId === actor)?.credit?.filmTitle, background.filmTitle)

const savePath = process.env.ALMA_STAR_SAVE_PATH
if (savePath) writeFileSync(savePath, exportSave(makeSave(starStudio)))

console.log(JSON.stringify({
  starCareer: { ...starCareer, breakthrough: first, treasury: starStudio.studio.cash },
  performer: game.talent.find(person => person.id === actor)!.name,
  seed: game.seed, initial, background: { film: background.filmTitle, ...extra }, firstLead,
  renewal: { submittedWeek: submitted, quotedAnnual: proposal.annualSalary, signed: renewal },
  contractHistory,
  crossing: { film: crossing.filmTitle, id: crossing.filmId, before: crossing.starPowerBefore, ...current },
  librarySales: { titles: sales.length, proceeds: sales.reduce((sum, tx) => sum + tx.amount, 0) },
  cashAfterRelease: game.studio.cash,
}, null, 2))
