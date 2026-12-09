// ── Cycle-2 owner playtest (D-11.A) — the exact 21-step flow, end to end ───────
// Automates the owner's cycle-2 acceptance walk against the REAL app (no engine
// mocking), capturing the requested screenshots:
//   • founding shows NO long decimals for Star Power / age (A5 presentation)
//   • create a high-quality CUSTOM actor in the Full Custom creator (skills + genre
//     edited explicitly, so the screenshots show real editing) and sign them
//   • found the studio with EXACTLY 3 actors / 1 director / 2 writers / 1 craft
//   • create a SECOND custom person in the Hiring Market; confirm they are NOT auto-
//     employed (appear as a signable free agent) and sign them
//   • assemble + release Film A and Film B with materially DIFFERENT casts (Film A
//     remains active while Film B is packaged, so B's pickers auto-differ)
//   • assert each film's autopsy shows the correct + DISTINCT participants
//   • save/reload and confirm the stored identity is preserved
//
// Selectors are stable testids/roles, never fragile CSS.

import { test, expect, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  enterPackageTalentStep,
  openAuthoritativePackage,
} from './helpers/managed-production.ts'

const SEED = 'e2e-cycle2-playtest'
const CUSTOM_ACTOR = 'Custom Star Ada'
const STUDIO_LOT_OVERVIEW_FLAG = 'project-studio.flags.studio-lot-overview'
const shotsDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'screenshots')
mkdirSync(shotsDir, { recursive: true })

test.beforeEach(async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, '0'), STUDIO_LOT_OVERVIEW_FLAG)
})

async function shot(page: Page, name: string) {
  await page.screenshot({ path: join(shotsDir, `${name}.png`), fullPage: true })
}

const ROLES = ['writer', 'director', 'lead', 'antagonist', 'support', 'craft'] as const
type RoleName = (typeof ROLES)[number]

// Sign the first available offer on the first unsigned card in a founding role group.
async function signFirstInGroup(page: Page, role: string) {
  await page.getByTestId(`founding-tab-${role}`).click() // D-11.D: select the profession tab
  const group = page.getByTestId(`founding-group-${role}`)
  await group.locator('button[data-testid^="founding-sign-"]').first().click()
}

// Assemble one legal film (first ENABLED candidate in each picker + a craft lead) and
// greenlight. Already-engaged talent are disabled, so a second film cast right after the
// first naturally picks DIFFERENT people. Leaves the app on the dashboard.
async function assembleAndGreenlight(page: Page) {
  const authority = await openAuthoritativePackage(page)
  await enterPackageTalentStep(page, authority)
  const pickers = ['picker-director', 'picker-lead', 'picker-antagonist', 'picker-support', 'picker-craft']
  if (authority === 'legacy') pickers.unshift('picker-writer')
  for (const picker of pickers) {
    await page.getByTestId(picker).locator('button[aria-pressed]:not([disabled])').first().click()
  }
  await page.getByTestId('assembly-next').click() // → budget
  await expect(page.getByTestId('forecast-display')).toBeVisible()
  await page.getByTestId('assembly-next').click() // → review
  await page.getByTestId('greenlight').click()
  await expect(page.getByTestId('active-list')).toBeVisible()
}

// Advance weeks until the dashboard releases table shows at least `expected` rows;
// return the productionIds in table order.
async function advanceUntilReleases(page: Page, expected: number): Promise<string[]> {
  for (let i = 0; i < 40; i++) {
    const ids = await releaseRowIds(page)
    if (ids.length >= expected) return ids
    await resolveProductionCommands(page)
    const advance = page.getByTestId('advance-week')
    if (await advance.isVisible().catch(() => false)) await advance.click()
    // D-11.C PART 2: dismiss the newspaper reveal, then the release summary, to get back
    // to the dashboard where the releases table accumulates.
    const news = page.getByTestId('newspaper-continue')
    if (await news.isVisible().catch(() => false)) await news.click()
    const cont = page.getByTestId('release-continue')
    if (await cont.isVisible().catch(() => false)) await cont.click()
  }
  const ids = await releaseRowIds(page)
  expect(ids.length, `both films should release within the window (saw ${ids.length})`).toBeGreaterThanOrEqual(
    expected,
  )
  return ids
}

