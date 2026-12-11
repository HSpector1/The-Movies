import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { employeeReleaseReview, exportSaveJson, foundingApplicantRows, foundingBudgetRemaining, importSaveJson, newGame, rosterCards } from '../src/engine/adapter.ts'
import { newFoundedGame } from '../src/test/founding.ts'

const sessionKey = 'project-studio.active-session.v4'
test.use({ baseURL: process.env.STUDIO_GRID_BASE_URL ?? 'http://localhost:5179', reducedMotion: 'reduce' })
const previousSave = new URL('./world-first-scenery-load-in-v1/week-30-nights-of-watchtower-stage-7-ready.save.json', import.meta.url)

test('opening day searches across jobs, prices a two-year signature and recovers the founding roster', async ({ page }, info) => {
  test.setTimeout(180_000)
  const opening = newGame('founding-comparison')
  const applicant = foundingApplicantRows(opening, 'writer').find(row => row.affordable)!
  const offer = applicant.card.employment.offerOptions.find(option => option.termWeeks === 104)!
  await page.addInitScript(({ key, json }) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, json)
  }, { key: sessionKey, json: exportSaveJson(opening) })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').click()
  await page.getByRole('button', { name: 'All jobs' }).click()
  await page.getByLabel('Find applicants').fill(applicant.name)
  await page.getByLabel('Min overall').fill(String(applicant.ovr))
  const table = page.getByRole('table', { name: 'Founding applicants' })
  await expect(table.getByRole('rowheader')).toHaveCount(1)
  await table.getByRole('button', { name: 'Overall' }).click()
  await expect(table.getByRole('columnheader', { name: 'Overall' })).toHaveAttribute('aria-sort', 'ascending')
  const row = table.getByTestId('founding-card-' + applicant.id)
  await row.getByRole('button', { name: 'Review terms' }).click()
  const sign = row.getByTestId('founding-sign-' + applicant.id + '-104')
  await expect(sign).toContainText('$' + offer.signingBonus.toLocaleString('en-US'))
  await sign.click()
  await expect(row.getByTestId('founding-signed-' + applicant.id)).toBeVisible()
  const saved = importSaveJson(await page.evaluate(key => localStorage.getItem(key) ?? '', sessionKey))
  if (!saved.ok) throw Error(saved.error)
  expect(foundingBudgetRemaining(saved.state)).toBe(foundingBudgetRemaining(opening) - offer.signingBonus)
  expect(saved.state.studio.cash).toBe(opening.studio.cash)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').click()
  await page.getByTestId('founding-tab-writer').click()
  await expect(page.getByTestId('founding-signed-' + applicant.id)).toBeVisible()
  await page.screenshot({ path: info.outputPath('opening-day-roster.png') })
})

for (const scenario of ['new studio', 'older save'] as const) {
  test(`${scenario} can sign a cleaner from the lot and recover the hire`, async ({ page }, testInfo) => {
    // This journey boots the rendered lot, signs a real contract and boots the game a second time.
    // The archived campaign validates its production and financial history on both boots.
    test.setTimeout(scenario === 'older save' ? 300_000 : 180_000)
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
      await page.getByRole('button', { name: '7 new prospects' }).press('Enter')
      await expect(page.getByTestId('hiring-count')).toContainText('7 of ')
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
    const saved = await page.evaluate((key) => localStorage.getItem(key), sessionKey)
    const restored = importSaveJson(saved ?? '')
    expect(restored.ok, restored.ok ? undefined : restored.error).toBe(true)
    if (!restored.ok) throw new Error(restored.error)
    expect(restored.state.contracts.filter((contract) => contract.talentId === id)).toHaveLength(1)
    const employee = rosterCards(restored.state).find(card => card.profile.id === id)!
    const work = employeeReleaseReview(restored.state, employee)
    await expect(page.getByTestId('roster-assignment-' + id)).toHaveText(work.hold || work.assignment)
    await page.getByTestId('roster-manage-' + id).click()
    await expect(page.getByTestId('roster-card-' + id)).toContainText('maintains an idle set')
    await page.screenshot({ path: testInfo.outputPath('studio-roster.png') })
    // Exercise the supporting Dashboard on recovery as well as the normal lot entry above.
    await page.evaluate(() => localStorage.setItem('project-studio.flags.studio-lot-overview', '0'))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByTestId('open-roster').click()
    await expect(page.getByTestId(`roster-card-${id}`)).toBeVisible()
    expect(runtimeErrors).toEqual([])
  })
}

