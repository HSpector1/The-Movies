import { test, expect, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { exportCurrentState, importSave, migrateToLive } from '../../src/core/save.ts'
import { episodeSeasonBeforeDelivery } from '../../tests/helpers/episode-season.ts'

test.use({baseURL: process.env.STUDIO_GRID_BASE_URL ?? 'http://localhost:5179', reducedMotion:'reduce'})
test.setTimeout(600_000)
const sessionKey = 'project-studio.active-session.v4'

async function dashboard(page: Page) {
  const button = page.getByRole('button', { name: 'Open Dashboard', exact: true })
  if (await button.isVisible()) await button.press('Enter')
}
async function enterDashboard(page: Page) {
  const week = page.getByTestId('dash-week')
  const button = page.getByRole('button', { name: 'Open Dashboard', exact: true })
  await expect(week.or(button).first()).toBeVisible({timeout: 90_000})
  await dashboard(page)
  await expect(week).toBeVisible({timeout: 90_000})
}
async function step(page: Page, week: number) {
  await page.getByTestId('advance-week').press('Enter')
  const notice = page.locator('[data-testid="newspaper-continue"]:visible, [data-testid="release-continue"]:visible, [data-testid="period-continue"]:visible')
  await expect(async () => {
    if (await notice.first().isVisible()) await notice.first().press('Enter')
    await dashboard(page)
    await expect(page.getByTestId('dash-week')).toHaveText(String(week), {timeout: 2000})
  }).toPass({timeout: 90_000})
}

test('files two double bills, sees all six episodes air, and reopens the named season calendar', async ({page, browser}, info) => {
  const opening = episodeSeasonBeforeDelivery()
  const original = opening.television!.seasons.at(-1)!
  const title = opening.television!.series.find(s => s.seriesId === original.seriesId)!.title
  const T = opening.market.tick + 1
  await page.addInitScript(({key, source}) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key,source)
  }, {key:sessionKey, source:exportCurrentState(opening)})
  await page.goto('/', {waitUntil:'domcontentloaded'})
  await page.getByTestId('recovery-dismiss').press('Enter')
  await enterDashboard(page)
  const row = page.getByTestId(`season-row-${original.seasonId}`)
  const board = row.getByRole('region', {name:'Episode running order'})
  await expect(row).toContainText(title)
  await board.getByRole('button',{name:'Schedule six episodes'}).press('Enter')
  await expect(board).toContainText('6 broadcast weeks')
  for (const episode of [2,5]) await board.getByRole('combobox',{name:`Episode ${episode} slot`}).selectOption('paired')
  await expect(board).toContainText('4 broadcast weeks')
  await expect(board).toContainText('3 weeks after delivery')
  await board.getByRole('button',{name:'File episode schedule'}).press('Enter')
  await expect(board.getByRole('cell',{name:'Awaiting delivery',exact:true})).toHaveCount(6)
  await step(page, T)
  await expect(row).toContainText(`Delivered at week ${T}`)
  await expect(board).toContainText(`Finale: Week ${T+3}`)
  await row.screenshot({path:info.outputPath('season-one-filed-dates.png')})
  for (const [offset,count] of [2,3,5,6].entries()) {
    await step(page,T+offset+1)
    await expect(board.getByRole('cell',{name:'Aired',exact:true})).toHaveCount(count)
  }
  await expect(board.getByRole('button',{name:'Revise episode schedule'})).toHaveCount(0)
  await page.getByTestId('open-saves').press('Enter')
  const download = page.waitForEvent('download')
  await page.getByTestId('download-save').press('Enter')
  const path = info.outputPath(`${title} - completed episode calendar.save.json`)
  await (await download).saveAs(path)
  const bytes = readFileSync(path,'utf8')
  const restored = migrateToLive(importSave(bytes)).state
  const work = restored.television!.seasons.find(s => s.seasonId === original.seasonId)!
  expect(work.episodeSchedule!.aired.map(a=>a.week)).toEqual([T,T,T+1,T+2,T+2,T+3])
  const fresh = await browser.newContext({baseURL:info.project.use.baseURL})
  try {
    const freshPage = await fresh.newPage()
    await freshPage.goto('/',{waitUntil:'domcontentloaded'})
    await freshPage.getByTestId('import-text').fill(bytes)
    await freshPage.getByTestId('import-save').press('Enter')
    await enterDashboard(freshPage)
    const savedBoard = freshPage.getByTestId(`season-row-${original.seasonId}`).getByRole('region',{name:'Episode running order'})
    await expect(savedBoard.getByRole('cell',{name:'Aired',exact:true})).toHaveCount(6)
    await expect(savedBoard).toContainText(`Finale: Week ${T+3}`)
    await freshPage.getByTestId(`season-row-${original.seasonId}`).screenshot({path:info.outputPath('season-one-reopened-episode-dates.png')})
  } finally { await fresh.close() }
  const agreement=restored.television!.agreements.find(a=>a.agreementId===work.agreementId)!
  writeFileSync(info.outputPath('played.json'),JSON.stringify({title,seasonId:work.seasonId,workId:work.workId,
    licence:work.distributionLicenceId, deliveredWeek:T, earned:agreement.earned, distributionWeeks:agreement.terms.distributionWeeks,
    schedule:work.episodeSchedule, reopenedWeek:restored.market.tick},null,2)+'\n')
})
