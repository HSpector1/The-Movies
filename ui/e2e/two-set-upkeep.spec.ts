import { expect, test, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { exportCurrentState, importSave, migrateToLive } from '../../src/core/save.ts'
import { tick } from '../../src/core/tick.ts'
import { hiringMarketIds, weeklyPayroll } from '../../src/core/employment.ts'
import { hireTrade, wornSupportStudio } from '../../tests/helpers/support-upkeep.ts'

test.use({ baseURL: process.env.STUDIO_GRID_BASE_URL ?? 'http://localhost:5179', reducedMotion: 'reduce' })
const sessionKey = 'project-studio.active-session.v4'
const people = [
  { id: 'lot-cleaner-01', name: 'Rita Fairbanks', work: 'Clean Stage 12 House Set · 91 → 93/100' },
  { id: 'lot-builder-01', name: 'Basil Beaumont', work: 'Repair Stage 7 House Set · 28 → 32/100' },
]

async function saved(page: Page) {
  const json = await page.evaluate(key => localStorage.getItem(key), sessionKey)
  if (!json) throw new Error('The active studio has no save.')
  return migrateToLive(importSave(json)).state
}

async function openStudio(page: Page, source: string) {
  await page.addInitScript(({ key, source }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, source)
  }, { key: sessionKey, source })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
}

test('hire two paid trades, compare their next shifts and reopen the two maintained sets', async ({ page }, info) => {
  test.setTimeout(480_000)
  const opening = wornSupportStudio()
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await openStudio(page, exportCurrentState(opening))
  await page.getByTestId('lot-open-roster').press('Enter')
  await page.getByRole('button', { name: 'Browse free agents' }).click()
  const market = page.getByRole('table', { name: 'Free agents', exact: true })
  for (const person of people) {
    const row = market.locator('tbody.staff-row').filter({ has: page.getByRole('checkbox', { name: 'Select ' + person.name + ' for comparison' }) })
    await row.getByRole('button', { name: 'Review terms' }).click()
    await row.getByTestId('hiring-sign-' + person.id + '-52').click()
    await expect(page.getByText(person.name + ' signed for 1 year.')).toBeVisible()
  }
  await page.getByRole('button', { name: 'Studio roster' }).click()
  const roster = page.getByRole('table', { name: 'My Studio employees' })
  for (const person of people) {
    await roster.getByRole('checkbox', { name: 'Select ' + person.name + ' for comparison' }).check()
    await expect(page.getByTestId('roster-assignment-' + person.id)).toContainText(person.work)
  }
  await page.getByRole('button', { name: 'Compare selected (2)' }).click()
  await expect(roster.locator('tbody.staff-row')).toHaveCount(2)
  await page.screenshot({ path: info.outputPath('two-paid-assignments.png') })
  const signed = await saved(page)
  expect(signed.sets.map(set => set.condition)).toEqual([28, 91])
  await page.getByTestId('roster-back').press('Enter')
  await page.getByRole('button', { name: 'Open Dashboard', exact: true }).press('Enter')
  await expect(page.getByTestId('dash-week')).toContainText('6358')
  await page.getByTestId('advance-week').press('Enter')
  await expect.poll(async () => (await saved(page)).market.tick).toBe(6359)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByTestId('lot-open-roster').press('Enter')
  await expect(page.getByTestId('roster-assignment-lot-builder-01')).toContainText('32 → 36/100')
  await expect(page.getByTestId('roster-assignment-lot-cleaner-01')).toContainText('93 → 95/100')
  const reopened = await saved(page)
  expect(reopened.sets.map(set => set.condition)).toEqual([32, 93])
  const payroll = reopened.ledger.filter(entry => entry.week === 6358 && entry.kind === 'payroll')
  expect(payroll).toHaveLength(1)
  expect(payroll[0]!.amount).toBe(-weeklyPayroll(signed))
  const contracts = signed.contracts.filter(row => people.some(person => person.id === row.talentId))
  expect(signed.studio.cash).toBeCloseTo(opening.studio.cash - contracts.reduce((sum, row) => sum + row.signingBonus, 0), 2)
  writeFileSync(info.outputPath('support-payroll.json'), JSON.stringify({ week: reopened.market.tick, people, contracts,
    signedCash: signed.studio.cash, payroll, additionalWeeklyPay: weeklyPayroll(signed) - weeklyPayroll(opening),
    conditions: reopened.sets.map(set => ({ id: set.id, name: set.name, condition: set.condition })) }, null, 2))
  expect(errors).toEqual([])
})

test('annual trade applicants share the normal arrival filter and survive the next reopening', async ({ page }, info) => {
  test.setTimeout(420_000)
  let world = wornSupportStudio()
  for (const person of people) world = hireTrade(world, person.id)
  while (world.market.tick < 6395) world = tick(world)
  const arrivals = [
    { id: 'lot-cleaner-03', name: 'Myrna Sunderland', job: 'Cleaner' },
    { id: 'lot-builder-03', name: 'Vivien Marchetti', job: 'Builder' },
  ]
  for (const person of arrivals) expect(hiringMarketIds(world)).not.toContain(person.id)
  await openStudio(page, exportCurrentState(world))
  await page.getByRole('button', { name: 'Open Dashboard', exact: true }).press('Enter')
  await page.getByTestId('advance-week').press('Enter')
  await expect.poll(async () => (await saved(page)).market.tick).toBe(6396)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByTestId('lot-open-roster').press('Enter')
  await page.getByRole('button', { name: 'Browse free agents' }).click()
  await page.getByRole('button', { name: 'This year’s prospects' }).click()
  const table = page.getByRole('table', { name: 'Free agents', exact: true })
  for (const person of arrivals) {
    const pick = table.getByRole('checkbox', { name: 'Select ' + person.name + ' for comparison' })
    await expect(pick).toBeVisible()
    await pick.check()
  }
  await page.getByRole('button', { name: 'Compare selected (2)' }).click()
  await expect(table.locator('tbody.staff-row')).toHaveCount(2)
  for (const person of arrivals) {
    const row = table.locator('tbody.staff-row').filter({ has: page.getByRole('checkbox', { name: 'Select ' + person.name + ' for comparison' }) })
    await expect(row).toContainText(person.job)
    await expect(row.getByRole('button', { name: 'Review terms' })).toBeEnabled()
  }
  await page.screenshot({ path: info.outputPath('annual-trades.png') })
  const reopened = await saved(page)
  for (const person of arrivals) expect(hiringMarketIds(reopened)).toContain(person.id)
  for (const person of people) expect(reopened.contracts.filter(row => row.talentId === person.id)).toHaveLength(1)
})
