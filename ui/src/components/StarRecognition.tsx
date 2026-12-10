import { campaignDate, starTitle } from '../engine/adapter.ts'
import { starPower } from '../format.ts'
import type { RecordedStarPowerPeak, StarBreakthrough } from '../../../src/core/starRecognition.ts'

export function StarTitle({ fame }: { fame: number }) {
  return starTitle(fame) ? <span className="studio-star-title" title="Star Power above 70"><span aria-hidden="true">★ </span>Star</span> : null
}

export function StarBreakthroughLine({ breakthrough }: { breakthrough: StarBreakthrough | null }) {
  return breakthrough && <p className="star-milestone">Star breakthrough · <strong>{breakthrough.filmTitle}</strong> · {campaignDate(breakthrough.week).label} · {starPower(breakthrough.starPower)} Star Power</p>
}

export function StarPowerRecord({ peak, current, earlierCredits }: {
  peak: RecordedStarPowerPeak | null
  current: number
  earlierCredits: number
}) {
  if (!peak) return null
  const reading = peak.observation
  const when = reading?.timing === 'before' ? 'Before release' : reading?.timing === 'after' ? 'After release' : 'At release'
  return <section className="fact-block" aria-label="Star Power record" data-testid="star-power-record">
    <strong>{peak.hasReleaseRatings ? 'Recorded peak Star Power' : 'Current Star Power'} · {peak.value.toFixed(2)}</strong>
    {reading ? <div>{when} · {reading.filmTitle} · {campaignDate(reading.week).label}</div>
      : <div>{peak.hasReleaseRatings ? 'The current rating is the highest recorded.' : 'Recorded peak unknown. No dated film ratings are available.'}</div>}
    {current < peak.value && <div>{current.toFixed(2) === peak.value.toFixed(2)
      ? 'The current rating is less than 0.01 below the recorded peak.' : `Current Star Power · ${current.toFixed(2)}`}</div>}
    <div className="hint">{earlierCredits > 0
      ? `${earlierCredits} earlier film ${earlierCredits === 1 ? 'credit has' : 'credits have'} no recorded Star Power change. The earlier high is unknown.`
      : 'Based on ratings preserved in this campaign.'}</div>
  </section>
}
