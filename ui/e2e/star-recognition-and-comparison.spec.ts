import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { exportSaveJson, importSaveJson } from '../src/engine/adapter.ts'
import { starBreakthroughOpening } from '../../tests/helpers/star-breakthrough.ts'
import { starRecognition } from '../../src/core/starRecognition.ts'
import { newFoundedGame } from '../src/test/founding.ts'

const sessionKey = 'project-studio.active-session.v4'
test.use({ baseURL: process.env.STUDIO_GRID_BASE_URL ?? 'http://localhost:5179', reducedMotion: 'reduce' })

async function openSave(page: Page, save: string) {
  await page.addInitScript(({ key, source }) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, source)
  }, { key: sessionKey, source: save })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
}

async function savedState(page: Page) {
  const json = await page.evaluate(key => localStorage.getItem(key), sessionKey)
  if (!json) throw new Error('No active studio save')
  const loaded = importSaveJson(json)
  if (!loaded.ok) throw new Error(loaded.error)
  return loaded.state
}

const players = [
  { name: 'Arden Hale', age: 30, fame: 70, background: 'stage' },
  { name: 'Nora Finch', age: 25, fame: 85, background: 'music' },
]

function rowFor(table: Locator, name: string) {
  return table.locator('tbody.staff-row').filter({ has: table.page().getByRole('checkbox', { name: 'Select ' + name + ' for comparison' }) })
}

async function compareBoth(page: Page, table: Locator) {
  const starsOnly = page.getByRole('checkbox', { name: 'Stars only', exact: true })
  await starsOnly.check()
  await expect(rowFor(table, 'Arden Hale')).toHaveCount(0)
  await expect(rowFor(table, 'Nora Finch')).toBeVisible()
  await starsOnly.uncheck()
  for (const person of players) {
    await table.getByRole('checkbox', { name: 'Select ' + person.name + ' for comparison' }).check()
  }
  await page.getByRole('button', { name: 'Compare selected (2)', exact: true }).click()
  await expect(table.locator('tbody.staff-row')).toHaveCount(2)
  await table.getByRole('button', { name: 'Star power', exact: true }).click()
  for (const person of players) {
    const row = rowFor(table, person.name)
    await expect(row.getByTitle('Star Power above 70')).toHaveCount(person.fame > 70 ? 1 : 0)
    const columns = await table.getByRole('columnheader').allTextContents()
    const rating = columns.findIndex(label => label.toLowerCase().includes('star power'))
    await expect(row.locator('tr').first().locator('th, td').nth(rating)).toHaveText(String(person.fame))
  }
}

