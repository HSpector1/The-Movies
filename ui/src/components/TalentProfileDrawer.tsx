import { StarTitle, StarBreakthroughLine, StarPowerRecord } from './StarRecognition.tsx'
import type { RecordedStarPowerPeak, StarBreakthrough } from '../../../src/core/starRecognition.ts'
import type { NamedPartCredit } from '../engine/namedParts.ts'
// ── D-14 Phase 2 — the ONE reusable Talent Profile (drawer) ───────────────────
//
// A single canonical profile opened identically from the Studio Roster, Assemble a
// Film, and Film Autopsy. It reads visible values only (never hidden ceilings /
// potential / seeds) + the frozen career events (talentCareerHistory). It NEVER
// recomputes a delta. Focus is trapped, Escape closes, and focus is restored to the
// control that opened it — preserving the player's prior workflow context.

import { useEffect, useRef } from 'react'
import { campaignDate, screenCareerIdentityLabel, staffJobTitle, type EmploymentInfo, type TalentProfile } from '../engine/adapter.ts'
import { CareerDates } from './CareerDates.tsx'
import type { careerDates } from '../engine/careerDates.ts'
import { NamedCharacterCredits } from './NamedCharacterCredits.tsx'
import { ActorTrainingHistory } from './ActorTrainingHistory.tsx'
import type { actorTrainingCourses } from '../engine/actorTraining.ts'
import type { CareerImpactRow } from '../engine/careerImpact.ts'
import { CareerImpactCard } from './CareerImpact.tsx'
import { tvPracticeLines, type TvCareerCredit, type TvAudienceRecognition } from '../engine/television.ts'
import { talentPay, segmentLabel } from '../format.ts'

export const STAR_POWER_DESCRIPTION = 'Commercial recognition and demonstrated audience drawing power.'

import type { BackgroundCredit } from '../engine/adapter.ts'

