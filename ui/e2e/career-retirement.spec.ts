import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { gunzipSync } from 'node:zlib'
import { exportCurrentState, importSave, migrateToLive } from '../../src/core/save.ts'

test.use({ baseURL: process.env.STUDIO_GRID_BASE_URL ?? 'http://localhost:5179', reducedMotion: 'reduce' })
test.setTimeout(480_000)
const name = 'C3 Actor With Directing Aptitude'

async function opening(page: Page, filename: string) {
  const dir = fileURLToPath(new URL('../../tests/fixtures/p14/genuine-v37-c3-corpus/', import.meta.url))
  const archived = gunzipSync(readFileSync(path.join(dir, 'genuine-v37-c3-' + filename + '.json.gz'))).toString('utf8')
  const save = exportCurrentState(migrateToLive(importSave(archived)).state)
  await page.addInitScript((value) => {
    const key = 'project-studio.active-session.v4'
    if (!localStorage.getItem(key)) localStorage.setItem(key, value)
  }, save)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
}
async function myStudio(page: Page) {
  await page.getByTestId('lot-open-roster').press('Enter')
}
async function employee(page: Page) {
  await myStudio(page)
  await page.getByRole('button', { name: 'View ' + name + '’s profile', exact: true }).press('Enter')
  const dates = page.getByTestId('profile-career-dates')
  await dates.locator('summary').press('Enter')
  return dates
}
async function weeklyClose(page: Page) {
  await page.getByTestId('lot-advance-week').press('Enter')
  await expect(async () => {
    const notice = page.locator('[data-testid="newspaper-continue"]:visible, [data-testid="release-continue"]:visible, [data-testid="period-continue"]:visible')
    if (await notice.count()) await notice.first().press('Enter')
    await expect(page.getByTestId('lot-open-roster')).toBeVisible({ timeout: 1500 })
  }).toPass({ timeout: 60_000 })
}
test('the last contract choice, birthday and acting retirement stay visible on a saved studio', async ({ page }, info) => {
  await opening(page, 'preretirement-week207')
  const first = await employee(page)
  await expect(first).toContainText('one final contract for 52 weeks')
  await expect(first).toContainText('Turned 71')
  await first.screenshot({ path: info.outputPath('optional-final-contract.png') })
  await page.getByTestId('talent-profile-close').press('Enter')
  await page.getByTestId('roster-back').press('Enter')
  await weeklyClose(page)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await myStudio(page)
  await page.getByRole('button', { name: 'Browse free agents' }).press('Enter')
  const news = page.getByTestId('hiring-career-news')
  await news.locator('summary').press('Enter')
  await news.getByRole('searchbox', { name: 'Find alumni' }).fill(name)
  await news.getByRole('list', { name: 'Alumni', exact: true }).getByRole('button', { name, exact: true }).press('Enter')
  const dates = page.getByTestId('profile-career-dates')
  await dates.locator('summary').press('Enter')
  await expect(dates).toContainText('Turned 72 in 1924 · Week 1.')
  await expect(dates).toContainText('Lead actor in The Fading Confession (1920 · Week 35)')
  await expect(dates).toContainText('Last recorded employer')
  await expect(dates).toContainText('Retired from acting.')
  await expect(dates).toContainText('Changed profession from actor to director.')
  await expect(page.getByTestId('talent-profile-status')).toHaveText('Available')
  await expect(page.getByTestId('talent-profile-identity')).toContainText('Director')
  await expect(dates).not.toContainText('can propose one final')
  await page.getByRole('dialog').screenshot({ path: info.outputPath('reopened-alumnus.png') })
})
