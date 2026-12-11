import { expect, test } from '@playwright/test'
import { applyActions, tick } from '../../src/core/index.ts'
import { commissionFor } from '../../tests/_m4Fixtures.ts'
import { exportSaveJson, importSaveJson } from '../src/engine/adapter.ts'
import { starBreakthroughOpening } from '../../tests/helpers/star-breakthrough.ts'

const sessionKey = 'project-studio.active-session.v4'
test.describe.configure({ timeout: 180_000 })

test('founding hires and the tutorial preference survive a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('new-game-tutorial').click()
  const coach = page.getByRole('complementary', { name: 'First-film tutorial' })
  await expect(coach).toContainText('Actors 0/3')
  const actor = page.getByTestId('founding-group-actor').locator('button[data-testid^="founding-sign-"]:visible:enabled').first()
  await actor.click()
  await expect(coach).toContainText('Actors 1/3')
  await page.getByRole('button', { name: 'Hide first-film tutorial' }).click()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await expect(coach).toHaveCount(0)
  await page.getByRole('button', { name: 'Show first-film tutorial' }).click()
  await expect(coach).toContainText('Actors 1/3')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await expect(coach).toContainText('Actors 1/3')
  await expect(page.getByTestId('first-film-tutorial-complete')).toHaveCount(0)
})

test('an existing first picture can join the tutorial at release review and complete only after it opens', async ({ page }) => {
  const { state, title, productionId } = starBreakthroughOpening()
  expect(state.studio.releasedFilms).toHaveLength(0)
  await page.addInitScript(({ key, json }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, json)
  }, { key: sessionKey, json: exportSaveJson(state) })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByRole('button', { name: 'Show first-film tutorial' }).press('Enter')
  await expect(page.getByRole('complementary', { name: 'First-film tutorial' })).toContainText('confirm the release commitment')
  await page.getByTestId('lot-picture-guidance-next').press('Enter')
  await page.getByTestId('release-commit').press('Enter')
  await expect(page.getByTestId('release-commit-review')).toContainText(title)
  await page.getByTestId('release-commit-confirm').press('Enter')
  await expect(page.getByTestId('first-film-tutorial-complete')).toHaveCount(0)
  await page.getByTestId('advance-week').press('Enter')
  await expect(page.getByTestId('first-film-tutorial-complete')).toBeVisible()
  const loaded = importSaveJson(await page.evaluate(key => localStorage.getItem(key) ?? '', sessionKey))
  if (!loaded.ok) throw new Error(loaded.error)
  expect(loaded.state.studio.releasedFilms[0]?.productionId).toBe(productionId)
  expect(errors).toEqual([])
})

for (const secondProject of [false, true]) {
  test(`an established studio with ${secondProject ? 'a second script' : 'one older release'} keeps ordinary picture guidance`, async ({ page }) => {
    const opening = starBreakthroughOpening()
    let state = tick(tick(applyActions(opening.state, [{ kind: 'commitPictureToRelease', productionId: opening.productionId }])))
    if (secondProject) state = applyActions(state, [{ kind: 'commissionScript', project: commissionFor(state, 1, 0) }])
    expect(state.studio.releasedFilms).toHaveLength(1)
    await page.addInitScript(({ key, json }) => {
      localStorage.setItem(key, json)
      localStorage.setItem('project-studio.prefs.v1', JSON.stringify({ version: 1, firstFilmTutorial: true }))
    }, { key: sessionKey, json: exportSaveJson(state) })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('recovery-dismiss').press('Enter')
    await expect(page.getByTestId('lot-picture-guidance')).toHaveAttribute('data-guidance-beat', secondProject ? 'screenplay-writing' : 'released')
    if (secondProject) await expect(page.getByTestId('lot-picture-guidance-eyebrow')).toContainText('PICTURE 2')
    await expect(page.getByRole('complementary', { name: 'First-film tutorial' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /first-film tutorial/i })).toHaveCount(0)
    await expect(page.getByTestId('first-film-tutorial-complete')).toHaveCount(0)
  })
}
