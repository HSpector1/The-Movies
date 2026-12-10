import { useEffect, useMemo, useRef, useState } from 'react'
import { campaignDate, type GameState } from '../engine/adapter.ts'
import { confirmLaboratoryDecision, readLaboratory, type LaboratoryDecision } from '../engine/laboratory.ts'
import { moneyExact } from '../format.ts'
import { TechnologyHistory } from '../components/TechnologyHistory.tsx'

const groups = ['Staff and equipment', 'Research', 'Adoption and films'] as const
type DecisionGroup = typeof groups[number]

function groupFor({ action }: LaboratoryDecision): DecisionGroup {
  switch (action.kind) {
    case 'recruitScientist':
    case 'installAcousticInstruments':
    case 'assignResearchScientist':
    case 'releaseResearchSeat':
      return 'Staff and equipment'
    case 'queuePhysicalPlan':
      return action.work.kind === 'installation' && ['acoustic-instruments', 'electrical-control-instruments'].includes(action.work.blueprintId)
        ? 'Staff and equipment' : 'Adoption and films'
    case 'setResearchBudget':
    case 'beginResearch':
    case 'pauseResearch':
    case 'resumeResearch':
    case 'cancelResearch':
      return 'Research'
    default:
      return 'Adoption and films'
  }
}

export function Laboratory({ state, buildingId, onChange, onBack }: {
  state: GameState
  buildingId: string
  onChange: (state: GameState) => void
  onBack: () => void
}) {
  const board = useMemo(() => readLaboratory(state, buildingId), [state, buildingId])
  const [group, setGroup] = useState<DecisionGroup>('Staff and equipment')
  const [review, setReview] = useState<{ id: string; state: GameState } | null>(null)
  const [receipt, setReceipt] = useState('')
  const [error, setError] = useState('')
  const reviewHeading = useRef<HTMLHeadingElement>(null)
  const choiceButtons = useRef(new Map<string, HTMLButtonElement>())
  const decisionHeading = useRef<HTMLHeadingElement>(null)
  const choice = review && board?.choices.find(row => row.id === review.id)
  const current = review && review.state === state && choice
  useEffect(() => {
    if (review) reviewHeading.current?.focus()
  }, [review])

  function closeReview() {
    setReview(null)
    if (review) (choiceButtons.current.get(review.id) ?? decisionHeading.current)?.focus()
  }

  function commitDecision() {
    if (!review || !current) return
    const result = confirmLaboratoryDecision(state, buildingId, review.id)
    if (!result.ok) { setError(result.error); return }
    setReceipt(current.label + ' — confirmed.')
    setError('')
    setReview(null)
    onChange(result.next)
    decisionHeading.current?.focus()
  }

  const lab = board?.laboratory
  return (
    <main className="app-shell stack" data-testid="laboratory-screen">
      <header className="topbar">
        <div><h1>{lab?.title ?? 'Research Laboratory'}</h1>{lab && <span>{lab.statusLabel}</span>}</div>
        <div className="btn-row"><span>{campaignDate(state.market.tick).label} · Cash {moneyExact(state.studio.cash)}</span><button onClick={onBack}>Back to lot</button></div>
      </header>
      {!lab || !board ? <p>This laboratory is no longer available.</p> : <>
        <section className="grid grid-2">
          <div className="card stack">
            <h2>Scientists</h2><p>{lab.scientistLabel}</p><p>{lab.seatLabel}</p>
          </div>
          <div className="card stack">
            <h2>Research progress</h2>
            {lab.projects.length === 0 ? <><p>{lab.progressLabel}</p><p>{lab.estimateLabel}</p></> :
              lab.projects.map(project => <div key={project.projectId} className="stack">
                <h3>{project.technologyLabel}</h3><progress aria-label={project.technologyLabel + ' progress'} value={project.verifiedWork} max={project.work} />
                <p>{project.progressLabel}</p><p>{project.bottleneckLabel}</p><p>{project.estimateLabel}</p>
                <p>{moneyExact(project.weekly.usable)}/week usable · {moneyExact(project.budgetPerWeek)}/week ceiling</p>
              </div>)}
          </div>
        </section>
        <details className="card stack">
          <summary>Research requirements and commercial release dates</summary>
          {lab.forecast.map(row => <article key={row.technologyId} aria-label={row.name} className="fact-block">
            <h3>{row.name}</h3>
            {row.researchRequirementsLabel.split('\n').map(line => <p key={line}>{line}</p>)}
            <p>{row.kind === 'exact' ? `Commercial release · ${row.exactLabel}` :
              `Expected commercial window · ${row.windowFromLabel} – ${row.windowToLabel}`}</p>
          </article>)}
        </details>
        <TechnologyHistory state={state} />
        <section className="card stack">
          <h2 ref={decisionHeading} tabIndex={-1}>Laboratory decisions</h2>
          <div className="btn-row" aria-label="Decision categories">
            {groups.map(label => <button type="button" key={label} aria-pressed={group === label}
              className={group === label ? 'accent' : 'ghost'} onClick={() => { setGroup(label); setReview(null); setError('') }}>{label}</button>)}
          </div>
          {error && <p role="alert" className="errbox">{error}</p>}
          <div role="status">{receipt}</div>
          {review && <section aria-label="Review decision" className="fact-block stack">
            <h3 tabIndex={-1} ref={reviewHeading}>{current ? current.label : 'Decision changed'}</h3>
            {current ? <>
              <p>{current.detail}</p>
              {current.quote?.components.map((line, i) => <div key={i}>{line.label} · {moneyExact(line.cost)}</div>)}
              {current.quote?.total !== undefined && <strong>Total {moneyExact(current.quote.total)}</strong>}
              {current.quote?.refund !== undefined && <strong>Refund {moneyExact(current.quote.refund)}</strong>}
              <button className="primary" onClick={commitDecision} disabled={!current.enabled}>Confirm decision</button>
            </> : <p>The campaign changed. Review the current decision and its terms.</p>}
            <button onClick={closeReview}>Back to decisions</button>
          </section>}
          {board.choices.filter(row => groupFor(row) === group).map(row => <div key={row.id} className="fact-block stack">
            <button ref={element => { if (element) choiceButtons.current.set(row.id, element); else choiceButtons.current.delete(row.id) }}
              disabled={!row.enabled} onClick={() => { setReview({ id: row.id, state }); setError(''); setReceipt('') }}>
              {row.label}
            </button>
            {row.disabledReason && <span className="hint">{row.disabledReason}</span>}
          </div>)}
          {!board.choices.some(row => groupFor(row) === group) && <p>No decisions available. {group === 'Research' ? 'Assign a Scientist to a research project first.' : ''}</p>}
        </section>
        <details className="card stack"><summary>Invention, installation and commercial access</summary>
          <p>{lab.budgetLabel}</p>
          <p>{lab.provenanceLabel}</p><p>{lab.commercialLabel}</p><p>{lab.installationLabel}</p>
        </details>
      </>}
    </main>
  )
}
