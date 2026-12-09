import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { exportSaveJson, importSaveJson } from '../src/engine/adapter.ts'

const storageKey = 'project-studio.active-session.v4'
test.use({ baseURL: 'http://localhost:5179', reducedMotion: 'reduce' })

test('manage research from a placed Laboratory, confirm its budget, and recover the new terms', async ({ page }, testInfo) => {
  test.setTimeout(240_000)
  const entry = new URL('../../tests/fixtures/p13b/legacy-v20-research-active-280.json.gz', import.meta.url)
  const loaded = importSaveJson(gunzipSync(readFileSync(entry)).toString('utf8'))
  if (!loaded.ok) throw new Error(loaded.error)
  const runtimeErrors: string[] = []
  page.on('pageerror', error => runtimeErrors.push(error.message))
  await page.addInitScript(({ key, save }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, save)
  }, { key: storageKey, save: exportSaveJson(loaded.state) })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await expect(page.getByTestId('studio-lot-canvas').locator('canvas')).toBeAttached({ timeout: 90_000 })
  await expect(page.getByText('Preparing the lot…', { exact: true })).toHaveCount(0, { timeout: 90_000 })
  const guidance = page.getByTestId('lot-picture-guidance-toggle')
  if (await guidance.count() && await guidance.getAttribute('aria-expanded') === 'true') await guidance.click()
  await page.getByTestId('lot-nav-placed-1').press('Enter')
  await page.getByRole('button', { name: 'Manage research' }).click()
  await expect(page.getByRole('heading', { name: 'Research Laboratory' })).toBeVisible()
  await expect(page.getByRole('progressbar', { name: 'Synchronized sound progress' })).toBeVisible()
  await page.getByText('Research requirements and commercial release dates', { exact: true }).click()
  const programmable = page.getByRole('article', { name: 'Programmable lighting cues' })
  await expect(programmable).toContainText('2 scientists')
  await expect(programmable).toContainText('Electrical Control Instruments')
  await expect(programmable).toContainText('Lighting control knowledge')
  await expect(programmable).toContainText('Expected commercial window')
  await programmable.scrollIntoViewIfNeeded()
  await page.screenshot({ path: testInfo.outputPath('laboratory-programmable-lighting.png') })
  await page.getByRole('button', { name: 'Research', exact: true }).click()
  await page.getByRole('button', { name: /Set synchronized sound R&D ceiling: \$2,500\/week/i }).click()
  await expect(page.getByRole('region', { name: 'Review decision' })).toContainText('weekly ceiling')
  await page.screenshot({ path: testInfo.outputPath('research-budget-review.png') })
  await page.getByRole('button', { name: 'Confirm decision' }).click()
  await expect(page.getByRole('status')).toContainText('confirmed')
  const saved = await page.evaluate(key => localStorage.getItem(key), storageKey)
  const restored = importSaveJson(saved ?? '')
  if (!restored.ok) throw new Error(restored.error)
  expect(restored.state.technology.projects.find(p => p.studioId === restored.state.hollywood?.playerStudioId)?.budgetPerWeek).toBe(2500)
  await page.getByRole('button', { name: 'Back to lot' }).click()
  await expect(page.getByTestId('lot-companion-nav')).toBeAttached()
  expect(runtimeErrors).toEqual([])
})
