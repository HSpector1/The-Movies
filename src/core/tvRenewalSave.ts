import { weeklySalary } from './employment.js'
import { TV_FIRST_SEASON_RULESET, TV_SECOND_SEASON_RULESET } from './tvTypes.js'
import type { TelevisionRoot } from './tvTypes.js'
import type { GameState } from './types.js'

const dealKeys = ['id', 'firstSeasonId', 'slot', 'talentId', 'form', 'fee', 'openedWeek', 'ask', 'optionFee', 'response', 'signedWeek', 'waivedWeek', 'exercisedWeek']
const fields = (value: unknown, keys: string[]) => !!value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))

export function validateTvRenewals(root: TelevisionRoot, state: GameState, fail: (reason: string) => never) {
  const payments = root.receipts.filter(row => row.kind === 'returnOptionFee' || row.kind === 'returnRoleFee')
  if (root.version !== 3) {
    if (payments.length) fail('legacy television agreement contains an unsupported performer payment')
    return
  }
  const r = root.renewals
  if (!r || !fields(r, ['deals', 'declines']) || !Array.isArray(r.deals) || !Array.isArray(r.declines) || !(r.deals.length + r.declines.length)) return fail('renewal history shape')
  const date = (w: unknown): w is number => typeof w === 'number' && Number.isSafeInteger(w) && w >= 0 && w <= state.market.tick
  const money = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
  const usedPayments = new Set<string>()
  const declined = new Map<string, number>()
  const windowOf = (id: string) => {
    const first = root.seasons.find(s => s.seasonId === id && s.rulesetVersion === TV_FIRST_SEASON_RULESET)
    const licence = state.rights.licences.find(l => l.id === first?.distributionLicenceId)
    if (!first || !licence) return fail('renewal needs the original outside season and distribution licence')
    const second = root.seasons.find(s => s.seriesId === first.seriesId && s.rulesetVersion === TV_SECOND_SEASON_RULESET)
    return { first, second, from: licence.endWeekExclusive, expires: licence.endWeekExclusive + 4 }
  }
  for (const decision of r.declines) {
    if (!fields(decision, ['firstSeasonId', 'week'])) fail('studio renewal decline shape')
    const { first, second, expires } = windowOf(decision.firstSeasonId)
    if (declined.has(first.seasonId) || second || first.status !== 'delivered' || first.deliveredWeek! > first.dueWeek ||
      !date(decision.week) || decision.week < first.deliveredWeek! || decision.week >= expires) fail('studio renewal decline did not correspond to an open offer')
    declined.set(first.seasonId, decision.week)
  }
  const distinct = new Set<string>()
  const activeParts = new Set<string>()
  const activeActors = new Set<string>()
  let previousWeek = -1
  for (const [index, d] of r.deals.entries()) {
    if (!fields(d, dealKeys) || d.id !== `tv-return-${index + 1}` || !['option', 'fresh'].includes(d.form) || !['lead', 'antagonist', 'support'].includes(d.slot) ||
      !['accepted', 'countered', 'declined'].includes(d.response) || !money(d.fee) || !money(d.ask) || d.ask === 0 || !money(d.optionFee) ||
      (d.form === 'option') !== (d.optionFee > 0) || !date(d.openedWeek) || d.openedWeek < previousWeek) fail('invalid return deal')
    previousWeek = d.openedWeek
    const { first, second, from, expires } = windowOf(d.firstSeasonId)
    if (!state.talent.some(p => p.id === d.talentId) || d.openedWeek < first.commitWeek || d.openedWeek >= expires ||
      (declined.get(d.firstSeasonId) ?? Infinity) < d.openedWeek) fail('invalid performer or offer week')
    const key = JSON.stringify([first.seasonId, d.talentId, d.slot, d.form])
    if (distinct.has(key)) fail('duplicate offer for the same person and part')
    distinct.add(key)
    if (d.form === 'option' && (first.roster.cast[d.slot] !== d.talentId || d.openedWeek >= (first.deliveredWeek ?? Infinity) || d.openedWeek > (first.cancellation?.week ?? Infinity))) fail('option needs the performer attached to the live first season')
    const latestEnd = expires - 1 + first.finalWeek - first.commitWeek
    const contracts = state.hollywood?.employment.filter(contract =>
      contract.studioId === first.producerStudioId && contract.terms.talentId === d.talentId &&
      contract.terms.startWeek <= d.openedWeek && contract.terms.endWeekExclusive >= latestEnd &&
      (contract.endedWeek === null || contract.endedWeek >= d.openedWeek))
    if (!contracts?.some(contract => {
      const weekly = weeklySalary(contract.terms.annualSalary)
      const baseAsk = Math.max(1, weekly * (d.slot === 'lead' ? 3 : 2))
      const possibleAsk = d.ask === baseAsk || (d.slot === 'support' && d.ask === Math.max(1, Math.round(weekly * 2.5)))
      return possibleAsk && (d.form !== 'option' || d.optionFee === Math.max(1, weekly))
    })) fail('performer terms require a qualifying studio contract and its quoted fee')
    if (d.form === 'fresh' && (first.status !== 'delivered' || first.deliveredWeek! > first.dueWeek || d.openedWeek < first.deliveredWeek!)) fail('fresh role offer needs the delivered first season')
    if (d.response === 'accepted' && (d.fee < d.ask || d.signedWeek !== d.openedWeek)) fail('accepted performer terms')
    if (d.response === 'countered' && (d.fee >= d.ask || d.fee < Math.ceil(d.ask / 2))) fail('countered performer terms')
    if (d.response === 'declined' && (d.signedWeek !== null || d.waivedWeek !== null || d.exercisedWeek !== null)) fail('declined performer cannot be signed or exercised')
    if (d.signedWeek !== null && (!date(d.signedWeek) || d.signedWeek < d.openedWeek || d.signedWeek >= expires ||
      d.signedWeek > (declined.get(d.firstSeasonId) ?? Infinity) ||
      (d.form === 'option' && (d.signedWeek >= (first.deliveredWeek ?? Infinity) || d.signedWeek > (first.cancellation?.week ?? Infinity))))) fail('invalid performer signature week')
    if (d.waivedWeek !== null && (!date(d.waivedWeek) || d.waivedWeek < (d.signedWeek ?? d.openedWeek) || d.waivedWeek >= expires || d.exercisedWeek !== null)) fail('invalid waiver')
    if (d.exercisedWeek !== null && (d.signedWeek === null || !second || d.exercisedWeek !== second.commitWeek || d.signedWeek > d.exercisedWeek ||
      second.roster.cast[d.slot] !== d.talentId || d.exercisedWeek < from || d.exercisedWeek >= expires)) fail('exercise does not join to the signed performer and second season')
    if (d.signedWeek !== null && d.waivedWeek === null) {
      const part = JSON.stringify([d.firstSeasonId, d.slot])
      const actor = JSON.stringify([d.firstSeasonId, d.talentId])
      if (activeParts.has(part) || activeActors.has(actor)) fail('more than one signed actor or part on the same season')
      activeParts.add(part)
      activeActors.add(actor)
    }
    for (const kind of ['returnOptionFee', 'returnRoleFee'] as const) {
      const rows = payments.filter(receipt => receipt.kind === kind && receipt.dealId === d.id)
      const paidWeek = kind === 'returnOptionFee' ? (d.form === 'option' ? d.signedWeek : null) : d.exercisedWeek
      if (rows.length !== (paidWeek === null ? 0 : 1)) fail('performer fee must resolve exactly once')
      if (paidWeek === null) continue
      const row = rows[0]!
      const season = kind === 'returnOptionFee' ? first : second
      const amount = kind === 'returnOptionFee' ? d.optionFee : d.response === 'countered' ? d.ask : d.fee
      if (row.week !== paidWeek || row.amount !== amount || row.seasonId !== season?.seasonId || row.agreementId !== season?.agreementId) fail('performer fee does not match the agreement')
      usedPayments.add(row.receiptId)
    }
  }
  if (usedPayments.size !== payments.length) fail('performer payment without its deal')
  for (const second of root.seasons.filter(s => s.rulesetVersion === TV_SECOND_SEASON_RULESET)) {
    const first = root.seasons.find(s => s.seriesId === second.seriesId && s.rulesetVersion === TV_FIRST_SEASON_RULESET)
    if (!first || first.status !== 'delivered' || first.deliveredWeek! > first.dueWeek) fail('second season needs a timely first season')
    const active = r.deals.filter(d => d.firstSeasonId === first!.seasonId && d.exercisedWeek === second.commitWeek)
    if (active.length !== 3 || new Set(active.map(d => d.slot)).size !== 3) fail('second season needs three exercised performer terms')
  }
}
