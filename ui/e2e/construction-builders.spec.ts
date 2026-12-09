import { expect, test } from '@playwright/test'
import { applyActions } from '../../src/core/actions.ts'
import { exportSaveJson, importSaveJson } from '../src/engine/adapter.ts'
import { industryManagedStudio } from '../../tests/helpers/p16-fixtures.ts'

const session = 'project-studio.active-session.v4'
test.use({ baseURL: 'http://localhost:5179', reducedMotion: 'reduce' })

test('book construction staff, reload the saved schedule and return the Builder to set repairs', async ({ page }, info) => {
  test.setTimeout(360_000)
  const before = applyActions(industryManagedStudio('builder-browser-smoke', {}), [
    { kind: 'signContract', talentId: 'lot-builder-01', termWeeks: 52 },
    { kind: 'placeFacility', placement: { blueprintId: 'research-laboratory', origin: { gx: 0, gy: 9 } } },
  ])
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(({key, save}) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, save)
  }, {key: session, save: exportSaveJson(before)})
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByTestId('lot-nav-placed-1').press('Enter')
  const staff = page.getByRole('region', { name: 'Construction staff' })
  await staff.getByRole('button', { name: /opens week 6/ }).press('Enter')
  await expect(staff).toContainText('Opening moves from week 12 to week 6')
  await expect(staff).toContainText('$900,000 capital already paid')
  await staff.getByRole('button', {name: 'Confirm Builder assignment'}).scrollIntoViewIfNeeded()
  await page.screenshot({path: info.outputPath('builder-review-desktop.png')})
  await staff.getByRole('button', {name: 'Confirm Builder assignment'}).press('Enter')
  await expect(staff).toContainText('Opening is due in week 6')
  const readSave = async () => {
    const saved = await page.evaluate(key => localStorage.getItem(key), session)
    const loaded = importSaveJson(saved ?? '')
    if (!loaded.ok) throw new Error(loaded.error)
    return loaded.state
  }
  const booked = await readSave()
  expect(booked.placement.facilities[0]?.completesWeek).toBe(6)
  expect(booked.ledger).toEqual(before.ledger)
  await page.reload({waitUntil: 'domcontentloaded'})
  await page.getByTestId('recovery-dismiss').press('Enter')
  await expect(page.getByTestId('lot-companion-nav')).toBeAttached({ timeout: 90_000 })
  await page.setViewportSize({ width: 960, height: 768 })
  await page.getByTestId('lot-nav-placed-1').press('Enter')
  await staff.getByRole('button', { name: 'Review return to set repairs' }).press('Enter')
  await expect(staff).toContainText('Opening moves to week 12')
  const withdraw = staff.getByRole('button', {name: 'Confirm return to set repairs'})
  await withdraw.scrollIntoViewIfNeeded()
  await page.screenshot({path: info.outputPath('builder-withdrawal-960.png')})
  await withdraw.press('Enter')
  await expect(staff).toContainText('Ordinary crew opens in week 12')
  expect((await readSave()).placement.builderBookings?.[0]?.endedWeek).toBe(0)
  expect(errors).toEqual([])
})
