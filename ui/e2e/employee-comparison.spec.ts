import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { employeeReleaseReview, employmentInfo, exportSaveJson, importSaveJson, payrollSummary, rosterCards } from '../src/engine/adapter.ts'
import { newFoundedGame } from '../src/test/founding.ts'
import { moneyExact } from '../src/format.ts'

const sessionKey = 'project-studio.active-session.v4'
const historicalSave = new URL('./world-first-scenery-load-in-v1/week-30-nights-of-watchtower-stage-7-ready.save.json', import.meta.url)
test.use({ baseURL: 'http://localhost:5179', reducedMotion: 'reduce' })

for (const scenario of ['fresh studio', 'migrated studio']) {
  test(`${scenario} can compare staff, cancel a release and verify a real release after reloading`, async ({ page }, testInfo) => {
    test.setTimeout(180_000)
    const save = scenario === 'fresh studio' ? exportSaveJson(newFoundedGame('employee-roster')) : readFileSync(historicalSave, 'utf8')
    const parsed = importSaveJson(save)
    if (!parsed.ok) throw new Error(parsed.error)
    const employee = rosterCards(parsed.state).find(card => card.profile.role === 'actor' && employeeReleaseReview(parsed.state, card).hold === null)!
    const id = employee.profile.id
    const terms = employee.employment.contract!
    const weeklyPayroll = payrollSummary(parsed.state).weeklyPayroll
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(({ key, save }) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, save)
      localStorage.setItem('project-studio.flags.studio-lot-overview', '0')
    }, { key: sessionKey, save })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('open-roster').click()
    const table = page.getByRole('table', { name: 'My Studio employees' })
    await page.getByTestId('roster-filter-profession').selectOption('Actor')
    await table.getByRole('button', { name: 'OVR change' }).click()
    await page.getByLabel('First scouting column').selectOption('horror')
    await table.getByRole('button', { name: 'Horror' }).click()
    await page.getByTestId(`roster-manage-${id}`).click()
    await expect(page.getByTestId(`roster-termcost-${id}`)).toContainText(moneyExact(terms.terminationCost))
    await page.getByTestId(`roster-release-${id}`).click()
    await expect(page.getByTestId(`roster-confirm-release-${id}`)).toContainText(moneyExact(terms.terminationCost))
    const before = await page.evaluate(key => localStorage.getItem(key), sessionKey)
    await page.getByTestId(`roster-cancel-release-${id}`).click()
    await expect(page.getByTestId(`roster-confirm-release-${id}`)).toHaveCount(0)
    expect(await page.evaluate(key => localStorage.getItem(key), sessionKey)).toBe(before)
    await page.getByTestId(`roster-release-${id}`).click()
    await page.getByTestId(`roster-confirm-release-${id}`).scrollIntoViewIfNeeded()
    await page.screenshot({ path: testInfo.outputPath('employee-release-confirmation.png') })
    await page.getByTestId(`roster-confirm-release-${id}`).click()
    await expect(page.getByRole('status').filter({ hasText: 'termination paid' })).toContainText(moneyExact(terms.terminationCost))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByTestId('open-roster').click()
    await expect(table).toBeVisible()
    await expect(page.getByTestId(`roster-card-${id}`)).toHaveCount(0)
    const after = importSaveJson(await page.evaluate(key => localStorage.getItem(key) ?? '', sessionKey))
    if (!after.ok) throw new Error(after.error)
    expect(employmentInfo(after.state, id).contract).toBeNull()
    expect(after.state.studio.cash).toBeCloseTo(parsed.state.studio.cash - terms.terminationCost)
    expect(payrollSummary(after.state).weeklyPayroll).toBe(weeklyPayroll - terms.weeklySalary)
    const termination = after.state.ledger.filter(row => row.kind === 'termination' && row.talentId === id)
    const previous = parsed.state.ledger.filter(row => row.kind === 'termination' && row.talentId === id)
    expect(termination).toHaveLength(previous.length + 1)
    expect(termination.at(-1)?.amount).toBe(-terms.terminationCost)
    await page.screenshot({ path: testInfo.outputPath('employee-comparison.png') })
    await page.getByRole('button', { name: 'Browse free agents' }).click()
    await expect(page.getByTestId(`hiring-card-${id}`)).toBeVisible()
    expect(errors).toEqual([])
  })
}
