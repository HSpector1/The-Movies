import { backgroundCastingBoard, BACKGROUND_DAY_FEE } from '../src/core/backgroundCalls.js'
import { campaignDate } from '../src/core/calendar.js'
import type { Action, GameState } from '../src/core/types.js'
import type { AvailableIntent } from './protocol.ts'

type ActionChoice = Extract<Action,{kind:'bookBackgroundActor'|'cancelBackgroundCall'}>
type BackgroundSpec = { productionId:string; label:string; detail:string; action:ActionChoice }
export type BackgroundIntent = { spec:BackgroundSpec; option:AvailableIntent }
const boards = new WeakMap<GameState, ReturnType<typeof backgroundCastingBoard>[]>()
function backgroundBoards(state: GameState) {
  const existing = boards.get(state)
  if (existing) return existing
  const result = state.studio.activeProductions.map(p=>backgroundCastingBoard(state,p.id))
  boards.set(state,result)
  return result
}
const fee = '$' + BACKGROUND_DAY_FEE
function actorName(state: GameState, person: string) { return state.talent.find(t=>t.id===person)?.name ?? person }

export function backgroundSpecs(state: GameState): BackgroundSpec[] {
  if (!state.hollywood || !state.economyEngagedEver || state.founding !== null) return []
  const results: BackgroundSpec[] = []
  for (const film of backgroundBoards(state)) {
    for (const person of film.offers) {
      if (person.refusal) continue
      results.push({ productionId:film.productionId, label:`Book ${person.name} · Acting ${person.acting} · Star Power ${Math.round(person.fame)} · ${fee}`,
        detail:`Pay ${fee} now, in addition to payroll, to book ${person.name} on ${film.title} for ${campaignDate(film.week).label}. A missed shooting week refunds the fee. Filmed work earns acting and genre experience when the picture releases.`,
        action:{kind:'bookBackgroundActor',productionId:film.productionId,talentId:person.talentId} })
    }
    const booked = film.calls.find(c=>c.status==='reserved')
    if (booked) results.push({productionId:film.productionId, label:'Withdraw ' + actorName(state,booked.talentId) + ' and refund ' + fee,
      detail:`Withdraw the unworked call on ${film.title} for ${campaignDate(booked.week).label}. The studio recovers ${fee} and the actor becomes available.`,
      action:{kind:'cancelBackgroundCall',callId:booked.id}})
  }
  return results
}

export function backgroundFilmRows(state: GameState, intents: readonly BackgroundIntent[]) {
  return backgroundBoards(state).map(film => {
    const latest = film.calls.at(-1)
    const status = latest ? actorName(state,latest.talentId) + ' · ' + campaignDate(latest.week).label + ' · ' +
      (latest.status === 'reserved' ? 'Call booked' : latest.status === 'performed' ? 'Filmed. Acting credit at release.' : 'Call cancelled and day fee refunded.') : null
    const available = intents.filter(i=>i.spec.productionId===film.productionId).map(i=>i.option)
    return {productionId:film.productionId, title:film.title,
      detail:status ?? film.reason ?? (available.length ? 'One contracted actor can take this week’s background call.' : 'Eligible actors are committed elsewhere or the day fee exceeds available cash.'),
      options:available}
  })
}
