import { campaignDate } from './calendar.js'
import type { IndustryReceipt } from './hollywoodTypes.js'
import { technologyAnnouncements, technologyForecast } from './technologyDisclosure.js'
import { technologyEntry, type TechnologyCatalogueEntry } from './technologyCatalogue.js'
import type { GameState } from './types.js'

/** Public use rules for the capabilities the simulation currently enforces. */
export function technologyUseRule(entry: TechnologyCatalogueEntry): string {
  switch (entry.capability) {
    case 'synchronized-dialogue':
      return 'Synchronized dialogue and commissioned television need an operational soundstage, capture equipment and Post chain. Films may still be made silent.'
    case 'lighting-control':
      return 'Optional for film production. A fitted stage can shorten a supported lighting setup. Conventional lighting remains available.'
    case 'programmable-lighting':
      return 'Optional for film production. A controller on a lighting-equipped stage shortens the Ballroom reveal. Ordinary interiors keep their usual setup.'
  }
}

export function announcementLabel(entry: TechnologyCatalogueEntry, week: number): string {
  if (entry.publicWindow.from === entry.publicWindow.to) return 'Commercial date public from the start.'
  const forecast = technologyForecast(entry, week)
  return forecast.kind === 'window' ? 'Awaiting the public announcement.' : 'Announced ' + campaignDate(forecast.announcedWeek).label + '.'
}

/** Only an actual, corroborated operational announcement makes a rival installation public. */
export function observedTechnologyAdoption(state: GameState, receipt: IndustryReceipt) {
  if (receipt.kind !== 'technologyAdopted' || receipt.week > state.market.tick) return null
  const studio = state.hollywood?.identities.find(s => s.studioId === receipt.studioId && s.enteredWeek !== null && s.enteredWeek <= receipt.week)
  if (!studio) return null
  return state.technology?.adoptions.find(a => a.id === receipt.adoptionId && a.studioId === receipt.studioId && a.operationalWeek === receipt.week) ?? null
}

export function technologyHistory(state: GameState) {
  const events: { id: string; week: number; label: string }[] = []
  const industry = state.hollywood
  if (!industry) return events
  for (const row of state.studioHistory.rows) {
    if (row.kind !== 'technologyMilestone') continue
    const entry = technologyEntry(row.technologyId)
    events.push({ id: 'milestone-' + row.eventId, week: row.week, label: entry.name + (row.milestone === 'researchable' ? ' research opened.' : ' reached commercial release.') })
  }
  for (const { technologyId, week } of technologyAnnouncements(state.market.tick)) {
    const entry = technologyEntry(technologyId)
    events.push({ id: 'announcement-' + technologyId, week, label: entry.name + ' announced for ' + campaignDate(entry.commercialWeek).label + '.' })
  }
  for (const access of state.technology.access) {
    if (access.studioId !== industry.playerStudioId || access.acquiredWeek === null) continue
    const name = technologyEntry(access.technologyId).name
    const label = access.route === 'purchase' ? 'Your studio purchased ' + name + ' access for $' + access.accessCost.toLocaleString('en-US') + '.' :
      access.route === 'research' ? 'Your laboratory completed ' + name + ' research.' : 'Your studio acquired ' + name + ' knowledge through absorption.'
    events.push({ id: 'knowledge-' + access.technologyId, week: access.acquiredWeek, label })
  }
  const names = new Map(industry.identities.map(studio => [studio.studioId, studio.name]))
  for (const receipt of industry.receipts) {
    const adoption = observedTechnologyAdoption(state, receipt)
    if (adoption) events.push({ id: receipt.eventId, week: receipt.week, label: names.get(adoption.studioId) + ' brought ' + technologyEntry(adoption.technologyId).name + ' into operation.' })
  }
  return events.sort((a, b) => b.week - a.week || a.id.localeCompare(b.id, 'en'))
}
