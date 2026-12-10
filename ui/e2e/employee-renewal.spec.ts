import { expect, test, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { applyActions } from '../../src/core/actions.ts'
import { exportCurrentState, importSave, migrateToLive } from '../../src/core/save.ts'
import { currentProposals } from '../../src/core/talentMarket.ts'
import { tick } from '../../src/core/tick.ts'
import { supportStudioOpening } from '../../tests/helpers/support-upkeep.ts'

const key = 'project-studio.active-session.v4'
const id = 'person-cohort-6240-actor-0'

async function saved(page: Page) {
  const source = await page.evaluate(key => localStorage.getItem(key), key)
  if (!source) throw new Error('No active studio save')
  return migrateToLive(importSave(source)).state
}

test('a working studio retains Gloria after a real rival bid and reopens the negotiated contract', async ({ page }, info) => {
  test.setTimeout(480_000)
  let state = supportStudioOpening()
  while (state.market.tick < 6344) state = tick(state)
  state = applyActions(state, [{ kind: 'signContract', talentId: id, termWeeks: 52 }])
  while (state.market.tick < 6395) state = tick(state)
  const rival = currentProposals(state, id).find(row => row.issuerStudioId !== state.hollywood!.playerStudioId)!
  const name = state.hollywood!.identities.find(s => s.studioId === rival.issuerStudioId)!.name
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(({ key, source }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, source)
  }, { key, source: exportCurrentState(state) })
  const openRoster = async () => {
    await page.getByTestId('recovery-dismiss').press('Enter')
    await page.getByTestId('lot-open-roster').press('Enter')
  }
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await openRoster()
  const row = page.getByTestId('roster-card-' + id)
  await row.getByRole('button', { name: 'Review contract for Gloria Halberstam' }).click()
  const desk = row.getByRole('group', { name: 'Contract proposals' })
  await expect(desk).toContainText(name + ' · 208 weeks · pay and promises private')
  await desk.getByLabel('Contract length').selectOption('104')
  await desk.getByLabel('Compensation').selectOption('1.25')
  await desk.getByLabel('Work commitment').selectOption('appearance')
  await expect(desk.getByRole('button', { name: 'Submit proposal' })).toBeEnabled()
  await desk.getByRole('button', { name: 'Submit proposal' }).click()
  await expect(desk).toContainText('Your proposal is on file')
  const offered = await saved(page)
  expect(offered.studio.cash).toBe(state.studio.cash)
  expect(currentProposals(offered, id).find(p => p.issuerStudioId === state.hollywood!.playerStudioId)?.promises).toHaveLength(1)
  await desk.screenshot({ path: info.outputPath('gloria-competing-offers.png') })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await openRoster()
  await row.getByRole('button', { name: 'Review contract for Gloria Halberstam' }).click()
  await expect(desk.getByLabel('Work commitment')).toHaveValue('existing')
  await page.getByTestId('roster-back').press('Enter')
  await page.getByRole('button', { name: 'Open Dashboard', exact: true }).press('Enter')
  await page.getByTestId('advance-week').press('Enter')
  await expect.poll(async () => (await saved(page)).market.tick).toBe(6396)
  const notices = page.locator('[data-testid="newspaper-continue"]:visible, [data-testid="release-continue"]:visible, [data-testid="period-continue"]:visible')
  await expect(async () => {
    if (await notices.first().isVisible()) await notices.first().press('Enter')
    const dashboard = page.getByRole('button', { name: 'Open Dashboard', exact: true })
    if (await dashboard.isVisible()) await dashboard.press('Enter')
    await expect(page.getByTestId('dash-week')).toHaveText('6396', { timeout: 2_000 })
  }).toPass({ timeout: 90_000 })
  await page.getByTestId('advance-week').press('Enter')
  await expect.poll(async () => (await saved(page)).market.tick).toBe(6397)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await openRoster()
  await row.getByRole('button', { name: 'Review contract for Gloria Halberstam' }).click()
  const final = await saved(page)
  const signed = final.contracts.find(c => c.talentId === id)!
  expect(signed).toMatchObject({ startWeek: 6396, termWeeks: 104, endWeekExclusive: 6500 })
  expect(final.promises.some(p => p.beneficiaryPersonId === id && p.family === 'APPEARANCE_COUNT' && p.contractId !== null)).toBe(true)
  await expect(row).toContainText('week 6500')
  await expect(row.getByRole('region', { name: 'Work commitments' })).toContainText('Cast appearances · 0 of 1')
  await row.screenshot({ path: info.outputPath('gloria-signed-renewal.png') })
  writeFileSync(info.outputPath('settlement.json'), JSON.stringify({ person: 'Gloria Halberstam', competingStudio: name,
    offerWeek: offered.market.tick, cashOffered: offered.studio.cash, signed, receipts: final.talentMarket.receipts.filter(r => r.talentId === id).slice(-4),
    promises: final.promises.filter(p => p.beneficiaryPersonId === id && p.contractId !== null) }, null, 2))
  expect(errors).toEqual([])
})