test('two 1920 prospects can be compared by craft and a signed actor keeps her biography after reopening', async ({ page }, testInfo) => {
  test.setTimeout(240_000)
  const opening = newFoundedGame('staff-directory')
  const save = exportSaveJson(opening)
  const id = 'era-prospect-1920-nell-aldermere'
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(({ key, json }) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, json)
  }, { key: sessionKey, json: save })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByRole('button', { name: '7 new prospects' }).press('Enter')
  const nell = page.getByTestId('hiring-card-' + id)
  const tomas = page.getByTestId('hiring-card-era-prospect-1920-tomas-fenwick')
  await expect(nell).toContainText('1920 prospect · Physical comic')
  await expect(tomas).toContainText('1920 prospect · Silent melodrama player')
  await page.getByTestId('hiring-filter-profession').selectOption('Actor')
  await page.getByLabel('First scouting column').selectOption('comicTiming')
  await page.getByLabel('Second scouting column').selectOption('emotionalRange')
  for (const row of [nell, tomas]) {
    for (const skill of ['comicTiming', 'emotionalRange', 'rating', 'potential', 'looks', 'workEthic']) {
      await expect(row.locator('[data-stat="' + skill + '"]')).toContainText(/\d/)
    }
  }
  const overall = await nell.locator('[data-stat="rating"]').innerText()
  const timing = await nell.locator('[data-stat="comicTiming"]').innerText()
  await page.getByRole('spinbutton', { name: 'Min overall' }).fill(overall)
  await page.getByRole('spinbutton', { name: /^Min comic timing$/i }).fill(timing)
  await page.getByLabel('Find people').fill('Aldermere')
  await expect(nell).toBeVisible()
  await expect(tomas).toHaveCount(0)
  await page.getByRole('button', { name: 'Clear search filters' }).click()
  await expect(tomas).toBeVisible()
  const fullViewport = page.viewportSize()!
  await page.setViewportSize({ width: 750, height: 800 })
  const comparison = page.getByRole('region', { name: 'Free-agent comparison' })
  await comparison.evaluate(node => { node.scrollLeft = node.scrollWidth })
  const review = nell.getByRole('rowheader').getByRole('button', { name: 'Review terms' })
  await nell.getByRole('heading').focus()
  const button = await review.boundingBox()
  const viewport = await comparison.boundingBox()
  expect(button!.x).toBeGreaterThanOrEqual(viewport!.x)
  expect(button!.x + button!.width).toBeLessThanOrEqual(viewport!.x + viewport!.width)
  await review.click()
  await page.setViewportSize(fullViewport)
  await comparison.evaluate(node => { node.scrollLeft = 0 })
  const bio = 'Touring small theatres, she learned to sell a joke with a hat, a chair and a pause.'
  await expect(nell.getByText(bio)).toBeVisible()
  const terms = nell.getByTestId('offer-obligation-' + id + '-52')
  const displayedTerms = await terms.innerText()
  await expect(terms).toContainText('over 52 weeks')
  const skills = [await nell.locator('tr').first().innerText(), await tomas.locator('tr').first().innerText()]
  await page.screenshot({ path: testInfo.outputPath('historical-prospect-comparison.png') })
  await nell.getByTestId('hiring-sign-' + id + '-52').press('Enter')
  await expect(page.getByText('Nell Aldermere signed for 1 year.')).toBeVisible()
  await expect(tomas).toBeVisible()
  await expect(nell).toHaveCount(0)
  await page.getByRole('button', { name: 'Studio roster' }).press('Enter')
  await expect(page.getByTestId('roster-card-' + id)).toBeVisible()
  const captured = await page.evaluate(key => localStorage.getItem(key), sessionKey)
  const loaded = importSaveJson(captured ?? '')
  if (!loaded.ok) throw new Error(loaded.error)
  const contracts = loaded.state.contracts.filter(c => c.talentId === id)
  expect(contracts).toHaveLength(1)
  const contract = contracts[0]!
  expect(contract.termWeeks).toBe(52)
  expect(loaded.state.studio.cash).toBe(opening.studio.cash - contract.signingBonus)
  expect(displayedTerms).toContain('$' + contract.signingBonus.toLocaleString('en-US') + ' paid now')
  await testInfo.attach('historical-contract-and-scouting', {
    body: JSON.stringify({ skills, displayedTerms, contract }, null, 2), contentType: 'application/json',
  })
  await page.evaluate(() => localStorage.setItem('project-studio.flags.studio-lot-overview', '0'))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByTestId('open-roster').press('Enter')
  await page.getByTestId('roster-open-profile-' + id).press('Enter')
  const profile = page.getByTestId('talent-profile')
  await expect(profile).toContainText('Nell Aldermere')
  await expect(profile).toContainText(bio)
  await page.screenshot({ path: testInfo.outputPath('reopened-historical-prospect.png') })
  expect(errors).toEqual([])
})

