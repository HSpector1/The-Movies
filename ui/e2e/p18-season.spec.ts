// ── P18 browser journey: commission, deliver and reopen a limited-series season ──
//
// Follows p17-continuation.spec.ts: stable test ids, a save imported through the Start screen, and real weeks walked
// through the newspaper and release screens. The fixture is the P18 route the core lane runs GREEN
// (tests/helpers/p18-season-world.ts, seed p18-sprint12-season-01): two idle film crews, the player's P16 property, the
// operational synchronized-sound chain and six idle contracted people, about 440 real ticks.
//
// FIX-S13B-1 (green-r6 B): the same bytes built in Node validated in Node but the page refused them ("validateSaveV45:
// sharedMarket assessment … factor does not reconcile with p15a1-market-v2"): the save validator re-runs the market law
// with exact equality, and the two engines' arithmetic disagreed on one assessment. So the fixture is now built IN THE
// PAGE, by the engine that will validate it: the dev server's own modules (Vite serves the repo root), exported, replayed
// byte-identically there, then loaded through the visible import control. The build writes no App state; every
// step that changes the studio is a visible control.

import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { SEED } from '../../tests/helpers/p18-season-world.ts'

const STUDIO_LOT_OVERVIEW_FLAG = 'project-studio.flags.studio-lot-overview'
const MAX_WEEKS_TO_FIRST_UNIT = 4

const WORLD_MODULE = `/@fs${encodeURI(fileURLToPath(new URL('../../tests/helpers/p18-season-world.ts', import.meta.url)))}`

/** Built in the page (not at collection) by the dev server's engine, then proved byte-identical through export/import there. */
async function fixture(page: Page): Promise<{ bytes: string; week: number }> {
  return page.evaluate(async ({ world, adapter }) => {
    const route = (await import(/* @vite-ignore */ world)).buildSeasonWorld()
    const engine = await import(/* @vite-ignore */ adapter)
    const bytes: string = engine.exportSaveJson(route.state)
    const replay = engine.importSaveJson(bytes)
    if (!replay.ok) throw new Error(`premise: the p18 fixture imports in the page: ${replay.error}`)
    if (replay.converted || engine.exportSaveJson(replay.state) !== bytes) throw new Error('premise: the p18 fixture replays byte-identically in the page')
    return { bytes, week: route.state.market.tick as number }
  }, { world: WORLD_MODULE, adapter: '/src/engine/adapter.ts' })
}

test.beforeEach(async ({ page }, testInfo) => {
  if (process.env['STUDIO_TV_PILOT_LOT'] === '1' && testInfo.title.startsWith('Outside pilot')) return
  await page.addInitScript((key) => localStorage.setItem(key, '0'), STUDIO_LOT_OVERVIEW_FLAG)
})

async function shot(page: Page, name: string) {
  await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true })
}

/** One real week from the Dashboard (p17-continuation.spec.ts's poll per screen), back on the Dashboard. */
async function advanceWeek(page: Page) {
  const before = Number(await page.getByTestId('dash-week').textContent())
  expect(Number.isSafeInteger(before), 'premise: the Dashboard shows a whole week').toBe(true)
  const continuedWeek = String(before + 1)
  await expect(page.getByTestId('advance-week')).toBeEnabled()
  await page.getByTestId('advance-week').click()
  for (let transition = 0; transition < 6; transition++) {
    let destination = 'pending'
    await expect.poll(async () => {
      if (await page.getByTestId('newspaper-reveal').isVisible()) destination = 'newspaper'
      else if (await page.getByTestId('release-list').isVisible()) destination = 'release'
      else if (await page.getByTestId('dash-week').isVisible()
        && (await page.getByTestId('dash-week').textContent()) === continuedWeek) destination = 'dashboard'
      else if (await page.getByRole('button', {name: 'Open Dashboard', exact: true}).isVisible()) destination = 'lot'
      else destination = 'pending'
      return destination
    }, {timeout: 90_000}).not.toBe('pending')
    if (destination === 'dashboard') return
    if (destination === 'lot') { await page.getByRole('button', {name: 'Open Dashboard', exact: true}).click(); continue }
    if (destination === 'newspaper') await page.getByTestId('newspaper-continue').click()
    else await page.getByTestId('release-continue').click()
  }
  throw new Error(`premise: week ${continuedWeek} settles within six screens`)
}

