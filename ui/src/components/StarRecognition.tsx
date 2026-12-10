import { campaignDate, starTitle } from '../engine/adapter.ts'
import { starPower } from '../format.ts'
import type { StarBreakthrough } from '../../../src/core/starRecognition.ts'

export function StarTitle({ fame }: { fame: number }) {
  return starTitle(fame) ? <span className="studio-star-title" title="Star Power above 70"><span aria-hidden="true">★ </span>Star</span> : null
}

export function StarBreakthroughLine({ breakthrough }: { breakthrough: StarBreakthrough | null }) {
  return breakthrough && <p className="star-milestone">Star breakthrough · <strong>{breakthrough.filmTitle}</strong> · {campaignDate(breakthrough.week).label} · {starPower(breakthrough.starPower)} Star Power</p>
}