test('filters the market directly, preserves sorted comparisons and signs the named actor at their displayed price', async ({ page }, info) => {
  test.setTimeout(180_000)
  const state = newFoundedGame('align-market')
  await page.addInitScript(({ key, save }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, save)
  }, { key: sessionKey, save: exportSaveJson(state) })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('recovery-dismiss').press('Enter')
  await page.getByTestId('lot-open-free-agents').click()

  const table = page.getByRole('table', { name: 'Free agents' })
  const jobs = page.getByRole('group', { name: 'Quick job filters' })
  const roleCells = table.locator('tbody > tr:first-child > td:first-of-type')
  const actors = jobs.getByRole('button', { name: 'Actor', exact: true })
  await actors.click()
  await table.getByRole('button', { name: 'Age', exact: true }).click()
  const ordered = await table.getByRole('heading').allTextContents()
  expect(ordered.length).toBeGreaterThan(1)
  expect(new Set(await roleCells.allTextContents())).toEqual(new Set(['Actor']))
  await jobs.getByRole('button', { name: 'Director', exact: true }).click()
  expect(new Set(await roleCells.allTextContents())).toEqual(new Set(['Director']))
  const directors = await table.getByRole('heading').allTextContents()
  expect(directors.length).toBeGreaterThan(1)
  expect(directors.every(name => !ordered.includes(name))).toBe(true)
  const search = page.getByRole('searchbox', { name: 'Find people' })
  await search.fill('No such professional')
  await expect(page.getByTestId('hiring-empty')).toBeVisible()
  await actors.click()
  await search.fill('')
  await expect(table.getByRole('columnheader', { name: 'Age' })).toHaveAttribute('aria-sort', 'ascending')
  expect(await table.getByRole('heading').allTextContents()).toEqual(ordered)
  const choices = table.getByRole('checkbox')
  await choices.nth(0).check()
  await choices.nth(1).check()
  await page.getByRole('button', { name: 'Compare selected (2)' }).click()
  expect(await table.getByRole('heading').allTextContents()).toEqual(ordered.slice(0, 2))
  await page.getByRole('button', { name: 'Back to filtered list' }).click()
  expect(await table.getByRole('heading').allTextContents()).toEqual(ordered)

  for (const width of [1440, 740, 390]) {
    await page.setViewportSize({ width, height: 850 })
    await table.scrollIntoViewIfNeeded()
    const geometry = await table.evaluate((element: HTMLTableElement) => {
      const region = element.parentElement!
      region.scrollTop = 45
      region.scrollLeft = region.scrollWidth
      const headers = Array.from(element.tHead!.rows[0]!.cells)
      const cellOffsets = Array.from(element.tBodies).flatMap(body => Array.from(body.rows[0]!.cells, (cell, i) => {
        const header = headers[i]!.getBoundingClientRect()
        const value = cell.getBoundingClientRect()
        return Math.max(Math.abs(header.left - value.left), Math.abs(header.width - value.width))
      }))
      return { maxOffset: Math.max(...cellOffsets), scroll: region.scrollLeft, pageWidth: document.documentElement.scrollWidth }
    })
    expect(geometry.maxOffset).toBeLessThan(1)
    expect(geometry.pageWidth).toBe(width)
    if (width < 1440) expect(geometry.scroll).toBeGreaterThan(0)
    await page.screenshot({ path: info.outputPath('actor-market-' + width + '.png') })
  }
  const row = table.locator('tbody').filter({ has: page.getByRole('heading', { name: ordered[0]!, exact: true }) })
  const id = (await row.getAttribute('data-testid'))!.slice('hiring-card-'.length)
  const ask = Number((await row.locator('tr').first().locator('td').last().innerText()).replace(/[^0-9]/g, ''))
  await row.getByRole('button', { name: 'Review terms' }).click()
  await row.getByTestId('hiring-sign-' + id + '-52').click()
  await expect(page.getByRole('status')).toContainText(ordered[0]! + ' signed for 1 year.')
  const saved = importSaveJson(await page.evaluate(key => localStorage.getItem(key) ?? '', sessionKey))
  if (!saved.ok) throw new Error(saved.error)
  expect(saved.state.contracts.filter(contract => contract.talentId === id)).toHaveLength(1)
  expect(saved.state.studio.cash).toBe(state.studio.cash - ask)
  expect(await table.getByRole('heading').allTextContents()).toEqual(ordered.slice(1))
})