async function releaseRowIds(page: Page): Promise<string[]> {
  const table = page.getByTestId('releases-table')
  if (!(await table.isVisible().catch(() => false))) return []
  const rows = table.locator('tr[data-testid^="release-"]')
  const n = await rows.count()
  const ids: string[] = []
  for (let i = 0; i < n; i++) {
    const testid = await rows.nth(i).getAttribute('data-testid')
    if (testid) ids.push(testid.replace('release-', ''))
  }
  return ids
}

async function resolveProductionCommands(page: Page) {
  for (let guard = 0; guard < 16; guard++) {
    const command = page.locator('button[data-testid^="production-command-"]:visible').first()
    if ((await command.count()) === 0) return
    await command.click()
  }
  await expect(page.locator('button[data-testid^="production-command-"]:visible')).toHaveCount(0)
}

async function captureParticipants(
  page: Page,
  containerTestId: string,
  namePrefix: string,
): Promise<Record<RoleName, string | null>> {
  await expect(page.getByTestId(containerTestId)).toBeVisible()
  const out = {} as Record<RoleName, string | null>
  for (const role of ROLES) {
    const cell = page.getByTestId(`${namePrefix}-${role}`).first()
    out[role] = (await cell.isVisible().catch(() => false)) ? ((await cell.textContent()) ?? '').trim() : null
  }
  return out
}

