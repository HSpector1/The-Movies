import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { exportSaveJson, importSaveJson } from '../src/engine/adapter.ts'
import { newFoundedGame } from '../src/test/founding.ts'

const sessionKey = 'project-studio.active-session.v4'
test.use({ baseURL: 'http://localhost:5179', reducedMotion: 'reduce' })
const previousSave = new URL('./world-first-scenery-load-in-v1/week-30-nights-of-watchtower-stage-7-ready.save.json', import.meta.url)

for (const scenario of ['new studio', 'older save'] as const) {
  test(`${scenario} can sign a cleaner from the lot and recover the hire`, async ({ page }, testInfo) => {
    // This journey boots the rendered lot, signs a real contract and boots the game a second time.
    test.setTimeout(180_000)
    const save = scenario === 'new studio'
      ? exportSaveJson(newFoundedGame('staff-directory'))
      : readFileSync(previousSave, 'utf8')
    const runtimeErrors: string[] = []
    page.on('pageerror', (error) => runtimeErrors.push(error.message))
    await page.addInitScript(({ key, json }) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, json)
    }, { key: sessionKey, json: save })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('recovery-dismiss').press('Enter')
    if (scenario === 'older save') {
      await page.getByTestId('lot-advance-week').press('Enter')
    }
    if (scenario === 'new studio') {
      await page.getByRole('button', { name: '5 new prospects' }).press('Enter')
      await expect(page.getByTestId('hiring-count')).toContainText('5 of ')
      const debut = page.getByTestId('hiring-card-intake-0-drama')
      await debut.getByRole('button', { name: 'Review terms' }).click()
      await expect(page.getByText(/crowd scenes and stayed|stand-in, learning|background work through/)).toBeVisible()
      await page.getByTestId('hiring-back').click()
    }
    await page.getByTestId('lot-open-roster').press('Enter')
    await page.getByRole('button', { name: 'Browse free agents' }).click()
    await expect(page.getByTestId('hiring-filter-profession')).toHaveValue('all')
    const table = page.getByRole('table', { name: 'Free agents' })
    await table.getByRole('button', { name: 'Job title' }).click()
    await expect(table.getByRole('columnheader', { name: 'Job title' })).toHaveAttribute('aria-sort', 'ascending')
    await page.screenshot({ path: testInfo.outputPath('all-free-agents.png') })
    if (scenario === 'new studio') {
      await page.getByTestId('hiring-filter-profession').selectOption('Actor')
      await page.getByLabel('Max age').fill('18')
      const comedy = table.getByTestId('hiring-card-intake-0-comedy')
      const drama = table.getByTestId('hiring-card-intake-0-drama')
      await expect(comedy).toContainText('Background performer')
      await expect(drama).toContainText('Background performer')
      for (const metric of ['rating', 'comedy', 'drama', 'looks', 'potential', 'workEthic']) {
        await expect(comedy.locator(`[data-stat="${metric}"]`)).toBeVisible()
        await expect(drama.locator(`[data-stat="${metric}"]`)).toBeVisible()
      }
      await table.getByRole('button', { name: 'Comedy' }).click()
      expect(Number(await comedy.locator('[data-stat="comedy"]').innerText())).toBeGreaterThan(
        Number(await drama.locator('[data-stat="comedy"]').innerText()))
      await table.getByRole('button', { name: 'Drama' }).click()
      expect(Number(await drama.locator('[data-stat="drama"]').innerText())).toBeGreaterThan(
        Number(await comedy.locator('[data-stat="drama"]').innerText()))
      for (const name of ['Name', 'Age', 'Rating', 'Drama', 'Comedy', 'Looks', 'Est. potential', 'Work ethic', 'Star power', 'Weekly ask']) {
        await expect(table.getByRole('columnheader', { name, exact: true })).toBeInViewport({ ratio: 0.9 })
      }
      await page.screenshot({ path: testInfo.outputPath('scouted-prospects.png') })
      await page.getByRole('button', { name: 'Create crossover star' }).click()
      const form = page.getByRole('form', { name: 'Create crossover star' })
      await form.getByLabel('Name').fill('Jim Brown')
      await expect(form.getByLabel('Background')).toHaveValue('football')
      await form.getByRole('spinbutton', { name: 'Age', exact: true }).fill('29')
      await form.getByLabel('Star power').fill('70')
      await form.getByRole('button', { name: 'Add to free agents' }).click()
      await expect(table.getByRole('heading', { name: 'Jim Brown' })).toBeFocused()
      await expect(table.getByRole('row', { name: /Jim Brown/ })).toContainText('Professional football')
      await expect(page.getByLabel('Max age')).toHaveValue('')
    }
    await page.getByTestId('hiring-filter-profession').selectOption('Cleaner')
    await table.getByRole('button', { name: 'Age' }).click()
    await expect(page.getByTestId('hiring-list').locator('.staff-row')).toHaveCount(2)
    const candidate = page.getByTestId('hiring-list').locator('.staff-row').first()
    const id = (await candidate.getAttribute('data-testid'))!.slice('hiring-card-'.length)
    const ageValues = await table.locator('[data-stat="age"]').allTextContents()
    expect(Number(ageValues[0])).toBeLessThanOrEqual(Number(ageValues[1]))
    const review = candidate.getByRole('button', { name: 'Review terms' })
    await review.focus()
    await review.press('Enter')
    await expect(candidate.getByText(/maintains an idle set/)).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('free-agents.png') })
    await candidate.getByTestId(`hiring-sign-${id}-104`).click()
    await expect(page.getByTestId('hiring-contract-heading')).toBeFocused()
    await expect(page.getByText(/signed for 2 years/)).toBeVisible()
    await page.getByRole('button', { name: 'Studio roster' }).click()
    await expect(page.getByTestId('roster-filter-profession')).toHaveValue('Cleaner')
    await expect(page.getByTestId(`roster-card-${id}`)).toContainText('Set upkeep')
    await page.screenshot({ path: testInfo.outputPath('studio-roster.png') })
    const saved = await page.evaluate((key) => localStorage.getItem(key), sessionKey)
    const restored = importSaveJson(saved ?? '')
    expect(restored.ok, restored.ok ? undefined : restored.error).toBe(true)
    if (!restored.ok) throw new Error(restored.error)
    expect(restored.state.contracts.filter((contract) => contract.talentId === id)).toHaveLength(1)
    // Exercise the supporting Dashboard on recovery as well as the normal lot entry above.
    await page.evaluate(() => localStorage.setItem('project-studio.flags.studio-lot-overview', '0'))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByTestId('open-roster').click()
    await expect(page.getByTestId(`roster-card-${id}`)).toBeVisible()
    expect(runtimeErrors).toEqual([])
  })
}
