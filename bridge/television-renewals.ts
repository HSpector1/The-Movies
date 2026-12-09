import { tvRenewalBoard, tvReturnChoices } from '../src/core/tvRenewal.js'
import type { GameState } from '../src/core/types.js'
import type { AvailableIntent } from './protocol.ts'
import type { TelevisionPage } from './schema/industry-schema.ts'
import type { TvIntentSpec } from './television.ts'

const dollars = (amount: number) => '$' + amount.toLocaleString('en-US')

export function renewalIntents(state: GameState): TvIntentSpec[] {
  const intents: TvIntentSpec[] = []
  for (const renewal of tvRenewalBoard(state)) {
    if (renewal.status === 'offered') {
      intents.push({
        targetId: renewal.firstSeasonId, kind: 'declineTvRenewal', label: 'Decline the Season 2 renewal',
        detail: 'Close the outlet’s renewal offer for ' + renewal.title + '. Paid option fees stay with the performers.',
        action: { kind: 'declineTvRenewal', firstSeasonId: renewal.firstSeasonId },
      })
    }
    for (const deal of renewal.deals) {
      if (deal.counterRefusal === null) {
        const terms = deal.form === 'option'
          ? 'Pay ' + dollars(deal.optionFee) + ' now to reserve the performer. '
          : 'Reserve the performer for the second season. '
        intents.push({
          targetId: deal.id, kind: 'acceptTvReturnCounter', label: 'Accept ' + deal.name + '’s counteroffer',
          detail: terms + 'The role fee of ' + dollars(deal.ask) + ' is payable if you order Season 2.',
          action: { kind: 'acceptTvReturnCounter', dealId: deal.id },
        })
      }
      if (deal.waiveRefusal === null) {
        intents.push({
          targetId: deal.id, kind: 'waiveTvReturn', label: 'Waive the ' + deal.slot + ' deal for ' + deal.name,
          detail: deal.signedWeek !== null && deal.optionFee > 0
            ? 'Release the performer. The paid option fee of ' + dollars(deal.optionFee) + ' stays with them.'
            : 'Close this deal so the studio can negotiate for the part again.',
          action: { kind: 'waiveTvReturn', dealId: deal.id },
        })
      }
    }
  }
  return intents
}

export function renewalPageRows(
  state: GameState, start: number, end: number,
  intent: (targetId: string, kind: TvIntentSpec['kind']) => AvailableIntent | null,
): TelevisionPage['renewals'] {
  return tvRenewalBoard(state).slice(start, end).map(renewal => {
    const takingOffers = renewal.status === 'offered' || renewal.status === 'inProduction'
    const choices = (slot: 'lead' | 'antagonist' | 'support') =>
      takingOffers ? tvReturnChoices(state, renewal.firstSeasonId, slot) : []
    return {
      ...renewal,
      choices: { lead: choices('lead'), antagonist: choices('antagonist'), support: choices('support') },
      declineIntent: intent(renewal.firstSeasonId, 'declineTvRenewal'),
      deals: renewal.deals.map(deal => ({
        ...deal, counterIntent: intent(deal.id, 'acceptTvReturnCounter'), waiveIntent: intent(deal.id, 'waiveTvReturn'),
      })),
    }
  })
}
