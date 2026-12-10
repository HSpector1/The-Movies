import { expect, test } from '@playwright/test'
import { applyActions } from '../../src/core/actions.ts'
import { staffCommutes } from '../../src/core/staffCommutes.ts'
import { addSecondBuilderSite, builder as builderId, builderCommuteOpening, connectEastYard } from '../../tests/helpers/staff-walks.ts'
import { exportSaveJson, importSaveJson } from '../src/engine/adapter.ts'

const key = 'project-studio.active-session.v4'
test.use({ baseURL: process.env.STUDIO_GRID_BASE_URL ?? 'http://localhost:5179', reducedMotion: 'reduce' })

test('a paid connection lets the named Builder walk to a workplace on East Yard', async ({ page }, info) => {
  test.setTimeout(450000)
  page.setDefaultTimeout(90000)
  const start = builderCommuteOpening()
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(({ key, save }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, save)
  }, { key, save: exportSaveJson(start) })
  const open = page.getByRole('button', { name: 'Build paths and roads', exact: true })
  const dialog = page.getByRole('dialog', { name: 'Build paths and roads' })
  const person = dialog.getByRole('region', { name: 'Ramon Pemberton commute' })
  async function follow() {
    await open.press('Enter')
    await dialog.getByLabel('Follow an employee').selectOption(builderId)
  }
  async function current() {
    const save = importSaveJson(await page.evaluate(k => localStorage.getItem(k) ?? '', key))
    if (!save.ok) throw new Error(save.error)
    return save.state
  }
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await follow()
  await expect(person).toContainText('Route blocked · Current cell (9, 23)')
  await expect(person).toContainText('Research Laboratory')
  await dialog.getByRole('radio', { name: 'Road', exact: true }).check()
  await dialog.getByLabel('Cell X').selectOption('10')
  await dialog.getByLabel('Cell Y').selectOption('21')
  await dialog.getByRole('button', { name: 'Set start' }).press('Enter')
  await dialog.getByLabel('Cell X').selectOption('14')
  await dialog.getByRole('button', { name: 'Set end and review' }).press('Enter')
  const review = dialog.getByRole('region', { name: 'Review route' })
  await expect(review).toContainText('$2,000')
  await review.getByRole('button', { name: 'Confirm route edit' }).press('Enter')
  await expect(person).toContainText('34 steps remaining')
  await person.getByRole('button', { name: 'Take one step' }).press('Enter')
  await expect(person).toContainText('Current cell (10, 23) · 33 steps remaining')
  const halfway = await current()
  expect(halfway.studio.cash).toBe(start.studio.cash - 2000)
  expect(halfway.market.tick).toBe(start.market.tick)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await follow()
  await expect(person).toContainText('Current cell (10, 23) · 33 steps remaining')
  await dialog.screenshot({ path: info.outputPath('saved-route-to-east-yard.png') })
  await person.getByRole('button', { name: 'Walk to work' }).press('Enter')
  await expect(person).toContainText('At work · Current cell (28, 8)')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await follow()
  await expect(person).toContainText('At work · Current cell (28, 8)')
  await dialog.screenshot({ path: info.outputPath('arrived-at-laboratory.png') })
  const arrived = await current()
  const row = staffCommutes(arrived).find(worker => worker.talentId === builderId)!
  expect(row.lastWalk?.path).toHaveLength(34)
  expect(row.lastWalk?.from).toEqual({ gx: 10, gy: 23 })
  expect(row.lastWalk?.to).toEqual({ gx: 28, gy: 8 })
  expect(arrived.ledger).toEqual(halfway.ledger)
  expect(arrived.placement.facilities[0]!.completesWeek).toBe(start.placement.facilities[0]!.completesWeek)
  expect(errors).toEqual([])
})

test('reassign the same Builder from a saved intermediate cell and reopen the new workplace', async ({ page }, info) => {
  test.setTimeout(480000)
  page.setDefaultTimeout(90000)
  const connected = connectEastYard(builderCommuteOpening())
  const route = staffCommutes(connected).find(row => row.talentId === builderId)!.route
  const start = addSecondBuilderSite(applyActions(connected, [{ kind: 'walkToWork', talentId: builderId, from: route[0]!, to: route[1]! }]))
  await page.addInitScript(({ key, save }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, save)
  }, { key, save: exportSaveJson(start) })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  const staff = page.getByRole('region', { name: 'Construction staff' })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByTestId('lot-nav-placed-1').press('Enter')
  await staff.getByRole('button', { name: 'Review return to set repairs' }).press('Enter')
  await staff.getByRole('button', { name: 'Confirm return to set repairs' }).press('Enter')
  await page.getByRole('button', { name: /^West Lawn.*Development & Casting Annex is under construction/ }).press('Enter')
  await staff.getByRole('button', { name: /Ramon Pemberton/ }).press('Enter')
  await staff.getByRole('button', { name: 'Confirm Builder assignment' }).press('Enter')
  const open = page.getByRole('button', { name: 'Build paths and roads', exact: true })
  const dialog = page.getByRole('dialog', { name: 'Build paths and roads' })
  const employee = dialog.getByRole('region', { name: 'Ramon Pemberton commute' })
  await open.press('Enter')
  await dialog.getByLabel('Follow an employee').selectOption(builderId)
  await expect(employee).toContainText('Development')
  await expect(employee).toContainText('Current cell (10, 23) · 29 steps remaining')
  await dialog.screenshot({ path: info.outputPath('reassigned-builder.png') })
  await dialog.getByRole('button', { name: 'Close route editor' }).press('Enter')
  await page.getByRole('button', { name: 'Open Dashboard', exact: true }).press('Enter')
  await page.getByTestId('advance-week').press('Enter')
  await page.getByTestId('studio-lot-screen').waitFor()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await open.press('Enter')
  await dialog.getByLabel('Follow an employee').selectOption(builderId)
  await expect(employee).toContainText('At work · Current cell (2, 8)')
  const loaded = importSaveJson(await page.evaluate(k => localStorage.getItem(k)!, key))
  if (!loaded.ok) throw new Error(loaded.error)
  const assignment = staffCommutes(loaded.state).find(row => row.talentId === builderId)!
  expect(assignment.lastWalk?.path).toHaveLength(30)
  expect(assignment.lastWalk?.from).toEqual({ gx: 10, gy: 23 })
  expect(assignment.lastWalk?.to).toEqual({ gx: 2, gy: 8 })
  expect(loaded.state.market.tick).toBe(start.market.tick + 1)
  expect(errors).toEqual([])
})
