import { campaignDate } from '../engine/adapter.ts'
import type { careerDates } from '../engine/careerDates.ts'

export function CareerDates({ record, age }: { record: NonNullable<ReturnType<typeof careerDates>>; age: number }) {
  const { lifecycle, career, events, extension, formerEmployer } = record
  const status = career.status === 'retired' ? 'Retired from the industry' : lifecycle.status === 'announced' ? 'Retirement announced' :
    lifecycle.status === 'finishing_commitments' ? 'Finishing commitments' : lifecycle.status === 'retired' ? 'Retired from profession' : ''
  return <details className="card" data-testid="profile-career-dates">
    <summary>Career dates · Age {Math.floor(age)}{status && ' · ' + status}</summary>
    <p>{lifecycle.planningLine}</p>
    {events.length > 0 && <ol aria-label="Recorded career events">{events.map(({ week, label }) =>
      <li key={week + label}><strong>{campaignDate(week).label}</strong> · {label}</li>)}</ol>}
    {lifecycle.status === 'announced' && <p>Recorded retirement boundary · {lifecycle.effectiveLabel}. Existing work can finish afterward.</p>}
    {lifecycle.status === 'finishing_commitments' && <p>{lifecycle.line}</p>}
    {lifecycle.extensionUsed && lifecycle.extendedFromWeek !== null && <p>Final contract extension moved the boundary from {campaignDate(lifecycle.extendedFromWeek).label} to {lifecycle.effectiveLabel}.</p>}
    {extension?.viewerCanOffer && <p>Your studio can propose one final contract for {extension.requiredTermWeeks} weeks, from {campaignDate(extension.startWeek).label} until {campaignDate(extension.endWeekExclusive).label}.</p>}
    {(career.status === 'pendingReconciliation' || career.status === 'awaitingTransition') && <p>{career.line}</p>}
    {record.latestFilm && <p>{record.latestFilm}</p>}
    {formerEmployer && <p>Last recorded employer · {formerEmployer}</p>}
    {career.recordingNotice && <p className="hint">{career.recordingNotice}</p>}
  </details>
}
