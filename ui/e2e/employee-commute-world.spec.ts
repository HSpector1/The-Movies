import { expect, test } from '@playwright/test'
import { builder, builderCommuteOpening, connectEastYard } from '../../tests/helpers/staff-walks.ts'
import { exportSaveJson } from '../src/engine/adapter.ts'
import { gridToScreen } from '../src/lot/scene/iso.ts'

type Point = { x: number; y: number }
type ObservedWindow = Window & {
  lotUnderTest?: { tycoonDebugState(): { presenceStands: { talentId: string; sprite: Point | null }[] } | null }
  employeeSamples?: Point[]
}

test('the drawn Builder follows the saved road around its corner and reopens at the lab', async ({ page }, info) => {
  test.setTimeout(600000)
  page.setDefaultTimeout(90000)
  const start = connectEastYard(builderCommuteOpening())
  await page.route('**/src/lot/StudioLotView.ts*', async route => {
    const response = await route.fetch()
    const source = await response.text()
    const constructor = 'constructor(opts) {\n    this.opts = opts;'
    expect(source).toContain(constructor)
    await route.fulfill({ response, body: source.replace(constructor, constructor + '\n    window.lotUnderTest = this;') })
  })
  await page.addInitScript(save => {
    const key = 'project-studio.active-session.v4'
    if (!localStorage.getItem(key)) localStorage.setItem(key, save)
  }, exportSaveJson(start))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(process.env.STUDIO_GRID_BASE_URL ?? 'http://localhost:5179', { waitUntil: 'domcontentloaded' })
  const observe = () => page.evaluate(id => (window as ObservedWindow).lotUnderTest?.tycoonDebugState()
    ?.presenceStands.find(row => row.talentId === id)?.sprite ?? null, builder)
  const gate = gridToScreen(9.5, 23.5)
  const laboratory = gridToScreen(28.5, 8.5)
  await expect.poll(observe, { timeout: 210000 }).toEqual(gate)
  await page.getByRole('button', { name: 'Build paths and roads', exact: true }).press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Build paths and roads' })
  await dialog.getByLabel('Follow an employee').selectOption(builder)
  await page.evaluate(({ id, destination }) => {
    const view = window as ObservedWindow
    const samples: Point[] = []
    view.employeeSamples = samples
    const capture = () => {
      const sprite = view.lotUnderTest?.tycoonDebugState()?.presenceStands.find(row => row.talentId === id)?.sprite
      const previous = samples.at(-1)
      if (sprite && (sprite.x !== previous?.x || sprite.y !== previous?.y)) samples.push(sprite)
      if (sprite?.x !== destination.x || sprite?.y !== destination.y) requestAnimationFrame(capture)
    }
    requestAnimationFrame(capture)
  }, { id: builder, destination: laboratory })
  await dialog.getByRole('button', { name: 'Walk to work', exact: true }).press('Enter')
  await expect.poll(observe, { timeout: 210000 }).toEqual(laboratory)
  const samples = await page.evaluate(() => (window as ObservedWindow).employeeSamples ?? [])
  expect(samples[0]).toEqual(gate)
  // Ascending the production avenue, northward travel increases x and decreases y.
  expect(samples.some(point => point.x > -450 && point.x < 378 && Math.abs(point.y - (928 - point.x / 2)) < 0.5)).toBe(true)
  expect(samples.at(-1)).toEqual(laboratory)
  await info.attach('drawn-builder-pixels', { body: JSON.stringify(samples), contentType: 'application/json' })
  await page.reload()
  await expect.poll(observe, { timeout: 210000 }).toEqual(laboratory)
})
