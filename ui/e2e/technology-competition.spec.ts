import { expect, test, type Page } from '@playwright/test'
import { exportCurrentState, importSave, migrateToLive } from '../../src/core/save.ts'
import { technologyCompetitionCampaign } from '../../tests/helpers/technology-competition.ts'

test.use({ baseURL: process.env.STUDIO_GRID_BASE_URL ?? 'http://localhost:5179', reducedMotion: 'reduce' })
test.setTimeout(480_000)
const key = 'project-studio.active-session.v4'

async function opening(page: Page, week: number) {
  const save = exportCurrentState(technologyCompetitionCampaign(week))
  await page.addInitScript(({ key, save }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, save)
  }, { key, save })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
}

async function lab(page: Page) {
  await page.getByTestId('lot-nav-placed-1').press('Enter')
  await page.getByRole('button', { name: 'Manage research' }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Research Laboratory' })).toBeVisible()
}

async function advance(page: Page) {
  await page.getByTestId('lot-advance-week').press('Enter')
  const notices = page.locator('[data-testid="newspaper-continue"]:visible, [data-testid="release-continue"]:visible, [data-testid="period-continue"]:visible')
  await expect(async () => {
    if (await notices.count()) await notices.first().press('Enter')
    await expect(page.getByTestId('lot-nav-placed-1')).toBeVisible({ timeout: 2000 })
  }).toPass({ timeout: 90_000 })
}

test('a studio buys sound on the announced commercial date and reopens the cash and history', async ({ page }, info) => {
  await opening(page, 415)
  await lab(page)
  await page.getByRole('button', { name: 'Adoption and films' }).press('Enter')
  const buy = page.getByRole('button', { name: 'Purchase synchronized-sound access' })
  await expect(buy).toBeDisabled()
  await page.getByRole('button', { name: 'Back to lot' }).press('Enter')
  await advance(page)
  await lab(page)
  await page.getByRole('button', { name: 'Adoption and films' }).press('Enter')
  await buy.press('Enter')
  await expect(page.getByRole('region', { name: 'Review decision' })).toContainText('$200,000')
  await page.getByRole('button', { name: 'Confirm decision' }).press('Enter')
  await expect(page.getByRole('status')).toContainText('confirmed')
  await expect(buy).toBeDisabled()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByRole('button', { name: 'Open Dashboard', exact: true }).press('Enter')
  await page.getByTestId('open-recap').press('Enter')
  await page.getByText('Technology history', { exact: true }).press('Enter')
  const history = page.getByRole('table', { name: 'Technology history' })
  await expect(history).toContainText('Your studio purchased Synchronized sound access for $200,000.')
  await expect(history).toContainText('Synchronized sound reached commercial release.')
  await history.screenshot({ path: info.outputPath('purchased-sound-history.png') })
  const raw = await page.evaluate(key => localStorage.getItem(key), key)
  const state = migrateToLive(importSave(raw!)).state
  expect(state.market.tick).toBe(416)
  expect(state.studio.cash).toBe(10_936_280)
})

test('lighting remains a forecast until the public industry announcement, independent of earlier rival sound adoption', async ({ page }, info) => {
  await opening(page, 883)
  await lab(page)
  const disclosure = page.getByText('Research requirements and commercial release dates', { exact: true })
  await disclosure.press('Enter')
  const brief = page.getByRole('article', { name: 'Lighting control' })
  await expect(brief).toContainText('1937 · Week 1 – 1939 · Week 1')
  await expect(brief).toContainText('Awaiting the public announcement.')
  await expect(brief).not.toContainText('1938')
  await expect(brief).toContainText('Optional for film production')
  await brief.screenshot({ path: info.outputPath('lighting-forecast.png') })
  await page.getByRole('button', { name: 'Back to lot' }).press('Enter')
  await advance(page)
  await lab(page)
  await disclosure.press('Enter')
  await expect(brief).toContainText('Announced 1937 · Week 1')
  await expect(brief).toContainText('Commercial release · 1938 · Week 1')
  await brief.screenshot({ path: info.outputPath('announced-lighting.png') })
  await page.getByText('Technology history', { exact: true }).press('Enter')
  const history = page.getByRole('table', { name: 'Technology history' })
  await expect(history).toContainText('Lighting control announced for 1938 · Week 1.')
  await expect(history).toContainText('Marigold Motion Pictures brought Synchronized sound into operation.')
  await history.screenshot({ path: info.outputPath('public-technology-history.png') })
})