test('two crossover careers can be picked, compared and signed at the strict Star threshold', async ({ page }, info) => {
  test.setTimeout(420_000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await openSave(page, exportSaveJson(newFoundedGame('stars-and-contracts')))
  await page.getByTestId('lot-open-roster').press('Enter')
  await page.getByRole('button', { name: 'Browse free agents' }).click()
  const market = page.getByRole('table', { name: 'Free agents', exact: true })
  for (const person of players) {
    await page.getByRole('button', { name: 'Create crossover star', exact: true }).click()
    const form = page.getByRole('form', { name: 'Create crossover star' })
    await form.getByLabel('Name', { exact: true }).fill(person.name)
    await form.getByLabel('Background').selectOption(person.background)
    await form.getByRole('spinbutton', { name: 'Age', exact: true }).fill(String(person.age))
    await form.getByLabel('Star power').fill(String(person.fame))
    await form.getByRole('button', { name: 'Add to free agents' }).click()
    await expect(market.getByRole('heading', { name: person.name })).toBeFocused()
  }

  await compareBoth(page, market)
  await page.screenshot({ path: info.outputPath('free-agent-comparison.png') })
  const before = await savedState(page)
  const contracts = []
  for (const person of players) {
    const candidate = rowFor(market, person.name)
    const id = before.talent.find(row => row.name === person.name)!.id
    await candidate.getByRole('button', { name: 'Review terms' }).click()
    await candidate.getByTestId('hiring-sign-' + id + '-52').click()
    await expect(page.getByText(person.name + ' signed for 1 year.')).toBeVisible()
    await expect(candidate).toHaveCount(0)
    const after = await savedState(page)
    const contract = after.contracts.find(row => row.talentId === id)!
    expect(contract.termWeeks).toBe(52)
    contracts.push({ name: person.name, ...contract })
  }
  const hired = await savedState(page)
  expect(hired.studio.cash).toBeCloseTo(before.studio.cash - contracts.reduce((sum, row) => sum + row.signingBonus, 0), 2)
  await page.getByRole('button', { name: 'Studio roster' }).click()
  const roster = page.getByRole('table', { name: 'My Studio employees' })
  await compareBoth(page, roster)
  await page.screenshot({ path: info.outputPath('paid-roster-comparison.png') })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByTestId('lot-open-roster').press('Enter')
  await compareBoth(page, roster)
  for (const person of players) {
    await roster.getByRole('button', { name: 'View ' + person.name + '’s profile' }).click()
    const profile = page.getByRole('dialog')
    await expect(profile.getByTitle('Star Power above 70')).toHaveCount(person.fame > 70 ? 1 : 0)
    await expect(profile).not.toContainText('Star breakthrough')
    if (person.fame > 70) await profile.screenshot({ path: info.outputPath('reopened-crossover-profile.png') })
    await page.getByTestId('talent-profile-close').click()
  }
  const reopened = await savedState(page)
  expect(reopened.contracts).toEqual(hired.contracts)
  expect(reopened.studio.cash).toBe(hired.studio.cash)
  writeFileSync(info.outputPath('contracts.json'), JSON.stringify({ week: reopened.market.tick,
    before: before.studio.cash, after: reopened.studio.cash, contracts, errors }, null, 2))
  expect(errors).toEqual([])
})

test('an earned film release opens a dated Star breakthrough on the lot and survives a fresh browser load', async ({ page }, info) => {
  test.setTimeout(420_000)
  const opening = starBreakthroughOpening()
  const { talentId, title, productionId } = opening
  const name = opening.state.talent.find(person => person.id === talentId)!.name
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  expect(starRecognition(opening.state, talentId)).toEqual({ title: null, firstBreakthrough: null })
  await openSave(page, exportSaveJson(opening.state))
  const alert = page.getByRole('button', { name: name + ' became a Star · ' + title, exact: true })
  await expect(alert).toHaveCount(0)
  await page.getByRole('button', { name: 'Open Dashboard', exact: true }).press('Enter')
  await page.getByTestId('release-commit').press('Enter')
  await expect(page.getByTestId('release-commit-review')).toContainText(title)
  await page.getByTestId('release-commit-confirm').press('Enter')
  await page.getByTestId('advance-week').press('Enter')
  // The release and newspaper may interpose while the Dashboard or the lot is being restored.
  const exit = page.locator('[data-testid="newspaper-continue"]:visible, [data-testid="release-continue"]:visible, [data-testid="autopsy-close"]:visible, [data-testid="period-continue"]:visible')
  const toLot = page.locator('[data-testid="back-to-studio-lot"]:visible, [data-testid="open-studio-lot"]:visible')
  await expect(async () => {
    if (await exit.first().isVisible()) await exit.first().press('Enter')
    else if (await toLot.first().isVisible()) await toLot.first().press('Enter')
    await expect(alert).toBeVisible({ timeout: 1500 })
  }).toPass({ timeout: 150_000 })
  await alert.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('earned-lot-alert.png') })
  for (const stage of ['release', 'reopened']) {
    if (stage === 'reopened') {
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.getByTestId('recovery-dismiss').press('Enter')
    }
    await alert.press('Enter')
    const profile = page.getByRole('dialog', { name: new RegExp(name) })
    await expect(profile).toBeVisible()
    await expect(profile.getByTitle('Star Power above 70')).toBeVisible()
    const milestone = profile.getByText(/Star breakthrough/)
    await expect(milestone).toContainText(title)
    await expect(milestone).toContainText('70+ Star Power')
    if (stage === 'reopened') await profile.screenshot({ path: info.outputPath('reopened-earned-profile.png') })
    await page.getByTestId('talent-profile-close').press('Enter')
  }
  const final = await savedState(page)
  const record = starRecognition(final, talentId).firstBreakthrough!
  expect(final.market.tick).toBe(opening.state.market.tick + 1)
  expect(record).toMatchObject({ filmId: productionId, filmTitle: title, week: opening.state.market.tick })
  expect(record.starPower).toBeGreaterThan(70)
  expect(record.starPower).toBeLessThan(71)
  writeFileSync(info.outputPath('breakthrough.json'), JSON.stringify({ name, talentId, week: final.market.tick, record, errors }, null, 2))
  expect(errors).toEqual([])
})

test('the late studio keeps its paid older performers while offering only current working-age free agents', async ({ page }, info) => {
  test.setTimeout(420_000)
  const archive = new URL('../../tests/fixtures/bridge/genuine-projection87-runtime/outgoing87.library.json.gz', import.meta.url)
  const library = JSON.parse(gunzipSync(readFileSync(archive)).toString('utf8'))
  const checkpoint = JSON.parse(gunzipSync(Buffer.from(library.workingCheckpointJson.data, 'base64')).toString('utf8'))
  await openSave(page, checkpoint.currentSaveJson)
  await page.getByTestId('lot-open-roster').press('Enter')
  const roster = page.getByRole('table', { name: 'My Studio employees' })
  const carole = rowFor(roster, 'Carole Ravel')
  await expect(carole).toContainText('156')
  await carole.getByRole('button', { name: 'View Carole Ravel’s profile' }).press('Enter')
  await expect(page.getByRole('dialog')).toContainText('Carole Ravel')
  await page.getByTestId('talent-profile-close').press('Enter')
  await page.getByRole('button', { name: 'Browse free agents' }).press('Enter')
  const market = page.getByRole('table', { name: 'Free agents', exact: true })
  await market.getByRole('button', { name: 'Age', exact: true }).click()
  await market.getByRole('button', { name: 'Age', exact: true }).click()
  const ages = (await market.locator('[data-stat="age"]').allTextContents()).map(Number)
  expect(ages.length).toBeGreaterThan(10)
  expect(ages[0]).toBe(Math.max(...ages))
  expect(Math.max(...ages)).toBeLessThan(100)
  await page.screenshot({ path: info.outputPath('late-studio-free-agent-ages.png') })
  await page.getByRole('searchbox', { name: 'Find people' }).fill('Buster Voss')
  await expect(page.getByTestId('hiring-empty')).toContainText('No free agents match')
  const restored = await savedState(page)
  expect(restored.talent.find(person => person.id === 't-act-14')).toMatchObject({ name: 'Buster Voss', age: 174 })
  expect(restored.contracts.find(contract => contract.talentId === 't-act-02')?.endWeekExclusive).toBe(6396)
  writeFileSync(info.outputPath('late-market.json'), JSON.stringify({
    week: restored.market.tick, marketCount: ages.length, maximumAge: Math.max(...ages), retainedPerformer: 'Carole Ravel',
  }, null, 2))
})
