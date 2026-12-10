import { expect, test, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { independentPitch } from '../../tests/helpers/tv-outside-role.ts'
import { exportCurrentState, importSave, migrateToLive } from '../../src/core/save.ts'

test.use({ baseURL: process.env.STUDIO_GRID_BASE_URL ?? 'http://localhost:5179', reducedMotion: 'reduce' })
test.setTimeout(900_000)

const sessionKey = 'project-studio.active-session.v4'
const title = 'The Iron Insurgent on Television'

async function openStudio(page: Page) {
  const state = independentPitch()
  await page.addInitScript(({ key, source }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, source)
  }, { key: sessionKey, source: exportCurrentState(state) })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByRole('button', { name: 'Open Dashboard', exact: true }).press('Enter')
  await expect(page.getByTestId('dash-week')).toHaveText('6311')
  return state
}

async function advanceToWeek(page: Page, week: number) {
  await page.getByTestId('advance-week').press('Enter')
  const notice = page.locator('[data-testid="newspaper-continue"]:visible, [data-testid="release-continue"]:visible, [data-testid="period-continue"]:visible')
  await expect(async () => {
    if (await notice.first().isVisible()) await notice.first().press('Enter')
    const dashboard = page.getByRole('button', { name: 'Open Dashboard', exact: true })
    if (await dashboard.isVisible()) await dashboard.press('Enter')
    await expect(page.getByTestId('dash-week')).toHaveText(String(week), { timeout: 2_000 })
  }).toPass({ timeout: 90_000 })
}

async function persisted(page: Page) {
  const bytes = await page.evaluate(key => localStorage.getItem(key), sessionKey)
  return migrateToLive(importSave(bytes!)).state
}

test('the studio pays for its recommended performer and reopens both independent credits and the earned supplement', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  const opening = await openStudio(page)
  const originalProgram = page.getByTestId('season-row-tv-season-3')
  await originalProgram.getByText(/First broadcast audience/).press('Enter')
  await expect(originalProgram.getByRole('row', { name: 'Total 1,000 570 371' })).toBeVisible()
  await originalProgram.getByText(/First broadcast audience/).press('Enter')
  const offer = page.getByRole('region', { name: 'Paid casting offer for Vera Fenwick' })
  await expect(offer).toContainText('109 of 184 Adult viewers')
  await offer.getByRole('button', { name: 'Review paid casting offer' }).press('Enter')
  await expect(offer).toContainText('$4,640')
  await expect(offer).toContainText('$6,960')
  await expect(offer).toContainText('$1,376,636')
  await page.getByTestId('pilot-offer').screenshot({ path: info.outputPath('broadcaster-casting-offer.png') })
  await offer.getByRole('button', { name: 'Sign pilot with Vera Fenwick' }).press('Enter')
  await expect(page.getByTestId('season-row-tv-season-28')).toContainText(title)
  const signed = await persisted(page)
  const fee = signed.television!.receipts.find(r => r.kind === 'outsideRoleFee')!
  expect(signed.ledger.find(r => r.note === fee.receiptId)?.amount).toBe(-4640)
  expect(signed.studio.cash - opening.studio.cash).toBe(signed.television!.agreements.at(-1)!.terms.advance - 4640)

  for (let week = 6312; week <= 6318; week++) await advanceToWeek(page, week)
  const delivered = page.getByTestId('season-row-tv-season-28')
  await expect(delivered).toContainText('Delivered at week 6317')
  await page.getByText(/Past pilot offers/).press('Enter')
  const terms = page.getByRole('region', { name: 'Paid supporting role for Vera Fenwick' })
  await expect(terms).toContainText('paid the $6,960 delivery supplement')
  await terms.screenshot({ path: info.outputPath('earned-cast-supplement.png') })
  await page.reload({ waitUntil: 'domcontentloaded' })
  const dismiss = page.getByTestId('recovery-dismiss')
  if (await dismiss.isVisible()) await dismiss.press('Enter')
  await page.getByTestId('lot-open-roster').press('Enter')
  await page.getByRole('table', { name: 'My Studio employees' })
    .getByRole('button', { name: 'View Vera Fenwick’s profile' }).press('Enter')
  const profile = page.getByRole('dialog', { name: /Vera Fenwick/ })
  const followup = profile.locator('article').filter({hasText: title})
  const first = profile.locator('article').filter({hasText: 'After the Last Reel Television'})
  await expect(followup).toContainText(/Support/)
  await expect(followup).toContainText('Delivered week 6317')
  await expect(first).toContainText(/Lead/)
  await expect(first).toContainText('Delivered week 6301')
  await first.getByText(/Who recognized Vera/).press('Enter')
  await expect(first.getByRole('row', { name: 'Total 570 355' })).toBeVisible()
  await followup.getByText(/Who recognized Vera/).press('Enter')
  await expect(followup.getByRole('row', { name: 'Total 561 176' })).toBeVisible()
  await followup.screenshot({ path: info.outputPath('vera-paid-second-credit.png') })
  const restored = await persisted(page)
  const payments = restored.television!.receipts.filter(r => r.kind === 'outsideRoleFee' || r.kind === 'outsideRoleDeliveryPayment')
  expect(payments.map(r => r.amount)).toEqual([4640, 6960])
  expect(restored.television!.seasons.at(-1)!.firstAiring).toBeDefined()
  expect(errors).toEqual([])
  writeFileSync(info.outputPath('outside-role-reopened.json'), JSON.stringify({ week:restored.market.tick, payments, credits:restored.television!.seasons.map(s=>s.credits.find(c=>c.talentId==='intake-120-comedy')), errors }, null, 2))
})

test('declining the broadcaster’s change leaves the ordinary pilot affordable at its original price and cast', async ({ page }) => {
  const opening = await openStudio(page)
  const original = opening.television!.pilotPitches!.at(-1)!.commission.roster
  const offer = page.getByRole('region', { name: 'Paid casting offer for Vera Fenwick' })
  await offer.getByRole('button', { name: 'Review paid casting offer' }).press('Enter')
  await offer.getByRole('button', { name: 'Decline casting change' }).press('Enter')
  await expect(page.getByTestId('pilot-offer')).toContainText('Declined the casting change for Vera Fenwick')
  await page.getByRole('button', { name: 'Review pilot offer' }).press('Enter')
  await page.getByRole('button', { name: 'Accept pilot order' }).press('Enter')
  await expect(page.getByTestId('season-row-tv-season-28')).toContainText(title)
  const signed = await persisted(page)
  expect(signed.television!.seasons.at(-1)!.roster).toEqual(original)
  expect(signed.television!.receipts.some(r => r.kind === 'outsideRoleFee')).toBe(false)
})
