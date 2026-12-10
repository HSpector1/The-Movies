import { expect, test, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { p13aGeneratedStudio } from '../../src/harness/p13a/fixtures.js'
import { outsideStarTrailerOpening } from '../../tests/helpers/star-trailer-market.js'
import { exportCurrentState, importSave, migrateToLive } from '../../src/core/save.js'
import { signedStarTrailer, starTrailerBoard } from '../../src/core/starTrailers.js'

const activeStudio = 'project-studio.active-session.v4'

async function storedStudio(page: Page) {
  const bytes = await page.evaluate(key => localStorage.getItem(key), activeStudio)
  if (!bytes) throw new Error('The studio has no saved campaign.')
  return migrateToLive(importSave(bytes)).state
}

test('Dana accepts the studio’s trailer over an otherwise tied rival renewal and releases the slot when her contract ends', async ({page}, info) => {
  test.setTimeout(270_000)
  const {state, talentId, placementId} = outsideStarTrailerOpening()
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(({key, bytes}) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, bytes)
  }, {key: activeStudio, bytes: exportCurrentState(state)})

  await page.goto('/', {waitUntil: 'domcontentloaded'})
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByRole('button', {name:'Open Dashboard',exact:true}).press('Enter')
  await page.getByTestId('open-talent-hub').press('Enter')
  await page.getByTestId('hub-talent-' + talentId).press('Enter')
  await page.getByText('Review contract proposals for Dana North', {exact:true}).click()
  const negotiation = page.getByRole('group', {name:'Contract proposals'})
  await expect(negotiation).toContainText('Silver Current Pictures · 208 weeks · pay and promises private')
  await negotiation.getByLabel('Contract length').selectOption('208')
  await negotiation.getByLabel('Private dressing trailer').selectOption(String(placementId))
  await expect(negotiation).toContainText('$250,000 construction paid')
  await expect(negotiation).toContainText('$1,200 per week')
  await expect(negotiation).toContainText('before staying at their current studio')
  await negotiation.getByRole('button',{name:'Submit proposal'}).click()
  await expect(negotiation).toContainText('Your proposal is on file')
  expect((await storedStudio(page)).studio.cash).toBe(state.studio.cash)
  await negotiation.screenshot({path:info.outputPath('dana-competing-offers.png')})

  await page.reload({waitUntil:'domcontentloaded'})
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByRole('button', {name:'Open Dashboard',exact:true}).press('Enter')
  await page.getByTestId('advance-week').press('Enter')
  await expect.poll(async () => (await storedStudio(page)).market.tick).toBe(416)
  await page.reload({waitUntil:'domcontentloaded'})
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByTestId('lot-open-roster').press('Enter')
  const employee = page.getByTestId('roster-card-' + talentId)
  await employee.getByRole('button',{name:'Review contract for Dana North'}).click()
  await expect(employee).toContainText('Exclusive use under this contract through week 623')
  await expect(employee.getByRole('region', {name: 'Signed Star trailer'})).toContainText('before incumbency')
  await employee.screenshot({path:info.outputPath('dana-awarded-trailer.png')})
  const signed = await storedStudio(page)
  const benefit = signedStarTrailer(signed, talentId)
  expect(benefit).toMatchObject({placementId,startWeek:416,throughWeekExclusive:624,weeklyOperatingCost:1200})
  const contract = signed.contracts.find(row => row.talentId === talentId)!
  const award = [...signed.talentMarket.receipts].reverse().find(row => row.kind === 'settled' && row.talentId === talentId)!
  expect(award.studioId).toBe(signed.hollywood!.playerStudioId)
  expect(award.reasons.join(' ')).toContain('before incumbency')

  await page.getByTestId('roster-release-' + talentId).click()
  await page.getByTestId('roster-confirm-release-' + talentId).click()
  await expect(employee).toHaveCount(0)
  await page.reload({waitUntil:'domcontentloaded'})
  const released = await storedStudio(page)
  expect(signedStarTrailer(released, talentId)).toBe(null)
  const vacant = starTrailerBoard(released,talentId,416,208).find(site => site.placementId === placementId)
  expect(vacant).toMatchObject({available:true,occupantName:null})
  writeFileSync(info.outputPath('dana-contract.json'), JSON.stringify({contract,benefit,award,vacant},null,2))
  expect(errors).toEqual([])
})


test('Build charges the disclosed construction cost for a one-slot Star Dressing Trailer on owned frontage', async ({page},info) => {
  test.setTimeout(210_000)
  const opening = p13aGeneratedStudio('star-trailer-frontage')
  await page.addInitScript(({key, bytes}) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, bytes)
  }, {key: activeStudio, bytes: exportCurrentState(opening)})
  await page.goto('/', {waitUntil: 'domcontentloaded'})
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByTestId('lot-nav-parcel-west-lawn').press('Enter')
  const parcel = page.getByTestId('lot-parcel-inspector-west-lawn')
  await parcel.getByRole('button', {name:'Build here'}).press('Enter')
  const trailer = page.getByTestId('lot-build-blueprint-star-dressing-trailer')
  await expect(trailer).toContainText('Star Dressing Trailer')
  await expect(trailer).toContainText('$250,000')
  await expect(trailer).toContainText('$1,200')
  await trailer.press('Enter')
  const review = page.getByTestId('lot-build-commit')
  await expect(review).toBeEnabled()
  await page.screenshot({path:info.outputPath('star-dressing-trailer-construction.png')})
  await review.press('Enter')
  await expect.poll(async () => (await storedStudio(page)).placement.facilities.length).toBe(1)
  await page.reload({waitUntil:'domcontentloaded'})
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByTestId('lot-nav-parcel-west-lawn').press('Enter')
  await expect(page.getByTestId('lot-parcel-inspector-status')).toContainText(/under construction/i)
  const funded = await storedStudio(page)
  expect(funded.studio.cash).toBe(opening.studio.cash - 250_000)
  expect(funded.placement.facilities[0]).toMatchObject({blueprintId:'star-dressing-trailer', status:'underConstruction', placedWeek:0, completesWeek:4})
})
