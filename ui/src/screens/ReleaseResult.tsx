import { TutorialRelease } from '../components/FirstFilmTutorial.tsx'
// ── Release result panel ─────────────────────────────────────────────────────
// An event panel (NOT a Broadcast feed) shown after a week that produced releases.
// Critic score, segment responses, opening + total box office, committed cost,
// profit/loss, standing changes, forecast-vs-result — clearly marked as RESULTS.
// From here the player can open the full autopsy for any released film.

import { NamedCharacterCredits } from '../components/NamedCharacterCredits.tsx'
import { namedPartCredits } from '../engine/namedParts.ts'
import { useLayoutEffect, useRef } from 'react'
import type {
  GameState,
  FilmResult,
  AutopsyView,
  ConstructionCompletionSummary,
} from '../engine/adapter.ts'
import { explainRelease, findConcept } from '../engine/adapter.ts'
import type { FilmCareerImpact } from '../engine/careerImpact.ts'
import { CareerImpact } from '../components/CareerImpact.tsx'
import { money, moneyExact, score, segmentLabel } from '../format.ts'
import { Metric, Delta } from '../components/common.tsx'
import { ConstructionCompletionNotice } from '../components/ConstructionCompletionNotice.tsx'
import { ReleaseContinuationOutcome } from '../components/P17Continuation.tsx'