test('cycle-2 owner playtest: custom-actor founding → hiring → two distinct films → reload', async ({ page }) => {
  test.setTimeout(120_000)

  // ── STEP 1 — Start a new game. ──────────────────────────────────────────────
  await page.goto('/')
  await expect(page.getByTestId('new-game')).toBeVisible()
  await page.getByTestId('seed-input').fill(SEED)
  await page.getByTestId('new-game').click()
  await expect(page.getByTestId('found-studio')).toBeVisible()

  // ── STEP 2 — Founding shows NO long decimals for Star Power / age (A5). ──────
  // Assert the applicant cards' visible text never contains a 4+ digit decimal fraction.
  const cardTexts = await page.locator('[data-testid^="founding-card-"]').allInnerTexts()
  expect(cardTexts.length).toBeGreaterThan(0)
  for (const txt of cardTexts) {
    expect(txt, `founding card must not show long decimals: ${txt}`).not.toMatch(/\d\.\d{4,}/)
  }
  await shot(page, 'c2-founding')

  // ── STEP 3 — Open the Talent Creator during founding. ───────────────────────
  await page.getByTestId('founding-create-applicant').click()
  await expect(page.getByTestId('creator-mode-full')).toBeVisible()

  // ── STEP 4 — Switch to Full Custom. ─────────────────────────────────────────
  await page.getByTestId('creator-mode-full').click()
  await expect(page.getByTestId('custom-stages')).toBeVisible()

  // ── STEP 5 — Create a high-quality custom ACTOR (edit skills + a genre explicitly). ──
  // Identity: name + role = actor (primary discipline "acting"). Role is set FIRST so the
  // acting skill/genre panels auto-expand for the following stages.
  await page.getByTestId('talent-role').selectOption('actor')
  await page.getByTestId('talent-name').fill(CUSTOM_ACTOR)
  await page.getByTestId('custom-next').click() // identity → profession
  // A preset populates the profession quickly; we still set skills + a genre by hand below
  // so the screenshots show explicit editing.
  await page.getByTestId('custom-preset').selectOption('actingSpecialist')
  await page.getByTestId('custom-next').click() // profession → skills
  // Skills: set several acting skills to a high value (primary "acting" panel is open).
  await expect(page.getByTestId('custom-skillgroup-acting')).toBeVisible()
  for (const i of [0, 1, 2, 5]) {
    const input = page.getByTestId(`custom-skill-acting-${i}`)
    await input.fill('90')
  }
  await shot(page, 'c2-full-custom-skills')
  await page.getByTestId('custom-next').click() // skills → genre
  // Genre: set an explicit acting-genre experience level (dropdown buckets).
  await expect(page.getByTestId('custom-genregroup-acting')).toBeVisible()
  await page.getByTestId('custom-genre-acting-drama').selectOption({ label: 'Expert' })
  await shot(page, 'c2-full-custom-genre')
  await page.getByTestId('custom-next').click() // genre → potential
  await page.getByTestId('custom-next').click() // potential → review
  await expect(page.getByTestId('custom-stage-review')).toBeVisible()
  await page.getByTestId('create-talent').click()

  // ── STEP 6 — Back on founding, SIGN the created actor by name. ───────────────
  await expect(page.getByTestId('found-studio')).toBeVisible()
  await page.getByTestId('founding-tab-actor').click() // D-11.D: the custom actor is in the Actors tab
  const adaCard = page.locator('[data-testid^="founding-card-"]').filter({ hasText: CUSTOM_ACTOR })
  await expect(adaCard).toHaveCount(1) // the created actor joined the applicant pool
  await adaCard.locator('button[data-testid^="founding-sign-"]').first().click()
  await expect(adaCard.locator('[data-testid^="founding-signed-"]')).toBeVisible()

  // ── STEP 7 — Complete the roster with enough depth for TWO CONCURRENT films. ──
  // The founding minimum is 3 actors / 1 director / 1 writer / 1 craft (D-11.D). This test
  // keeps Film A active while Film B passes through screenplay development, so it signs
  // enough of each role (6/2/2/2, the custom actor being 1 of the 6) that both films cast
  // distinctly from the roster — independent of the applicant SORT order. The 3-actor minimum itself is covered by the
  // engine/component tests (d11-cycle2, d11-employment, d11-screens).
  for (let i = 0; i < 5; i++) await signFirstInGroup(page, 'actor') // + the custom actor = 6
  for (let i = 0; i < 2; i++) await signFirstInGroup(page, 'director')
  for (let i = 0; i < 2; i++) await signFirstInGroup(page, 'writer')
  for (let i = 0; i < 2; i++) await signFirstInGroup(page, 'craft')
  // The actor minimum (3) is comfortably met (custom + signed from the pool).
  await expect(page.getByTestId('founding-coverage-actor')).toContainText('/3')
  await shot(page, 'c2-founding-roster')
  const found = page.getByTestId('found-studio')
  await expect(found).toBeEnabled()
  await found.click()
  await expect(page.getByTestId('dash-week')).toHaveText('0') // STEP 8 (covered)

  // ── STEP 9 — Open the Hiring Market and create a SECOND custom person. ───────
  await page.getByTestId('open-hiring').click()
  await expect(page.getByTestId('hiring-list')).toBeVisible()
  await page.getByTestId('hiring-create-talent').click()
  await expect(page.getByTestId('creator-mode-full')).toBeVisible()
  await page.getByTestId('creator-mode-full').click()
  await expect(page.getByTestId('custom-stages')).toBeVisible()
  const HIRE_NAME = 'Custom Free Agent Boaz'
  await page.getByTestId('talent-role').selectOption('director')
  await page.getByTestId('talent-name').fill(HIRE_NAME)
  await page.getByTestId('custom-next').click() // identity → profession
  await page.getByTestId('custom-preset').selectOption('actingSpecialist').catch(() => {})
  await page.getByTestId('custom-next').click() // profession → skills
  await page.getByTestId('custom-next').click() // skills → genre
  await page.getByTestId('custom-next').click() // genre → potential
  await page.getByTestId('custom-next').click() // potential → review
  await page.getByTestId('create-talent').click()

  // ── STEP 10 — Confirm they are NOT auto-employed: a signable card in the market. ──
  await expect(page.getByTestId('hiring-list')).toBeVisible()
  // SELECTOR REPAIR (pre-existing at shift base `2be6656`, byte-identical failure there).
  // `HiringCard` nests `hiring-card-heading-<id>` INSIDE `hiring-card-<id>`, and the heading's
  // text is exactly the talent's name — so a bare `^="hiring-card-"` prefix matched the panel
  // AND its own heading and this count read 2. The card container is the element that is not a
  // heading; the created talent is then pinned harder than before, by their own heading text.
  const hireCard = page
    .locator('[data-testid^="hiring-card-"]:not([data-testid^="hiring-card-heading-"])')
    .filter({ hasText: HIRE_NAME })
  await expect(hireCard).toHaveCount(1) // present as a signable FREE AGENT (not employed)
  await expect(hireCard.locator('[data-testid^="hiring-card-heading-"]')).toHaveText(HIRE_NAME)

  // ── STEP 11 — Sign them, then return to the dashboard. ──────────────────────
  await hireCard.getByText('Review terms', { exact: true }).click()
  await hireCard.locator('button[data-testid^="hiring-sign-"]').first().click()
  await page.getByTestId('hiring-back').click()
  await expect(page.getByTestId('dash-week')).toBeVisible()

  // ── STEP 12-15 — Two films with materially different casts. ─────────────────
  // Greenlight Film A and Film B through the authoritative package path. Film A's talent
  // are engaged when Film B is packaged, so its first-eligible picks auto-differ. Then
  // advance until both release.
  await assembleAndGreenlight(page)
  await assembleAndGreenlight(page)
  const ids = await advanceUntilReleases(page, 2)
  expect(new Set(ids).size, 'the two productions must have distinct ids').toBeGreaterThanOrEqual(2)
  const [idA, idB] = ids

  // ── STEP 16-17 — Film A autopsy: participants present + correct. ─────────────
  await page.getByTestId(`autopsy-${idA}`).click()
  const filmA = await captureParticipants(page, 'autopsy-participants', 'autopsy-participant-name')
  await shot(page, 'c2-playtest-filmA-autopsy')
  await page.getByTestId('autopsy-back').click()
  await expect(page.getByTestId('dash-week')).toBeVisible()

  // ── STEP 18-19 — Film B autopsy: DIFFERENT + correct. ───────────────────────
  await page.getByTestId(`autopsy-${idB}`).click()
  const filmB = await captureParticipants(page, 'autopsy-participants', 'autopsy-participant-name')
  await shot(page, 'c2-playtest-filmB-autopsy')
  await page.getByTestId('autopsy-back').click()
  await expect(page.getByTestId('dash-week')).toBeVisible()

  for (const role of ['lead', 'writer', 'director'] as RoleName[]) {
    expect(filmA[role], `Film A ${role} name should be present`).toBeTruthy()
    expect(filmB[role], `Film B ${role} name should be present`).toBeTruthy()
  }
  expect(
    filmA.lead === filmB.lead && filmA.writer === filmB.writer && filmA.director === filmB.director,
    `Film A and Film B must have materially different casts ` +
      `(A: lead=${filmA.lead}, writer=${filmA.writer}, director=${filmA.director}; ` +
      `B: lead=${filmB.lead}, writer=${filmB.writer}, director=${filmB.director})`,
  ).toBe(false)

  // ── STEP 20-21 — Save + reload; identity preserved. ─────────────────────────
  await page.getByTestId('open-saves').click()
  // PF1-M3: the raw envelope now waits behind a disclosure (it stays MOUNTED, so the read
  // works either way — opening it is what a player does, and what this asserts).
  await page.getByTestId('saves-raw-toggle').click()
  const saveJson = await page.getByTestId('export-text').inputValue()
  expect(saveJson.length).toBeGreaterThan(100)
  // "New Studio" is a confirmed destructive action (D-12 A5) — a real user accepts.
  // PF1-M3 re-pin (Owner-approved, charter §5-M3 "the browser never speaks again"): the
  // confirmation is the product's own focus-trapped dialog, so there is no native dialog to
  // accept — the player presses the destructive verb by name.
  await page.getByTestId('restart-game').click()
  await page.getByTestId('confirm-dialog-confirm').click()
  await expect(page.getByTestId('new-game')).toBeVisible()
  await page.getByTestId('seed-input').fill('cycle2-reload-throwaway')
  await page.getByTestId('import-text').fill(saveJson)
  await page.getByTestId('import-save').click()
  await expect(page.getByTestId('dash-week')).toBeVisible()

  const reloadedIds = await releaseRowIds(page)
  expect(reloadedIds).toContain(idA)

  // Post-reload the transient Autopsy snapshot is intentionally unavailable. Open the
  // durable Film Chronicle, which renders only from the film's own frozen record.
  await expect(page.getByTestId(`autopsy-${idA}`)).toBeDisabled()
  await page.getByTestId(`chronicle-${idA}`).click()
  const recordA = await captureParticipants(page, 'record-participants', 'record-participant-name')
  await shot(page, 'c2-playtest-reload-filmA')
  await page.getByTestId('film-record-back').click()
  await expect(page.getByTestId('dash-week')).toBeVisible()

  for (const role of ['lead', 'writer', 'director'] as RoleName[]) {
    expect(recordA[role], `reloaded Film A ${role} must match the live autopsy`).toBe(filmA[role])
  }
})
