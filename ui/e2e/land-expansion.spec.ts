import { expect, test } from '@playwright/test'
import { applyActions } from '../../src/core/actions.ts'
import { landOffers } from '../../src/core/landMarket.ts'
import { industryManagedStudio } from '../../tests/helpers/p16-fixtures.ts'
import { exportSaveJson, importSaveJson } from '../src/engine/adapter.ts'

const storageKey = 'project-studio.active-session.v4'
test.use({ baseURL: 'http://localhost:5179', reducedMotion: 'reduce' })

test('reviews neighboring land, buys a surveyed parcel, builds and assigns its Builder, then reloads the expanded lot', async ({ page }, info) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(75_000)
  const before = applyActions(industryManagedStudio('land-browser-campaign', {}), [{kind:'signContract',talentId:'lot-builder-01',termWeeks:52}])
  const east = landOffers(before)[0]!
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(({ key, save }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, save)
  }, { key: storageKey, save: exportSaveJson(before) })
  const read = async () => {
    const save = importSaveJson(await page.evaluate(k => localStorage.getItem(k) ?? '', storageKey))
    if (!save.ok) throw new Error(save.error)
    return save.state
  }
  await page.goto('/', {waitUntil:'domcontentloaded'})
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByText('Expand studio land', {exact:true}).press('Enter')
  await expect(page.getByRole('button',{name:'Review Outer East Yard'})).toBeDisabled()
  const select = page.getByRole('button',{name:'Review East Yard',exact:true})
  await select.press('Enter')
  const review = page.getByRole('region',{name:'Review East Yard'})
  await expect(review).toContainText('96 buildable cells')
  await expect(review).toContainText('$240,000')
  await review.getByRole('button',{name:'Cancel review'}).press('Enter')
  expect((await read()).property).toEqual(before.property)
  await select.press('Enter')
  await review.scrollIntoViewIfNeeded()
  await page.screenshot({path:info.outputPath('east-yard-purchase-review.png')})
  await review.getByRole('button',{name:'Buy East Yard for $240,000'}).press('Enter')
  await expect(page.getByRole('button',{name:'Review Outer East Yard'})).toBeEnabled()
  const bought = await read()
  expect(bought.ledger.filter(row => row.kind === 'landPurchase')).toHaveLength(1)
  expect(bought.studio.cash).toBe(before.studio.cash-east.price)
  await expect(page.getByTestId('lot-camera-home')).toBeVisible({timeout:90_000})
  await page.getByRole('button',{name:'Inspect East Yard'}).press('Enter')
  const inspector = page.getByTestId('lot-parcel-inspector-land-east-yard')
  await inspector.getByRole('button',{name:'Build here'}).press('Enter')
  await page.getByTestId('lot-build-blueprint-research-laboratory').press('Enter')
  await expect(page.getByTestId('lot-build-commit')).toBeEnabled()
  await page.getByTestId('lot-build-commit').press('Enter')
  await page.getByTestId('lot-nav-placed-1').press('Enter')
  const staff = page.getByRole('region',{name:'Construction staff'})
  await staff.getByRole('button',{name:/opens week 6/}).press('Enter')
  await staff.getByRole('button',{name:'Confirm Builder assignment'}).press('Enter')
  await expect(staff).toContainText('Opening is due in week 6')
  await page.reload({waitUntil:'domcontentloaded'})
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByTestId('lot-nav-placed-1').press('Enter')
  await expect(staff).toContainText('Opening is due in week 6')
  await page.getByText('Expand studio land',{exact:true}).press('Enter')
  await expect(page.getByRole('button',{name:'Inspect East Yard'})).toBeVisible()
  await page.getByRole('button',{name:'Inspect East Yard'}).press('Enter')
  await expect(inspector).toContainText('East Yard')
  await inspector.scrollIntoViewIfNeeded()
  await page.screenshot({path:info.outputPath('purchased-land-laboratory-after-reload.png')})
  const result = await read()
  expect(result.placement.facilities[0]).toMatchObject({blueprintId:'research-laboratory',parcelId:east.parcelId,
    origin:{gx:east.rect.x0,gy:east.rect.y0},completesWeek:6})
  expect(result.ledger.filter(row => row.kind === 'landPurchase').map(row => row.amount)).toEqual([-east.price])
  expect(result.property.bounds.width).toBe(before.property.bounds.width+east.width)
  expect(errors).toEqual([])
})
