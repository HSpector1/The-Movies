import { expect, test } from '@playwright/test'
import { tick } from '../../src/core/tick.ts'
import { exportSaveJson } from '../src/engine/adapter.ts'
import { newFoundedGame } from '../src/test/founding.ts'

test('the same studio can read an opening employee’s record and the next class’s acting background', async ({ page }, info) => {
  test.setTimeout(240_000)
  const key = 'project-studio.active-session.v4'
  let state = newFoundedGame('opening-personnel-register')
  const writer = state.talent.find(p => p.role === 'writer' && state.contracts.some(c => c.talentId === p.id))!
  while (state.market.tick < 52) state = tick(state)
  const actor = state.talent.find(p => p.id === 'intake-1-comedy')!
  await page.addInitScript(({ key, source }) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, source)
  }, { key, source: exportSaveJson(state) })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByTestId('lot-open-roster').press('Enter')
  await page.getByRole('table', { name: 'My Studio employees' }).getByRole('button', { name: 'View ' + writer.name + '’s profile' }).press('Enter')
  const profile = page.getByRole('dialog')
  await expect(profile).toContainText(`The opening industry register lists this writer at age ${Math.floor(writer.age)} (1920 · Week 1).`)
  await profile.screenshot({ path: info.outputPath('opening-writer.png') })
  await page.getByTestId('talent-profile-close').press('Enter')
  await page.getByRole('button', { name: 'Browse free agents' }).press('Enter')
  const row = page.getByRole('table', { name: 'Free agents', exact: true }).locator('tbody.staff-row')
    .filter({ has: page.getByRole('checkbox', { name: 'Select ' + actor.name + ' for comparison', exact: true }) })
  await row.getByRole('button', { name: 'Review terms' }).press('Enter')
  await expect(row).toContainText('Entered the industry register as an actor at age 18 (1921 · Week 1).')
  await row.screenshot({ path: info.outputPath('new-actor.png') })
})
