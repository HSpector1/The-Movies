import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { BridgeSession } from '../bridge/session.ts'
import { personLifecycle } from '../bridge/lifecycle.ts'
import { latestStudioFilmCredit } from '../src/core/alumniCredits.ts'
import { submitProposal } from '../src/core/talentMarket.ts'
import { tick } from '../src/core/tick.ts'
import { careerDates, careerNews } from '../ui/src/engine/careerDates.ts'

const actor = 'authored-0000'
function archive(file: string) {
  const raw = gunzipSync(readFileSync(new URL('./fixtures/' + file, import.meta.url))).toString('utf8')
  return BridgeSession.fromSaveJson(raw)
}
const opening = (file: string) => archive('p14/genuine-v37-c3-corpus/genuine-v37-c3-' + file + '.json.gz')
describe('recorded career dates and alumni', () => {
  it('does not turn a migrated age into a birthday or an announcement', () => {
    const old = archive('p13b/legacy-v27-natural-rival-labs-20.json.gz').gameState
    const row = old.talentProvenance.rows.find(row => row.kind === 'legacy_age_anchor')!
    const record = careerDates(old, row.personId)!
    expect(record.lifecycle.planningLine).toContain('Earlier birthdays were not recorded.')
    expect(record.lifecycle.planningLine).not.toMatch(/Turned/)
    expect(record.events).toEqual([])
    expect(record.latestFilm).toBeNull()
  })
  it('shows the observed birthday, public notice and lawful choice at their recorded weeks', () => {
    const before = opening('preannouncement-week103').gameState
    const after = tick(before), record = careerDates(after, actor)!
    expect(careerDates(before, actor)!.events).toEqual([])
    expect(record.lifecycle.planningLine).toContain('Turned 70 in 1922 · Week 1')
    expect(record.events).toContainEqual({ week: 104, label: 'Announced retirement from acting at age 70.' })
    expect(careerNews(after).some(row => row.talentId === actor && row.cause === 'retirementAnnounced')).toBe(true)
    const due = opening('preretirement-week207').gameState
    expect(careerDates(due, actor)!.extension).toMatchObject({ viewerCanOffer: true, startWeek: 208, endWeekExclusive: 260, requiredTermWeeks: 52 })
    const nextCareer = careerDates(tick(due), actor)!
    expect(nextCareer.career.lastChange).toMatchObject({ fromProfession: 'actor', toProfession: 'director', week: 208 })
    expect(nextCareer.workStatus).toBeNull()
    expect(nextCareer.latestFilm).toContain('Lead actor in The Fading Confession')
    const offered = submitProposal(due, { talentId: actor, issuerStudioId: due.hollywood!.playerStudioId, termWeeks: 52, premiumTier: 1.1 })
    const signed = tick(offered)
    expect(personLifecycle(signed, signed.talent.find(row => row.id === actor)!)).toMatchObject({ status: 'announced', extensionUsed: true, effectiveWeek: 260 })
    expect(careerDates(signed, actor)!.extension).toBeNull()
  })
  it('retains the person, named film credit and former employer on retirement and cold restore', () => {
    const original = opening('retired-week208')
    const session = BridgeSession.fromSaveJson(original.exportSaveJson())
    const profile = session.snapshot().snapshot.talent.talent.profiles.find(row => row.talentId === actor)!
    const record = careerDates(session.gameState, actor)!
    expect(record.career.status).toBe('awaitingTransition')
    expect(record.workStatus).toBe('Retired from acting')
    expect(record.career.industryRetiredWeek).toBeNull()
    expect(record.formerEmployer).toBe('Your Studio · 1920 · Week 1 to 1924 · Week 1')
    expect(record.events.at(-1)).toEqual({ week: 208, label: 'Retired from acting.' })
    expect(record.latestFilm).toBe('Latest film credit at your studio · Lead actor in The Fading Confession (1920 · Week 35).')
    expect(profile.alumni).toMatchObject({ campaignCredits: 3, creditBasis: expect.stringContaining(record.latestFilm!) })
    expect(careerNews(session.gameState)).toContainEqual(expect.objectContaining({ talentId: actor, cause: 'professionRetired' }))
    expect(latestStudioFilmCredit(session.gameState, 'missing')).toBeNull()
  })
})