test('P18 journey: commission a season, see its first credited unit, deliver and reload its settled agreement', async ({ page }) => {
  // The mature studio is generated in Chromium; this walk adds up to twenty player advances.
  test.setTimeout(480_000)
  // (1) Build the studio in the page, then import it through the Start screen.
  await page.goto('/')
  await expect(page.getByTestId('new-game')).toBeVisible()
  const { bytes, week: C } = await fixture(page)
  await page.getByTestId('import-text').fill(bytes)
  await page.getByTestId('import-save').click()
  await expect(page.getByTestId('dash-week')).toHaveText(String(C))
  await expect(page.getByTestId('seed-label')).toContainText(SEED)
  await expect(page.locator('[data-testid^="season-row-"]')).toHaveCount(0)

  // (2) Assembly: open the season panel; the empty title is refused by name, then the quote admits the season.
  await page.getByTestId('assemble-film').click()
  await page.getByTestId('season-open').click()
  await expect(page.getByTestId('season-quote')).toContainText('Work floor (twelve units): $300,000')
  await expect(page.getByTestId('season-refusal')).toContainText('a new series needs a non-empty title')
  await expect(page.getByTestId('season-commission')).toBeDisabled()
  await page.getByTestId('season-title').fill('The Long Night')
  await expect(page.getByTestId('season-refusal')).toHaveCount(0)
  await expect(page.getByTestId('season-commission')).toBeEnabled()
  await shot(page, 'p18-1-season-quote')
  await page.getByTestId('season-commission').click()

  // (3) Back on the Dashboard: the live season row, no unit credited yet, the cancel offered.
  await expect(page.getByTestId('dash-week')).toBeVisible()
  const progress = page.locator('[data-testid^="season-progress-"]')
  await expect(progress).toHaveCount(1)
  await expect(progress).toContainText('Season scripts · 0 of 12 units credited')
  // FIX-S13B-1 item 7: commissioned at the imported week C, so due C + 16 and final C + 20 (contract §5).
  await expect(progress).toContainText(`due week ${C + 16}, final week ${C + 20}`)
  await expect(page.locator('button[data-testid^="season-cancel-"]')).toHaveCount(1)

  // (4) Real weeks until the first credited unit; the row shows 1 unit.
  for (let week = 0; week < MAX_WEEKS_TO_FIRST_UNIT; week++) {
    if (((await progress.textContent()) ?? '').includes('1 of 12 units credited')) break
    await advanceWeek(page)
  }
  await expect(progress).toContainText('1 of 12 units credited')
  await progress.scrollIntoViewIfNeeded()
  await shot(page, 'p18-2-first-unit')

  // The commissioner pays for a completed season master. Advance each week from the same
  // campaign, then reopen it and check the title, final money and distribution window.
  const season = page.locator('[data-testid^="season-row-"]').filter({ hasText: 'The Long Night' })
  const status = season.locator('[data-testid^="season-state-"]')
  for (let week = Number(await page.getByTestId('dash-week').textContent()); week < C + 20; week++) {
    if ((await status.textContent()) !== 'In production') break
    await advanceWeek(page)
  }
  const deliveredWeek = Number(await page.getByTestId('dash-week').textContent())
  const delivered = `Delivered at week ${deliveredWeek}; on the commissioner’s service through week ${deliveredWeek + 51}`
  const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
  const earned = dollars.format(600_000 - 12_000 * Math.max(0, deliveredWeek - (C + 16)))
  const payment = `Earned ${earned} of $600,000 · received ${earned}`
  await expect(status).toHaveText(delivered)
  await expect(season.locator('[data-testid^="season-money-"]')).toHaveText(payment)
  await expect(season.getByRole('button', { name: 'Cancel the season' })).toHaveCount(0)
  await shot(page, 'p18-3-delivered')

  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('dash-week')).toHaveText(String(deliveredWeek))
  await expect(season).toHaveCount(1)
  await expect(status).toHaveText(delivered)
  await expect(season.locator('[data-testid^="season-money-"]')).toHaveText(payment)
})

async function openTelevisionDashboard(page: Page) {
  const dashboard = page.getByTestId('dash-week')
  const open = page.getByRole('button', {name: 'Open Dashboard', exact:true})
  await expect(dashboard.or(open).first()).toBeVisible({timeout: 90_000})
  if (!await dashboard.isVisible()) await open.click()
}

