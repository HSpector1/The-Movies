import { expect, test, type Locator, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { applyActions } from '../../src/core/actions.ts'
import { exportCurrentState, importSave, migrateToLive } from '../../src/core/save.ts'
import { tick } from '../../src/core/tick.ts'

test.use({ baseURL: process.env.STUDIO_GRID_BASE_URL ?? 'http://localhost:5179', reducedMotion: 'reduce' })
test.setTimeout(420_000)

const sessionKey = 'project-studio.active-session.v4'
const title = 'After the Last Reel Television'
const lead = 'intake-120-comedy'
const seasonId = 'tv-season-3'
const survey = [
  { audience: 'Young Adult', panel: 300, watched: 164, liked: 106, recognized: 109 },
  { audience: 'Family', panel: 250, watched: 141, liked: 94, recognized: 89 },
  { audience: 'Adult', panel: 300, watched: 184, liked: 124, recognized: 109 },
  { audience: 'Prestige', panel: 150, watched: 81, liked: 47, recognized: 48 },
]

function archivedSave(version: 87 | 88, slot: 'working' | 'named'): string {
  const path = new URL(`../../tests/fixtures/bridge/genuine-projection${version}-runtime/outgoing${version}.library.json.gz`, import.meta.url)
  const library = JSON.parse(gunzipSync(readFileSync(path)).toString())
  const checkpoint = JSON.parse(gunzipSync(Buffer.from(library.workingCheckpointJson.data, 'base64')).toString())
  return slot === 'working' ? checkpoint.currentSaveJson : checkpoint.savedSaveJson
}

function deliveredPilot() {
  let state = migrateToLive(importSave(archivedSave(88, 'named'))).state
  expect(state.market.tick).toBe(6295)
  state = applyActions(state, [{ kind: 'pitchTvPilot', commission: {
    seriesTitle: title, propertyId: 'story-property:concept-orig-0000', adoptionId: 'studio-fa1c1996-player:sound-adoption:0',
    roster: {
      writerId: 'intake-120-writer', directorId: 'intake-120-director', craftId: 'person-cohort-6240-craft-1',
      cast: { lead, antagonist: 'intake-121-drama', support: 'intake-121-comedy' },
    },
  } }])
  state = applyActions(state, [{ kind: 'acceptTvPilot', pitchId: state.television!.pilotPitches!.at(-1)!.pitchId }])
  while (state.market.tick < 6301) state = tick(state, { develop: true })
  expect(state.television!.seasons[0]).toMatchObject({ status: 'delivered', seasonId, deliveredWeek: 6301 })
  expect(state.television!.seasons[0]!.firstAiring).toBeUndefined()
  return exportCurrentState(state)
}

async function openStudio(page: Page, save: string) {
  await page.addInitScript(({ key, source }) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, source)
  }, { key: sessionKey, source: save })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByRole('button', { name: 'Open Dashboard', exact: true }).press('Enter')
}

async function nextWeek(page: Page) {
  await page.getByTestId('advance-week').press('Enter')
  const notice = page.locator('[data-testid="newspaper-continue"]:visible, [data-testid="release-continue"]:visible, [data-testid="period-continue"]:visible')
  await expect(async () => {
    if (await notice.first().isVisible()) await notice.first().press('Enter')
    const dashboard = page.getByRole('button', { name: 'Open Dashboard', exact: true })
    if (await dashboard.isVisible()) await dashboard.press('Enter')
    await expect(page.getByTestId('dash-week')).toHaveText('6302', { timeout: 2000 })
  }).toPass({ timeout: 90_000 })
}

async function openVeraFromLot(page: Page) {
  await page.getByTestId('lot-open-roster').press('Enter')
  await page.getByRole('table', { name: 'My Studio employees' })
    .getByRole('button', { name: 'View Vera Fenwick’s profile' }).press('Enter')
  const profile = page.getByRole('dialog', { name: /Vera Fenwick/ })
  const credit = profile.locator('article').filter({ hasText: title })
  await expect(credit).toContainText('Delivered week 6301')
  return credit
}

async function checkTable(table: Locator, audience: string, values: number[]) {
  const row = table.getByRole('row').filter({ has: table.page().getByRole('rowheader', { name: audience, exact: true }) })
  await expect(row.getByRole('cell')).toHaveText(values.map(String))
}

test('a licensed first broadcast reports four audiences and Vera’s recognition through her paid studio profile after reload', async ({ page }, info) => {
  const opening = deliveredPilot()
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await openStudio(page, opening)
  const season = page.getByTestId('season-row-' + seasonId)
  await expect(season).toContainText(title)
  await expect(season).toContainText('Delivered at week 6301')
  await expect(season).toContainText('received $150,000')
  await expect(season.getByText(/First broadcast audience/)).toHaveCount(0)
  await nextWeek(page)
  await season.getByText(/First broadcast audience/).press('Enter')
  const report = season.getByRole('table', { name: 'Broadcaster’s audience survey' })
  for (const row of survey) await checkTable(report, row.audience, [row.panel, row.watched, row.liked])
  await season.screenshot({ path: info.outputPath('first-broadcast-audiences.png') })
  await page.getByRole('button', { name: /(?:Back to|Open) Studio Lot/i }).press('Enter')

  for (const round of ['airing', 'reopened']) {
    if (round === 'reopened') {
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.getByTestId('recovery-dismiss').press('Enter')
    }
    const credit = await openVeraFromLot(page)
    await credit.getByText(/Who recognized Vera Fenwick/).press('Enter')
    const personal = credit.getByRole('table', { name: 'First broadcast audience survey' })
    for (const row of survey) await checkTable(personal, row.audience, [row.watched, row.recognized])
    if (round === 'reopened') await credit.screenshot({ path: info.outputPath('vera-fenwick-reopened-credit.png') })
  }
  const stored = await page.evaluate(key => localStorage.getItem(key), sessionKey)
  const saved = migrateToLive(importSave(stored!)).state
  const work = saved.television!.seasons[0]!
  expect(work.firstAiring).toMatchObject({ workId: work.workId, licenceId: work.distributionLicenceId, week: 6301 })
  expect(saved.talent.find(person => person.id === lead)?.fame).toBe(6)
  expect(errors).toEqual([])
  writeFileSync(info.outputPath('broadcast.json'), JSON.stringify({
    title, lead, week: saved.market.tick, openingSha256: createHash('sha256').update(opening).digest('hex'),
    firstAiring: work.firstAiring, fame: 6, errors,
  }, null, 2))
})

test('the archived paid pilot keeps its Vera Fenwick credit without acquiring a retrospective audience', async ({ page }, info) => {
  await openStudio(page, archivedSave(87, 'working'))
  const season = page.getByTestId('season-row-' + seasonId)
  await expect(season).toContainText('received $150,000')
  await nextWeek(page)
  await expect(season).toContainText(title)
  await expect(season.getByText(/First broadcast audience/)).toHaveCount(0)
  await page.getByRole('button', { name: /(?:Back to|Open) Studio Lot/i }).press('Enter')
  const credit = await openVeraFromLot(page)
  await expect(credit.getByText(/Who recognized/)).toHaveCount(0)
  await credit.screenshot({ path: info.outputPath('legacy-pilot-credit.png') })
})
