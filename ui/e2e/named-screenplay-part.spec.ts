import { expect, test, type Page } from '@playwright/test'
import { exportSave, makeSave } from '../../src/core/index.ts'
import { namedPartOpening } from '../../tests/helpers/named-part-film.ts'

const sessionKey = 'project-studio.active-session.v4'
test.use({ baseURL: process.env.STUDIO_GRID_BASE_URL ?? 'http://localhost:5179', reducedMotion: 'reduce' })

async function dashboard(page: Page) {
  const interruptions = page.locator('[data-testid="newspaper-continue"]:visible,[data-testid="release-continue"]:visible,[data-testid="autopsy-close"]:visible,[data-testid="period-continue"]:visible,[data-testid="writers-room-back"]:visible')
  while (await interruptions.first().isVisible()) await interruptions.first().press('Enter')
  const dashboardButton = page.getByRole('button', { name: 'Open Dashboard', exact: true })
  if (await dashboardButton.isVisible()) await dashboardButton.press('Enter')
  await expect(page.getByTestId('dash-week')).toBeVisible({ timeout: 90000 })
}

test('a screenplay character can be omitted, cast, paid once, filmed and found after release', async ({ page }, testInfo) => {
  test.setTimeout(900000)
  const { state, projectId, production, talentId } = namedPartOpening()
  const productionId = 'prod-0001'
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(({ key, save }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, save)
  }, { key: sessionKey, save: exportSave(makeSave(state)) })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByTestId('studio-lot-screen').waitFor()
  await dashboard(page)
  await page.getByTestId('assemble-film').press('Enter')
  const script = page.getByTestId('script-card-' + projectId)
  await script.getByRole('button', { name: 'Add a named character', exact: true }).press('Enter')
  await script.getByLabel('Character name').fill('Mara Vale')
  await script.getByRole('button', { name: 'Add to screenplay' }).press('Enter')
  await expect(script.getByRole('heading', { name: 'Mara Vale' })).toBeVisible()

  await script.getByTestId('script-action-openPackage-' + projectId).press('Enter')
  const part = page.getByRole('region', { name: 'Named screenplay character' })
  await expect(part).toContainText('Choose a performer')
  const picks = { director: production.directorId, ...production.cast, craft: production.craftIds[0]! }
  for (const [role, id] of Object.entries(picks)) {
    await page.getByTestId('picker-' + role).getByTestId('talent-' + id).press('Enter')
  }
  await part.getByLabel('Actor for Mara Vale').selectOption(production.cast.lead)
  await expect(part).toContainText('already has another role')
  await expect(part.getByRole('button', { name: 'Choose actor' })).toBeDisabled()
  await page.getByTestId('assembly-next').press('Enter')
  await page.getByTestId('assembly-next').press('Enter')
  await expect(page.getByTestId('greenlight')).toBeDisabled()
  await part.getByRole('button', { name: 'Leave character out' }).press('Enter')
  await expect(part).toContainText('no fee')
  const baseQuote = await page.getByTestId('release-commitment').innerText()
  await part.getByLabel('Actor for Mara Vale').selectOption(talentId)
  await expect(part).toContainText('week 5')
  await expect(part).toContainText('$15,155')
  await part.getByRole('button', { name: 'Choose actor' }).press('Enter')
  await expect(part).toContainText('Fredric Ravel as Mara Vale')
  const paidQuote = await page.getByTestId('release-commitment').innerText()
  const dollars = (text: string) => Number(text.replace(/[^0-9.]/g, ''))
  expect(dollars(paidQuote) - dollars(baseQuote)).toBe(15155)
  await part.screenshot({ path: testInfo.outputPath('casting-offer.png') })
  await page.getByTestId('greenlight').press('Enter')

  for (let week = 1; week <= 9; week++) {
    await dashboard(page)
    await expect(page.getByTestId('dash-week')).toContainText(String(week))
    if (week === 5) {
      await page.getByTestId('production-command-assignShootingDirector-' + productionId).press('Enter')
      await page.getByTestId('production-command-scheduleShootingTake-' + productionId).press('Enter')
    }
    if (week === 9) {
      await page.getByTestId('release-commit').press('Enter')
      await page.getByTestId('release-commit-confirm').press('Enter')
    }
    await page.getByTestId('advance-week').press('Enter')
  }
  await dashboard(page)
  await expect(page.getByTestId('dash-week')).toContainText('10')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await dashboard(page)
  await page.getByTestId('chronicle-' + productionId).press('Enter')
  await expect(page.getByTestId('record-participant-' + production.cast.lead)).toBeVisible()
  await page.getByRole('button', { name: 'Fredric Ravel', exact: true }).press('Enter')
  const credit = page.getByRole('region', { name: 'Named screenplay credits' })
  await expect(credit).toContainText('Mara Vale')
  await expect(credit).toContainText('The Crimson Archipelago')
  await expect(credit).toContainText('Filmed week 5 · Released week 9')
  await credit.screenshot({ path: testInfo.outputPath('released-actor.png') })
  await page.getByTestId('talent-profile-close').press('Enter')
  await page.getByTestId('film-record-back').press('Enter')
  await dashboard(page)
  await page.getByTestId('open-roster').press('Enter')
  await page.getByTestId('roster-release-' + talentId).press('Enter')
  const termination = page.getByTestId('roster-confirm-release-' + talentId)
  await expect(termination).toContainText('$')
  await termination.press('Enter')
  await expect(page.getByTestId('roster-card-' + talentId)).toHaveCount(0)
  await page.getByTestId('roster-back').press('Enter')
  await dashboard(page)
  await page.getByTestId('open-saves').press('Enter')
  const download = page.waitForEvent('download')
  await page.getByTestId('download-save').press('Enter')
  const savedPath = testInfo.outputPath('Mara Vale in The Crimson Archipelago.save.json')
  await (await download).saveAs(savedPath)
  await page.getByTestId('saves-import-file').setInputFiles(savedPath)
  await page.getByTestId('saves-import-preview').waitFor()
  await page.getByTestId('saves-import').press('Enter')
  await dashboard(page)
  await page.getByTestId('open-talent-hub').press('Enter')
  await page.getByTestId('hub-talent-' + talentId).press('Enter')
  await expect(credit).toContainText('Scouted acting 34 → 34')
  await expect(page.getByTestId('hub-profile-identity')).toContainText('Credited roles · Actor')
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), sessionKey)
  expect(saved.state.contracts.some((row: { talentId: string }) => row.talentId === talentId)).toBe(false)
  await credit.screenshot({ path: testInfo.outputPath('former-employee-credit.png') })
  const fees = saved.state.ledger.filter((row: { productionId?: string; talentId?: string }) =>
    row.productionId === productionId && row.talentId === talentId)
  expect(fees.map((row: { amount: number }) => row.amount)).toEqual([-15155])
  expect(errors).toEqual([])
})