test('Outside pilot: review an offer, deliver the pilot, replace the lead for Season 1 and reopen both works', async ({ page }) => {
  test.setTimeout(process.env['STUDIO_TV_PILOT_LOT'] === '1' ? 1_800_000 : 600_000)
  await page.goto('/')
  await expect(page.getByTestId('new-game')).toBeVisible()
  const campaignFile = process.env['STUDIO_TV_PILOT_SAVE']
  const saved = campaignFile ? readFileSync(campaignFile, 'utf8') : null
  const { bytes, week } = saved ? { bytes: saved, week: Number(JSON.parse(saved).state.market.tick) } : await fixture(page)
  await page.getByTestId('import-text').fill(bytes)
  await page.getByTestId('import-save').click()
  await openTelevisionDashboard(page)
  await expect(page.getByTestId('dash-week')).toHaveText(String(week))
  await page.getByRole('button', {name: 'Pitch a pilot', exact: true}).click()
  await page.getByTestId('season-title').fill('Fourth Street')
  const originalLead = await page.getByTestId('season-lead').locator('option:checked').innerText()
  await page.getByRole('button', {name: 'Send pilot pitch'}).click()
  await page.reload({waitUntil: 'domcontentloaded'})
  await openTelevisionDashboard(page)
  const offer = page.getByTestId('pilot-offer')
  await expect(offer).toContainText(`Accept through week ${week + 3}`)
  await offer.getByRole('button', {name:'Review pilot offer'}).click()
  await expect(offer).toContainText(`Lead · ${originalLead}`)
  await expect(offer).toContainText('fee $150,000')
  await offer.screenshot({path: test.info().outputPath('d04a-1-outside-offer.png')})
  await offer.getByRole('button', {name:'Accept pilot order'}).click()
  const television = page.getByTestId('season-card')
  const works = television.locator('[data-testid^="season-row-"]').filter({ hasText: 'Fourth Street' })
  await expect(works).toHaveCount(1)
  await expect(works.first()).toContainText('Fourth Street · Pilot')
  const firstOffer = page.getByTestId('first-season-offer')
  for (let elapsed = 0; elapsed < 12 && !await firstOffer.isVisible(); elapsed++) await advanceWeek(page)
  await expect(works.first()).toContainText('Delivered at week')
  await expect(firstOffer).toContainText(`from week ${week + 16}`)
  while (Number(await page.getByTestId('dash-week').textContent()) < week + 16) await advanceWeek(page)
  await firstOffer.getByRole('button', {name: 'Review first-season order'}).click()
  const select = firstOffer.getByTestId('first-season-lead')
  const cast = await Promise.all(['lead','antagonist','support'].map(role => firstOffer.getByTestId(`first-season-${role}`).inputValue()))
  const available = await select.locator('option').evaluateAll(nodes => nodes.map(node => {
    const option = node as HTMLOptionElement
    return { id: option.value, name: option.text, disabled: option.disabled }
  }))
  const replacement = available.find(person => person.id && !person.disabled && !cast.includes(person.id))
  expect(replacement, 'funded studio has a separately employed actor to recast the lead').toBeDefined()
  await select.selectOption(replacement!.id)
  await expect(firstOffer).toContainText(`Pilot credit · ${originalLead}`)
  await expect(select.locator('option:checked')).toHaveText(replacement!.name)
  await firstOffer.screenshot({path: test.info().outputPath('d04a-2-first-season-recast.png')})
  await expect(firstOffer.getByRole('button', {name:'Confirm first-season order'})).toBeEnabled()
  await firstOffer.getByRole('button', {name:'Confirm first-season order'}).click()
  await expect(works).toHaveCount(2)
  const firstSeason = works.filter({hasText:'Fourth Street · Season 1'})
  for (let elapsed = 0; elapsed < 20 && !(await firstSeason.innerText()).includes('Delivered at week'); elapsed++) await advanceWeek(page)
  await expect(firstSeason).toContainText('Delivered at week')
  await page.reload({waitUntil: 'domcontentloaded'})
  await openTelevisionDashboard(page)
  await expect(works).toHaveCount(2)
  await expect(works.filter({hasText:'Fourth Street · Pilot'})).toContainText('Delivered at week')
  await expect(firstSeason).toContainText('Delivered at week')
  const pilot = works.filter({hasText:'Fourth Street · Pilot'})
  await pilot.getByText('Cast and crew credits').click()
  await firstSeason.getByText('Cast and crew credits').click()
  await expect(pilot.getByText(`Lead actor · ${originalLead}`, {exact:true})).toBeVisible()
  await expect(firstSeason.getByText(`Lead actor · ${replacement!.name}`, {exact:true})).toBeVisible()
  await television.screenshot({path: test.info().outputPath('d04a-3-delivered-after-reload.png')})
})
