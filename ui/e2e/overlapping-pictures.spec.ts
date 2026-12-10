import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const sessionKey = 'project-studio.active-session.v4'
const save = gunzipSync(readFileSync(new URL('../../tests/fixtures/overlapping-pictures-2041.save.json.gz', import.meta.url))).toString('utf8')
test.use({ baseURL: process.env.STUDIO_GRID_BASE_URL ?? 'http://localhost:5179', reducedMotion: 'reduce' })

const films = [
  { script: 'script-0000', id: 'prod-6295', title: 'The Iron Insurgent', director: 't-dir-08', lead: 't-act-02', antagonist: 't-act-05', support: 't-act-13', craft: 't-cra-02', leadName: 'Carole Ravel' },
  { script: 'script-0031', id: 'prod-6295-1', title: 'The Wayward Cartel', director: 'intake-120-director', lead: 'intake-120-comedy', antagonist: 'intake-120-drama', support: 'intake-121-comedy', craft: 'person-cohort-6240-craft-1', leadName: 'Vera Fenwick' },
] as const

async function dashboard(page: Page) {
  const reports = page.locator('[data-testid="newspaper-continue"]:visible,[data-testid="release-continue"]:visible,[data-testid="autopsy-close"]:visible,[data-testid="autopsy-back"]:visible,[data-testid="period-continue"]:visible')
  while (await reports.first().isVisible()) await reports.first().press('Enter')
  const writersBack = page.getByTestId('writers-room-back')
  if (await writersBack.isVisible()) await writersBack.press('Enter')
  const open = page.getByRole('button', { name: 'Open Dashboard', exact: true })
  if (await open.isVisible()) await open.press('Enter')
  await expect(page.getByTestId('dash-week')).toBeVisible({ timeout: 90_000 })
}

test('two paid pictures share the studio and reopen with different leading actors', async ({ page }, testInfo) => {
  test.setTimeout(900_000)
  // This solvent week-6295 studio earned its capital through ordinary play. The second
  // screenplay is accepted, and neither film has a contracted package when the test opens.
  await page.addInitScript(({ key, json }) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, json)
  }, { key: sessionKey, json: save })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByTestId('studio-lot-screen').waitFor({ state: 'visible' })
  for (const film of films) {
    await dashboard(page)
    await page.getByTestId('assemble-film').press('Enter')
    await page.getByTestId('script-action-openPackage-' + film.script).press('Enter')
    if (film === films[1]) {
      const carole = page.getByTestId('picker-lead').getByTestId('talent-' + films[0].lead)
      await expect(carole).toBeDisabled()
      await expect(carole).toHaveAccessibleDescription(/The Iron Insurgent.*Estimated return in week 6303/)
    }
    for (const role of ['director', 'lead', 'antagonist', 'support', 'craft'] as const) {
      await page.getByTestId('picker-' + role).getByTestId('talent-' + film[role]).press('Enter')
    }
    await page.getByTestId('assembly-next').press('Enter')
    await expect(page.getByTestId('forecast-display')).toBeVisible()
    await page.getByTestId('assembly-next').press('Enter')
    await page.getByTestId('greenlight').press('Enter')
  }

  for (let week = 6295; week <= 6303; week++) {
    await dashboard(page)
    await expect(page.getByTestId('dash-week')).toContainText(String(week))
    if (week === 6299) {
      for (const film of films) {
        for (const command of ['assignShootingDirector', 'scheduleShootingTake']) {
          await page.getByTestId('production-command-' + command + '-' + film.id).press('Enter')
        }
      }
      await page.getByTestId('back-to-studio-lot').press('Enter')
      for (const film of films) {
        const choice = page.getByTestId('hollywood-select-production-' + film.id)
        await expect(choice).toContainText(film.title)
        await choice.press('Enter')
        await expect(choice).toHaveAttribute('aria-pressed', 'true')
        await expect(page.getByTestId('hollywood-current-production')).toContainText(film.title)
        await page.screenshot({ path: testInfo.outputPath(film.id + '-shoot.png') })
      }
      await dashboard(page)
    }
    if (week === 6303) {
      for (const film of films) {
        await page.getByTestId('release-commit').press('Enter')
        await expect(page.getByTestId('release-commit-review')).toContainText(film.title)
        await page.getByTestId('release-commit-confirm').press('Enter')
      }
    }
    await page.getByTestId('advance-week').press('Enter')
  }

  await dashboard(page)
  await expect(page.getByTestId('dash-week')).toContainText('6304')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  for (const film of films) {
    await dashboard(page)
    await expect(page.getByTestId('release-' + film.id)).toContainText(film.title)
    await page.getByTestId('chronicle-' + film.id).press('Enter')
    await expect(page.getByTestId('record-participant-' + film.lead)).toContainText(film.leadName)
    await page.getByTestId('film-record-back').press('Enter')
  }
  expect(errors).toEqual([])
})
