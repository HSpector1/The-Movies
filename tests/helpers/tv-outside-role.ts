import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { applyActions } from '../../src/core/actions.js'
import { importSave, migrateToLive } from '../../src/core/save.js'
import { tick } from '../../src/core/tick.js'
import { nextStudioDecision } from '../../src/core/scriptReadModel.js'
import { tvCommissionChoices } from '../../src/core/tvView.js'
import { freePackage } from '../_m4Fixtures.js'

function opening() {
  const archive = readFileSync(resolve('tests/fixtures/television/after-first-airing.save.json.gz'))
  return migrateToLive(importSave(gunzipSync(archive).toString('utf8'))).state
}
export function independentPitch() {
  let state = opening()
  const source = state.television!.seasons[0]!
  const script = state.scriptDevelopment.projects.find(row => row.status === 'ready' && row.conceptId !== 'concept-orig-0000')!
  state = applyActions(state, [{ kind: 'greenlightScriptProject', production: freePackage(state, script.id) }])
  // Finish the picture through ordinary director, stage and release decisions, freeing the studio's sound chain.
  for (let week = 0; week < 18 && state.studio.activeProductions.length; week++) {
    for (let step = 0; step < 8; step++) {
      const decision = nextStudioDecision(state)
      if (decision?.kind === 'scriptReview') state = applyActions(state, [{ kind: 'acceptScript', projectId: decision.projectId }])
      else if (decision?.kind === 'releaseReview') state = applyActions(state, [{ kind: 'commitPictureToRelease', productionId: decision.productionId }])
      else if (decision?.kind === 'productionOperation') state = applyActions(state, [decision.command])
      else break
    }
    state = tick(state, { develop: true })
  }
  if (state.studio.activeProductions.length) throw new Error('The original feature did not reach release.')
  const choices = tvCommissionChoices(state, 'pilot')
  const property = choices.properties.find(row => row.permitted && row.propertyId !== source.propertyId)!
  const actors = choices.people.actor.filter(row => row.talentId !== source.roster.cast.lead)
  const commission = {
    seriesTitle: 'The Iron Insurgent on Television', propertyId: property.propertyId,
    roster: {
      directorId: choices.people.director[0]!.talentId, writerId: choices.people.writer[0]!.talentId,
      craftId: choices.people.craft[0]!.talentId, cast: { lead: actors[0]!.talentId, antagonist: actors[1]!.talentId, support: actors[2]!.talentId }
    },
    adoptionId: choices.adoptions.find(a => a.operational)!.adoptionId
  }
  return applyActions(state, [{ kind: 'pitchTvPilot', commission }])
}
