import { test, expect } from '@playwright/test'
import { backgroundProspect, shootingWeek } from '../../tests/helpers/background-film.ts'
import { exportSaveJson, importSaveJson } from '../src/engine/adapter.ts'

const session = 'project-studio.active-session.v4'
test.use({ baseURL:process.env.BACKGROUND_TEST_URL ?? 'http://localhost:5179', reducedMotion:'reduce' })

test('book a newcomer on a shooting film, reload, and withdraw their paid call', async ({ page }, info) => {
  test.setTimeout(240_000)
  const {s,film} = shootingWeek(true)
  const title = s.concepts[0]!.title
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(({key,save}) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key,save)
  }, {key:session,save:exportSaveJson(s)})
  async function openBoard() {
    await page.getByTestId('recovery-dismiss').press('Enter')
    await page.getByTestId('lot-return-dashboard').press('Enter')
  }
  async function readSave() {
    const loaded = importSaveJson(await page.evaluate(key => localStorage.getItem(key) ?? '', session))
    if (!loaded.ok) throw new Error(loaded.error)
    return loaded.state
  }
  await page.goto('/',{waitUntil:'domcontentloaded'})
  await openBoard()
  const casting = page.getByRole('region',{name:'Background casting for ' + title})
  await casting.getByRole('combobox').selectOption(backgroundProspect)
  await casting.getByRole('button',{name:'Review day call'}).press('Enter')
  await expect(casting).toContainText('pays $250 now')
  await casting.getByRole('button',{name:'Book day call'}).scrollIntoViewIfNeeded()
  await page.screenshot({path:info.outputPath('background-call-review.png')})
  expect((await readSave()).studio.cash).toBe(s.studio.cash)
  await casting.getByRole('button',{name:'Book day call'}).press('Enter')
  await expect(casting).toContainText('Call booked')
  expect((await readSave()).backgroundCalls?.[0]).toMatchObject({productionId:film,talentId:backgroundProspect,status:'reserved'})
  await page.reload({waitUntil:'domcontentloaded'})
  await openBoard()
  await casting.getByRole('button',{name:'Review withdrawal'}).press('Enter')
  await casting.getByRole('button',{name:'Withdraw and refund'}).press('Enter')
  await expect(casting).toContainText('day fee refunded')
  expect((await readSave()).studio.cash).toBe(s.studio.cash)
  expect(errors).toEqual([])
})
