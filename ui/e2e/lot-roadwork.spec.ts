import { expect, test } from '@playwright/test'
import { lotWorksiteAccess } from '../../src/core/lotRoadwork.ts'
import { crossoverOutreachOpening } from '../../tests/helpers/crossover-outreach.ts'
import { exportSaveJson, importSaveJson } from '../src/engine/adapter.ts'

test('builds a paid road by clicking both endpoints and reopens the connected worksite', async ({page}, info) => {
  test.setTimeout(210_000)
  const before = crossoverOutreachOpening().state
  const key = 'project-studio.active-session.v4'
  await page.addInitScript(({key,save}) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, save)
  }, {key, save:exportSaveJson(before)})
  const errors: string[] = []
  page.on('pageerror', err => errors.push(err.message))
  await page.goto('/',{waitUntil:'domcontentloaded'})
  const enter = page.getByRole('button',{name:'Build paths and roads',exact:true})
  await enter.press('Enter')
  const dialog = page.getByRole('dialog',{name:'Build paths and roads'})
  await expect(dialog).toBeVisible()
  await dialog.getByRole('radio',{name:'Road',exact:true}).check()
  const map=dialog.getByTestId('roadwork-map')
  async function pick(x: number,y: number) {
    await map.scrollIntoViewIfNeeded()
    const bounds=await map.boundingBox()
    if (!bounds) throw new Error('The visible lot survey has no clickable bounds.')
    await map.click({position:{x:(x+.5)*bounds.width/before.property.bounds.width,y:(y+.5)*bounds.height/before.property.bounds.depth}})
  }
  await pick(10,21);await pick(14,21)
  const review=dialog.getByRole('region',{name:'Review route'})
  await expect(review).toContainText('Cost $2,000')
  await expect(review).toContainText(/Administration.*No route from the gate → 27 steps/)
  await review.scrollIntoViewIfNeeded()
  await page.screenshot({path:info.outputPath('quoted-connection.png')})
  await review.getByRole('button',{name:'Confirm route edit'}).press('Enter')
  await expect(dialog.getByRole('status')).toContainText('$2,000 paid')
  const after=importSaveJson(await page.evaluate(k=>localStorage.getItem(k)!,key))
  if(!after.ok)throw new Error(after.error)
  expect(after.state.studio.cash).toBe(before.studio.cash-2000)
  expect(after.state.ledger.filter(row=>row.kind==='lotRoadwork')).toHaveLength(1)
  const office=lotWorksiteAccess(after.state).find(row=>row.label.includes('Administration'))!
  await page.reload({waitUntil:'domcontentloaded'})
  await enter.press('Enter')
  await dialog.getByLabel('Show staff access to').selectOption(office.id)
  await expect(dialog).toContainText(/Gate to Administration.*27 steps/)
  await map.scrollIntoViewIfNeeded()
  await page.screenshot({path:info.outputPath('reopened-staff-route.png')})
  expect(errors).toEqual([])
})
