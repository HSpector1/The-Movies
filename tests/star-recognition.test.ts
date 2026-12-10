import { starBreakthroughOpening } from './helpers/star-breakthrough.js'
import { advanceNamedPartProduction } from './helpers/named-part-film.js'
import { tick } from '../src/core/tick.js'
import { describe, expect, it } from 'vitest'
import { applyActions } from '../src/core/actions.js'
import { crossoverTalentInput } from '../src/core/crossoverTalent.js'
import { recentStudioStarBreakthroughs, starRecognition, starTitle } from '../src/core/starRecognition.js'
import { migrateToLive, exportSave, importSave, makeSave } from '../src/core/save.js'
import { industryManagedStudio } from './helpers/p16-fixtures.js'

describe('industry Star recognition', () => {
  it('compares the actual Star Power value before rounding', () => {
    for (const fame of [0, 69.999999, 70]) expect(starTitle(fame)).toBeNull()
    for (const fame of [70.000001, 71, 100]) expect(starTitle(fame)).toBe('Star')
  })

  it('announces the first real release above 70, reopens the dated achievement and keeps it after employment ends', () => {
    const { state, talentId, productionId, title } = starBreakthroughOpening()
    expect(starRecognition(state, talentId)).toEqual({ title: null, firstBreakthrough: null })
    const released = advanceNamedPartProduction(state, productionId)
    const event = released.careerEvents.find(row => row.talentId === talentId && row.filmId === productionId)!
    expect(event.starPowerBefore).toBe(70)
    expect(event.starPowerAfter).toBeCloseTo(70.29689347894464, 10)
    const breakthrough = { filmId: productionId, filmTitle: title, week: event.releaseWeek, starPower: event.starPowerAfter }
    const recognition = { title: 'Star', firstBreakthrough: breakthrough }
    const recovered = migrateToLive(importSave(exportSave(makeSave(released)))).state
    expect(starRecognition(recovered, talentId)).toEqual(recognition)
    expect(recentStudioStarBreakthroughs(recovered).filter(row => row.talentId === talentId))
      .toEqual([{ talentId, name: 'Inez Mercer', breakthrough }])
    let later = applyActions(recovered, [{ kind: 'releaseTalent', talentId }])
    while (later.market.tick < event.releaseWeek + 4) later = tick(later)
    expect(recentStudioStarBreakthroughs(later).some(row => row.talentId === talentId)).toBe(false)
    expect(starRecognition(later, talentId)).toEqual(recognition)
  })

  it('recognizes an established crossover in the market and on payroll without inventing a film', () => {
    let studio = industryManagedStudio('established-star', {})
    studio = applyActions(studio, [{ kind: 'createCustomTalent', talent: crossoverTalentInput('Morgan Bell', 31, 'wrestling', 85) }])
    const person = studio.talent.find(row => row.name === 'Morgan Bell')!
    expect(starRecognition(studio, person.id)).toEqual({ title: 'Star', firstBreakthrough: null })
    studio = applyActions(studio, [{ kind: 'signContract', talentId: person.id, termWeeks: 52 }])
    const restored = migrateToLive(importSave(exportSave(makeSave(studio)))).state
    expect(starRecognition(restored, person.id)).toEqual({ title: 'Star', firstBreakthrough: null })
    expect(recentStudioStarBreakthroughs(restored).some(row => row.talentId === person.id)).toBe(false)
  })
})
