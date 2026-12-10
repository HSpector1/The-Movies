import { expect, it } from 'vitest'
import { applyActions } from '../src/core/actions.js'
import { exportCurrentState, importSave, migrateToLive } from '../src/core/save.js'
import { commercialAccessRefusal } from '../src/core/technology.js'
import { technologyHistory } from '../src/core/technologyTimeline.js'
import { technologyCompetitionCampaign } from './helpers/technology-competition.js'

it('records the independently funded competing laboratories, a genuine commercial purchase, and public-only history on reload', () => {
  const race = technologyCompetitionCampaign(268)
  const own = race.hollywood!.playerStudioId
  const rival = race.hollywood!.identities.find(s => s.name === 'Bellwether Pictures')!.studioId
  const ourProject = race.technology.projects.find(p => p.studioId === own)!
  const theirProject = race.technology.projects.find(p => p.studioId === rival)!
  expect(ourProject.weeks.at(-1)).toMatchObject({ week: 267, spend: 2_500 })
  expect(theirProject.weeks.at(-1)).toMatchObject({ week: 267, spend: 40_000 })
  expect(ourProject).toMatchObject({ verifiedWork: 3.47, expenditure: 5_000 })
  expect(theirProject).toMatchObject({ verifiedWork: 25.65, expenditure: 120_000 })
  const before = technologyCompetitionCampaign(415)
  expect(before.technology.projects.find(p => p.id === theirProject.id)).toMatchObject({ completedWeek: 273, verifiedWork: 64, expenditure: 320_000 })
  expect(commercialAccessRefusal(before, own, 'synchronized-sound')).toContain('1928')
  expect(JSON.stringify(technologyHistory(before))).not.toContain('320,000')
  const open = technologyCompetitionCampaign(416)
  expect(commercialAccessRefusal(open, own, 'synchronized-sound')).toBeNull()
  const purchase = applyActions(open, [{ kind: 'purchaseTechnology', technologyId: 'synchronized-sound' }])
  const reopened = migrateToLive(importSave(exportCurrentState(purchase))).state
  expect(reopened.studio.cash).toBe(open.studio.cash - 200_000)
  expect(reopened.technology.projects.find(p => p.id === ourProject.id)).toMatchObject({ completedWeek: null, verifiedWork: 13.88, expenditure: 20_000 })
  expect(technologyHistory(reopened)).toEqual(technologyHistory(purchase))
  expect(technologyHistory(reopened)).toContainEqual(expect.objectContaining({ week: 416, label: 'Your studio purchased Synchronized sound access for $200,000.' }))
  const later = technologyCompetitionCampaign(936)
  const secondBuyer = later.hollywood!.identities.find(s => s.name === 'Marigold Motion Pictures')!.studioId
  expect(later.technology.access.find(a => a.studioId === secondBuyer && a.technologyId === 'synchronized-sound'))
    .toMatchObject({ route: 'purchase', acquiredWeek: 520, accessCost: 200_000 })
  const history = technologyHistory(later)
  expect(history).toContainEqual(expect.objectContaining({ week: 532, label: 'Marigold Motion Pictures brought Synchronized sound into operation.' }))
  expect(history).toContainEqual(expect.objectContaining({ week: 884, label: 'Lighting control announced for 1938 · Week 1.' }))
  expect(history).toContainEqual(expect.objectContaining({ week: 936, label: 'Lighting control reached commercial release.' }))
  expect(history.some(row => row.label.includes('Bellwether'))).toBe(false)
  const lighting = applyActions(later, [{ kind: 'purchaseTechnology', technologyId: 'lighting-control-01' }])
  expect(lighting.studio.cash).toBe(later.studio.cash - 100_000)
  expect(technologyHistory(lighting)).toContainEqual(expect.objectContaining({ week: 936, label: 'Your studio purchased Lighting control access for $100,000.' }))
}, 90_000)
