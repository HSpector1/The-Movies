import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { exportCurrentState, importSave, migrateToLive } from '../../src/core/save.ts'
import { tick } from '../../src/core/tick.ts'
import { advanceNamedPartProduction } from '../../tests/helpers/named-part-film.ts'
import { starBreakthroughOpening } from '../../tests/helpers/star-breakthrough.ts'

test.use({ baseURL: process.env.STUDIO_GRID_BASE_URL ?? 'http://localhost:5179', reducedMotion: 'reduce' })
test.setTimeout(240_000)

function archive(stage: string) {
  const file = new URL('../../tests/fixtures/p14/genuine-v37-c3-corpus/genuine-v37-c3-' + stage + '.json.gz', import.meta.url)
  return migrateToLive(importSave(gunzipSync(readFileSync(file)).toString('utf8'))).state
}

async function openStudio(page: Page, save: string) {
  await page.addInitScript(source => {
    const key = 'project-studio.active-session.v4'
    if (!localStorage.getItem(key)) localStorage.setItem(key, source)
  }, save)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
}

async function talentHub(page: Page, name: string) {
  await page.getByRole('button', { name: 'Open Dashboard', exact: true }).press('Enter')
  await page.getByTestId('open-talent-hub').press('Enter')
  await page.getByRole('button', { name: 'Open ' + name + ' profile', exact: true }).press('Enter')
  return page.getByTestId('hub-profile')
}

test('My Studio distinguishes a paid actor’s recorded high from the first Star breakthrough', async ({ page }, info) => {
  const { state, productionId } = starBreakthroughOpening()
  await openStudio(page, exportCurrentState(advanceNamedPartProduction(state, productionId)))
  await page.getByTestId('lot-open-roster').press('Enter')
  await page.getByRole('button', { name: 'View Inez Mercer’s profile', exact: true }).press('Enter')
  const profile = page.getByRole('dialog', { name: /Inez Mercer/ })
  const record = profile.getByTestId('star-power-record')
  await expect(record).toContainText('Recorded peak Star Power · 70.30')
  await expect(record).toContainText('After release · The Crimson Archipelago · 1920')
  await expect(profile.getByText(/Star breakthrough/)).toContainText('The Crimson Archipelago')
  await profile.screenshot({ path: info.outputPath('inez-recorded-peak.png') })
})

test('Talent Hub reopens a paid writer with a current rating below her earlier recorded peak', async ({ page }, info) => {
  let state = archive('preannouncement-week103')
  while (state.market.tick < 106) state = tick(state, { develop: true })
  await openStudio(page, exportCurrentState(state))
  for (let visit = 0; visit < 2; visit++) {
    if (visit) {
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.getByTestId('recovery-dismiss').press('Enter')
    }
    const profile = await talentHub(page, 'Olive Hart')
    const record = profile.getByTestId('star-power-record')
    await expect(record).toContainText('Recorded peak Star Power · 47.41')
    await expect(record).toContainText('After release · The Restless Estuary · 1921')
    await expect(record).toContainText('Current Star Power · 47.33')
    await expect(profile.getByText(/Star breakthrough/)).toHaveCount(0)
    if (visit) await profile.locator('.card').first().screenshot({ path: info.outputPath('olive-recorded-peak.png') })
  }
})

test('an older acting retiree keeps their current reading and the gap in past film ratings', async ({ page }, info) => {
  await openStudio(page, exportCurrentState(archive('retired-week208')))
  const profile = await talentHub(page, 'C3 Actor With Directing Aptitude')
  const record = profile.getByTestId('star-power-record')
  await expect(record).toContainText('Current Star Power · 25.00')
  await expect(record).toContainText('Recorded peak unknown')
  await expect(record).toContainText('3 earlier film credits')
  await profile.getByTestId('profile-career-dates').locator('summary').press('Enter')
  await expect(profile.getByTestId('profile-career-dates')).toContainText('Retired from acting')
  await profile.locator('.card').first().screenshot({ path: info.outputPath('alumnus-unknown-peak.png') })

  await profile.getByTestId('hub-to-roster').press('Enter')
  await page.getByRole('button', { name: 'Open Cecil Arden profile', exact: true }).press('Enter')
  const cecil = page.getByTestId('hub-profile')
  await expect(cecil.getByTestId('star-power-record')).toContainText('Recorded peak Star Power · 75.73')
  await expect(cecil.getByTestId('star-power-record')).toContainText('The Wild Cascade · 1923 · Week 46')
  await expect(cecil.getByText(/Star breakthrough/)).toContainText('Return to Boulevard · 1921 · Week 24')
  await cecil.locator('.card').first().screenshot({ path: info.outputPath('cecil-peak-and-breakthrough.png') })
})

test('My Studio keeps Rowan’s first recorded 100 across 25 paid films without awarding a new breakthrough', async ({ page }, info) => {
  const file = new URL('../../tests/fixtures/bridge/recorded-star-power/rowan-25.save.json.gz', import.meta.url)
  await openStudio(page, gunzipSync(readFileSync(file)).toString('utf8'))
  await page.getByTestId('lot-open-roster').press('Enter')
  await page.getByRole('button', { name: 'View Rowan Vail’s profile', exact: true }).press('Enter')
  const profile = page.getByRole('dialog', { name: /Rowan Vail/ })
  await expect(profile.getByTitle('Star Power above 70')).toBeVisible()
  await expect(profile.getByTestId('talent-profile-starpower')).toHaveText('100.0')
  const record = profile.getByTestId('star-power-record')
  await expect(record).toContainText('Recorded peak Star Power · 100.00')
  await expect(record).toContainText('At release · The Iron Insurgent · 2041 · Week 12')
  await expect(profile.getByText(/Star breakthrough/)).toHaveCount(0)

  const credits = profile.getByTestId('talent-profile-history').getByTestId(/^career-impact-name-/)
  await expect(credits).toHaveCount(25)
  await expect(credits.first()).toHaveText('House of Alchemist')
  await expect(credits.nth(23)).toHaveText('The Last Wilderness')
  await expect(credits.last()).toHaveText('The Iron Insurgent')
  await profile.screenshot({ path: info.outputPath('rowan-25-film-peak.png') })
})