export function TalentProfileDrawer({
  profile, employment, dates,
  history, breakthrough = null, peak = null,
  preV5Credits,
  backgroundCredits = [],
  namedParts = [],
  trainingCourses = [],
  televisionCredits = [],
  onClose,
}: {
  profile: TalentProfile
  dates?: ReturnType<typeof careerDates>
  employment?: EmploymentInfo | undefined
  peak?: RecordedStarPowerPeak | null
  breakthrough?: StarBreakthrough | null
  history: CareerImpactRow[]
  trainingCourses?: ReturnType<typeof actorTrainingCourses>
  namedParts?: NamedPartCredit[]
  backgroundCredits?: BackgroundCredit[]
  televisionCredits?: (TvCareerCredit & { audience?: TvAudienceRecognition | null })[]
  preV5Credits: number
  onClose: () => void
}) {
  const scrimRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const openerRef = useRef<Element | null>(null)

  useEffect(() => {
    const scrim = scrimRef.current
    if (scrim === null) return
    const containScrollGesture = (event: Event) => {
      if (event.target === scrim) event.preventDefault()
      event.stopPropagation()
    }
    // React's delegated wheel listener may be passive in the browser. Own these
    // two default-scroll boundaries natively so a gesture on the uncovered scrim
    // cannot move the page, while gestures originating in the drawer stay usable.
    scrim.addEventListener('wheel', containScrollGesture, { passive: false })
    scrim.addEventListener('touchmove', containScrollGesture, { passive: false })
    return () => {
      scrim.removeEventListener('wheel', containScrollGesture)
      scrim.removeEventListener('touchmove', containScrollGesture)
    }
  }, [])

  useEffect(() => {
    openerRef.current = document.activeElement // remember the control that opened us
    const el = panelRef.current
    el?.querySelector<HTMLElement>('[data-testid="talent-profile-close"]')?.focus()
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
        return
      }
      if (e.key === 'Tab' && el) {
        // simple focus trap
        const f = el.querySelectorAll<HTMLElement>('a[href], button, input, [tabindex]:not([tabindex="-1"])')
        if (f.length === 0) return
        const first = f[0]!
        const last = f[f.length - 1]!
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      // restore focus to the originating control (workflow context preserved)
      ;(openerRef.current as HTMLElement | null)?.focus?.()
    }
  }, [onClose])

  const primary = profile.disciplines.find((d) => d.isPrimary) ?? profile.disciplines[0]
  const job = staffJobTitle(profile)
  const primaryGenres = profile.genreExperience[profile.primaryDiscipline] ?? []
  const pay = dates?.workStatus && !employment?.contract ? null : talentPay(profile.salary, employment)

  return (
    <div
      ref={scrimRef}
      className="drawer-scrim"
      data-testid="talent-profile-scrim"
      onClick={(e) => {
        e.stopPropagation()
        onClose()
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => {
        if (e.target === e.currentTarget) e.preventDefault()
        e.stopPropagation()
      }}
    >
      <div
        ref={panelRef}
        className="drawer talent-profile"
        role="dialog"
        aria-modal="true"
        aria-labelledby="talent-profile-name"
        data-testid="talent-profile"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-head">
          <div>
            <strong id="talent-profile-name" data-testid="talent-profile-name">
              {profile.name} <StarTitle fame={profile.fame} />
            </strong>
            <div className="hint" data-testid="talent-profile-identity">
              {job}{primary?.label && primary.label !== job && ' · ' + primary.label}
              {profile.televisionCreditLabel && <div>{screenCareerIdentityLabel(profile)}</div>}
            </div>
          </div>
          <button type="button" className="ghost" data-testid="talent-profile-close" onClick={onClose}>
            Close
          </button>
        </div>

        <StarPowerRecord peak={peak} current={profile.fame} earlierCredits={preV5Credits} />
        <StarBreakthroughLine breakthrough={breakthrough} />
        {profile.scouting?.biography && <p className="card">{profile.scouting.biography}</p>}

        {dates && <CareerDates record={dates} age={profile.age} />}

        {/* Overview — the distinct axes a player must be able to tell apart. */}
        <div className="card">
          <table className="data" data-testid="talent-profile-overview">
            <tbody>
              <tr>
                <td>Overall craft (OVR)</td>
                <td data-testid="talent-profile-ovr">{primary?.ovr ?? 0}</td>
                <td className="hint">{primary?.tier ?? ''}</td>
              </tr>
              <tr>
                <td>Star Power</td>
                <td data-testid="talent-profile-starpower">{profile.fame.toFixed(1)}</td>
                <td className="hint">{STAR_POWER_DESCRIPTION}</td>
              </tr>
              <tr>
                <td>Work ethic</td>
                <td colSpan={2}>{profile.workEthicLabel}</td>
              </tr>
              {pay && <tr><td>{pay.label}</td><td colSpan={2}>{pay.value}</td></tr>}
              <tr>
                <td>Status</td>
                <td colSpan={2} data-testid="talent-profile-status">
                  {dates?.workStatus ?? (profile.available
                    ? 'Available'
                    : profile.engagedIn
                      ? profile.assignmentKind === 'script'
                        ? profile.engagedIn
                        : `Engaged on ${profile.engagedIn}`
                      : 'Under contract')}
                </td>
              </tr>
              <tr>
                <td>Temperament</td>
                <td colSpan={2} className="hint">
                  {profile.temperament}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Role proficiencies — OVR per discipline (why "good at X, weak fit for Y" is possible). */}
        <div className="card">
          <div className="ci-label">Role proficiencies</div>
          <table className="data" data-testid="talent-profile-disciplines">
            <tbody>
              {profile.disciplines.map((d) => (
                <tr key={d.discipline} data-testid={`talent-profile-discipline-${d.discipline}`}>
                  <td>
                    {d.label}
                    {d.isPrimary ? ' (primary)' : ''}
                  </td>
                  <td>{d.ovr}</td>
                  <td className="hint">{d.unproven ? (profile.televisionCreditLabel ? 'Unproven in film' : 'Unproven in this role') : d.tier}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Genre strengths (primary discipline). */}
        {primaryGenres.length > 0 && (
          <div className="card">
            <div className="ci-label">Genre strengths</div>
            <table className="data" data-testid="talent-profile-genres">
              <tbody>
                {primaryGenres.map((g) => (
                  <tr key={g.genre}>
                    <td>{g.genre.charAt(0).toUpperCase() + g.genre.slice(1)}</td>
                    <td>{Math.round(g.perceived)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <ActorTrainingHistory courses={trainingCourses} />

        {/* Career history — reuses the SAME CareerImpactCard the Autopsy uses (film mode). */}
        <div className="career-history" data-testid="talent-profile-history">
          <h3>Career history</h3>
          {televisionCredits.map(credit => <article className="card" key={credit.seasonId + ':' + credit.role}>
            <strong>{credit.seriesTitle}</strong> · Television, {credit.workLabel.toLowerCase()}
            <p>{credit.roleLabel} · Delivered week {credit.deliveredWeek}</p>
            {tvPracticeLines(credit.practice).map(line => <p key={line}>{line}</p>)}
            {credit.audience && <details>
              <summary>Who recognized {profile.name} · {campaignDate(credit.audience.week).label}</summary>
              <table className="data"><caption>First broadcast audience survey</caption>
                <thead><tr><th scope="col">Audience</th><th scope="col">Watched</th><th scope="col">Recognized this performer</th></tr></thead>
                <tbody>{credit.audience.segments.map(segment => <tr key={segment.segmentId}>
                  <th scope="row">{segmentLabel(segment.segmentId)}</th><td>{segment.watched}</td><td>{segment.recognized}</td>
                </tr>)}</tbody>
                <tfoot><tr><th scope="row">Total</th>
                  <td>{credit.audience.segments.reduce((sum, segment) => sum + segment.watched, 0)}</td>
                  <td>{credit.audience.segments.reduce((sum, segment) => sum + segment.recognized, 0)}</td>
                </tr></tfoot>
              </table>
            </details>}
          </article>)}
          <NamedCharacterCredits credits={namedParts} />
          {backgroundCredits.map(c => <article className="card" key={c.releaseWeek + ':' + c.filmTitle}>
            <strong>{c.filmTitle}</strong> · Background performer · Released week {c.releaseWeek}
            <p>Acting {c.actingBefore} → {c.actingAfter} · {c.genre} experience {c.genreExperienceBefore.toFixed(1)} → {c.genreExperienceAfter.toFixed(1)} · Star Power {c.starPowerBefore.toFixed(1)} → {c.starPowerAfter.toFixed(1)}</p>
          </article>)}
          {history.length === 0 && !namedParts.length && !backgroundCredits.length && !televisionCredits.length ? (
            <div className="card" data-testid="talent-profile-history-empty">
              <p>No recorded career events yet.</p>
            </div>
          ) : (
            history.map((row) => <CareerImpactCard key={row.eventId} row={row} heading="film" />)
          )}
          {preV5Credits > 0 && (
            <div className="card" data-testid="talent-profile-history-notice">
              <p>
                Detailed progression history begins with SaveFileV5. {preV5Credits} earlier film credit
                {preV5Credits === 1 ? ' is' : 's are'} shown where available, but their career-impact deltas
                were not recorded.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