export function ReleaseResult({
  preTick,
  postTick,
  postTickStanding,
  released,
  constructionCompletion,
  focusOnMount = false,
  careerImpactFor,
  onOpenAutopsy,
  onContinue,
}: {
  preTick: GameState
  /** P17: the state after this release tick, for the lineage edge, meters and guest credits. Optional for old mounts. */
  postTick?: GameState
  postTickStanding: GameState['studio']['standing']
  released: FilmResult[]
  constructionCompletion?: ConstructionCompletionSummary | null
  /** Lot-origin deep entry owns focus unless an exact construction completion takes priority. */
  focusOnMount?: boolean
  // D-14 §7: the CANONICAL film-development presentation. Career Impact (frozen events)
  // supersedes the old per-release Development Summary so OVR + Star Power development is
  // shown in ONE place, from one authoritative record.
  careerImpactFor: (productionId: string) => FilmCareerImpact
  onOpenAutopsy: (view: AutopsyView, film: FilmResult) => void
  onContinue: () => void
}) {
  const firstReleaseHeadingRef = useRef<HTMLHeadingElement | null>(null)

  useLayoutEffect(() => {
    if (focusOnMount && !constructionCompletion) {
      firstReleaseHeadingRef.current?.focus({ preventScroll: true })
    }
  }, [constructionCompletion, focusOnMount, released[0]?.productionId])

  return (
    <div className="app-shell">
      <div className="topbar">
        <div className="brand">
          <span className="mark">THE WEEK’S RELEASES</span>
        </div>
        <button className="primary" onClick={onContinue} data-testid="release-continue">
          Back to studio
        </button>
      </div>

      <div className="stack" data-testid="release-list">
        {constructionCompletion && (
          <ConstructionCompletionNotice completion={constructionCompletion} />
        )}
        {released.map((f, index) => {
          // D-12 P5: this screen shows every film that released THIS week side by side; the studio-standing
          // delta is the week's studio-wide movement, shared across them. Pass the co-releases so each card
          // (and the autopsy opened from it) labels the delta honestly instead of implying this film caused it.
          const sameWeekReleases = released
            .filter((o) => o.productionId !== f.productionId)
            .map((o) => ({ productionId: o.productionId, title: findConcept(preTick, o.conceptId)?.title ?? o.conceptId }))
          const view = explainRelease(preTick, postTickStanding, f, sameWeekReleases)
          const concept = findConcept(preTick, f.conceptId)
          const profitPositive = view.profit >= 0
          // D-17A/T2: the run OPENS this week — this is the full-run figure, of which only the
          // opening week has been credited. It is a projection of banked cash, not a result.
          return (
            <div className="card" key={f.productionId} data-testid={`release-card-${f.productionId}`}>
              <div className="spread">
                <h2
                  style={{ margin: 0 }}
                  ref={index === 0 ? firstReleaseHeadingRef : undefined}
                  tabIndex={index === 0 && focusOnMount ? -1 : undefined}
                >
                  {concept?.title ?? f.conceptId}
                </h2>
                <span className="tag result">Result</span>
              </div>

              <TutorialRelease productionId={f.productionId} />
              <div className="grid grid-4 result-block" style={{ marginTop: 12 }}>
                <Metric label="Critic score" small testid={`res-critic-${f.productionId}`}>
                  {score(f.criticScore)}
                </Metric>
                <Metric label="Opening" small>
                  {money(f.boxOffice.opening)}
                </Metric>
                <Metric label="Total box office" small>
                  {money(f.boxOffice.total)}
                </Metric>
                <Metric
                  label="Projected film contribution (full run)"
                  small
                  testid={`res-profit-${f.productionId}`}
                >
                  <span className={profitPositive ? 'money pos' : 'money neg'}>
                    {profitPositive ? 'Projected profit ' : 'Projected loss '}
                    {moneyExact(view.profit)}
                  </span>
                </Metric>
              </div>

              <div className="sep" />
              <div className="grid grid-2">
                <div>
                  <h4>Forecast vs result</h4>
                  <table className="data">
                    <thead>
                      <tr>
                        <th></th>
                        <th className="num">Forecast</th>
                        <th className="num">Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Critic</td>
                        <td className="num">{score(view.forecast.expectedCriticScore)}</td>
                        <td className="num">{score(f.criticScore)}</td>
                      </tr>
                      <tr>
                        <td>Opening</td>
                        <td className="num">{money(view.forecast.expectedOpening)}</td>
                        <td className="num">{money(f.boxOffice.opening)}</td>
                      </tr>
                      <tr>
                        <td>Total</td>
                        <td className="num">{money(view.forecast.expectedTotal)}</td>
                        <td className="num">{money(f.boxOffice.total)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div>
                  <h4>Segment response</h4>
                  <table className="data">
                    <tbody>
                      {Object.entries(f.segmentScores).map(([seg, v]) => (
                        <tr key={seg}>
                          <td>{segmentLabel(seg)}</td>
                          <td className="num">{score(v)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="sep" />
              <h4>Standing changes</h4>
              {view.standingSharedWeek && (
                <p className="reason" data-testid={`release-sharedweek-${f.productionId}`} style={{ marginTop: 0 }}>
                  <strong>Studio standing change for Week {view.releaseWeek}</strong> — includes {concept?.title ?? f.conceptId}
                  {view.sameWeekReleases.map((r) => ` and ${r.title}`).join('')}. This is the studio-wide movement for
                  the week, shared across these releases — not attributable to this film alone.
                </p>
              )}
              <div className="row" style={{ gap: 28 }}>
                <div className="metric">
                  <span className="label">Audience Awareness</span>
                  <span className="value small">
                    <Delta value={view.standingDeltas.audienceAwareness} testid={`delta-aware-${f.productionId}`} />
                  </span>
                </div>
                <div className="metric">
                  <span className="label">Industry Prestige</span>
                  <span className="value small">
                    <Delta value={view.standingDeltas.industryPrestige} />
                  </span>
                </div>
                <div className="metric">
                  <span className="label">Commercial Confidence</span>
                  <span className="value small">
                    <Delta value={view.standingDeltas.commercialConfidence} />
                  </span>
                </div>
              </div>

              {postTick && <ReleaseContinuationOutcome preTick={preTick} postTick={postTick} productionId={f.productionId} coReleased={released.map((r) => r.productionId)} />}

              <div className="sep" />
              {postTick && <NamedCharacterCredits credits={namedPartCredits(postTick).filter(credit => credit.productionId === f.productionId)} />}
              <CareerImpact impact={careerImpactFor(f.productionId)} />

              <div className="btn-row" style={{ marginTop: 16 }}>
                <button
                  className="accent"
                  onClick={() => onOpenAutopsy(view, f)}
                  data-testid={`open-autopsy-${f.productionId}`}
                >
                  Read the full autopsy
                </button>
              </div>
            </div>
          )
        })}
        {released.length === 0 && (
          <div className="card empty" data-testid="no-week-releases">
            A week passed. Nothing released this week.
          </div>
        )}
      </div>
    </div>
  )
}
