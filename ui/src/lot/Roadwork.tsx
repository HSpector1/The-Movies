import { useMemo, useState, type CSSProperties, type MouseEvent } from 'react'
import type { GameState, LotCell, LotRect } from '../../../src/core/types.ts'
import { lotFootpathRects, lotRoadworkQuote, lotWorksiteAccess, propertyOf, staffCommutes, type CommitStaffWalk, type CommitLotRoute, type LotRouteDraft } from '../engine/lotRoadwork.ts'
import { moneyExact } from '../format.ts'
import type { LotWorldBuilding } from './snapshot/StudioLotSnapshot.ts'
import './roadwork.css'

type Review = { state: GameState; draft: LotRouteDraft; quote: ReturnType<typeof lotRoadworkQuote> }
const surfaceLabels = { road: 'Road', path: 'Footpath', clear: 'Clear surface' }
const cellText = (cell: LotCell) => '(' + cell.gx + ', ' + cell.gy + ')'
const accessText = (steps: number | null) => steps === null ? 'No route from the gate' : steps + (steps === 1 ? ' step' : ' steps')
const cellRect = (cell: LotCell): LotRect => ({ x0: cell.gx, y0: cell.gy, x1: cell.gx, y1: cell.gy })

export function Roadwork({ state, buildings, commit, walk, suspended }: {
  state: GameState; buildings: readonly LotWorldBuilding[]; commit: CommitLotRoute; walk?: CommitStaffWalk | undefined; suspended: boolean
}) {
  const property = useMemo(() => propertyOf(state), [state])
  const paths = useMemo(() => lotFootpathRects(state), [state])
  const workplaces = useMemo(() => lotWorksiteAccess(state), [state])
  const staff = useMemo(() => staffCommutes(state), [state])
  const [employeeId, setEmployeeId] = useState('')
  const employee = staff.find(person => person.talentId === employeeId)
  const { width, depth } = property.bounds
  const [surface, setSurface] = useState<LotRouteDraft['surface']>('path')
  const [start, setStart] = useState<LotCell | null>(null)
  const [cursor, setCursor] = useState<LotCell>({ gx: 0, gy: 0 })
  const [workplace, setWorkplace] = useState('')
  const [review, setReview] = useState<Review | null>(null)
  const [message, setMessage] = useState('')
  const selected = workplaces.find(row => row.id === workplace)
  const current = review?.state === state
  const quote = current ? review.quote : null

  function rectStyle(rect: LotRect): CSSProperties {
    return { left: 100 * rect.x0 / width + '%', top: 100 * rect.y0 / depth + '%',
      width: 100 * (rect.x1 - rect.x0 + 1) / width + '%', height: 100 * (rect.y1 - rect.y0 + 1) / depth + '%' }
  }
  function tile(rect: LotRect, kind: string, key: string | number) {
    return <span key={kind + '-' + key} className={'roadwork-' + kind} style={rectStyle(rect)} />
  }
  function begin(cell: LotCell) {
    setStart(cell); setCursor(cell); setReview(null); setMessage('')
  }
  function end(cell: LotCell) {
    if (!start || suspended) return
    const draft = { from: start, to: cell, surface }
    setCursor(cell); setReview({ state, draft, quote: lotRoadworkQuote(state, draft) }); setMessage('')
  }
  function choosePoint(event: MouseEvent<HTMLButtonElement>) {
    if (suspended) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const cell = event.detail === 0 ? cursor : {
      gx: Math.min(width - 1, Math.max(0, Math.floor((event.clientX - bounds.left) * width / bounds.width))),
      gy: Math.min(depth - 1, Math.max(0, Math.floor((event.clientY - bounds.top) * depth / bounds.height))),
    }
    if (!start || review) begin(cell)
    else end(cell)
  }
  function walkEmployee(to: LotCell | null | undefined) {
    if (suspended || !walk || !employee?.current || !to) return
    const result = walk(state, employee.talentId, employee.current, to)
    setMessage(result.ok ? '' : result.error)
  }
  function commitReviewedRoute() {
    if (!review || !current || suspended || review.quote.refusal) return
    const result = commit(review.state, review.draft, review.quote.cost)
    setMessage(result.ok ? surfaceLabels[review.draft.surface] + ' · ' + review.quote.changedCells.length +
      ' cells · ' + moneyExact(review.quote.cost) + ' paid.' : result.error)
    setReview(null)
    if (result.ok) setStart(null)
  }

  return <section className="lot-roadwork" aria-label="Paths and roads">
    <h3>Paths and roads</h3>
    <p>Choose a start and end cell in one row or column. Roads serve vehicles and staff. Footpaths serve staff.</p>
    <fieldset disabled={suspended}>
      <legend>Route surface</legend>
      {(['path', 'road', 'clear'] as const).map(value => <label key={value}>
        <input type="radio" name="lot-route-surface" value={value} checked={surface === value} onChange={() => {
          setSurface(value); setReview(null); setMessage('')
        }} /> {surfaceLabels[value]}
      </label>)}
    </fieldset>
    <label>Show staff access to
      <select aria-label="Show staff access to" value={selected?.id ?? ''} onChange={e => { setWorkplace(e.currentTarget.value); setEmployeeId('') }}>
        <option value="">Choose a worksite</option>
        {workplaces.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
      </select>
    </label>
    {selected && <p>Gate to {selected.label} · {accessText(selected.route ? selected.route.length - 1 : null)}</p>}
    {staff.length > 0 && <label>Follow an employee
      <select value={employee?.talentId ?? ''} onChange={event => { setEmployeeId(event.target.value); setWorkplace(''); setMessage('') }}>
        <option value="">Choose an assigned employee</option>
        {staff.map(person => <option key={person.talentId} value={person.talentId}>{person.name} · {person.job} · {person.facilityLabel}</option>)}
      </select>
    </label>}
    {employee && <section aria-label={employee.name + ' commute'} className="roadwork-commute">
      <strong>{employee.name} · {employee.facilityLabel}</strong>
      <p role="status">{employee.status === 'arrived' ? 'At work' : employee.status === 'blocked' ? 'Route blocked' : 'Walking to work'}
        {employee.current && ' · Current cell ' + cellText(employee.current)}
        {employee.status === 'walking' && ' · ' + (employee.route.length - 1) + ' steps remaining'}
      </p>
      {employee.reason && <p>{employee.reason}</p>}
      {employee.status === 'walking' && walk && <div className="btn-row">
        <button type="button" disabled={suspended} onClick={() => walkEmployee(employee.destination)}>Walk to work</button>
        <button type="button" className="ghost" disabled={suspended} onClick={() => walkEmployee(employee.route[1])}>Take one step</button>
      </div>}
    </section>}
    <button type="button" className="roadwork-map" data-testid="roadwork-map" disabled={suspended}
      aria-label={'Lot route map, north up. Cursor ' + cellText(cursor) + '. Use arrow keys to move, then Enter to set ' + (!start || review ? 'the start.' : 'the end.')}
      style={{ aspectRatio: width + '/' + depth, '--route-x': 100 / width + '%', '--route-y': 100 / depth + '%' } as CSSProperties}
      onClick={choosePoint} onKeyDown={event => {
        const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
        if (!delta) return
        event.preventDefault()
        setCursor(cell => ({ gx: Math.max(0, Math.min(width - 1, cell.gx + delta[0]!)), gy: Math.max(0, Math.min(depth - 1, cell.gy + delta[1]!)) }))
      }}>
      {property.parcels.map(row => tile(row.rect, row.terrain, row.id))}
      {property.roads.map((r,i) => tile(r,'road',i))}
      {paths.map((r,i) => tile(r,'path',i))}
      {buildings.filter(b => b.role !== 'parcel').map(b => tile({ x0: b.origin.gx, y0: b.origin.gy,
        x1: b.origin.gx + b.footprint.width - 1, y1: b.origin.gy + b.footprint.depth - 1 }, 'building', b.id))}
      {selected?.route?.map((cell,i) => tile(cellRect(cell),'access',i))}
      {employee?.route.map((cell, i) => tile(cellRect(cell), 'access', i))}
      {employee?.destination && tile(cellRect(employee.destination), 'destination', 0)}
      {employee?.current && tile(cellRect(employee.current), 'person', 0)}
      {quote?.cells.map((cell,i) => tile(cellRect(cell),quote.refusal ? 'refused' : 'proposed',i))}
      {start && tile(cellRect(start),'start',0)}
      {tile(cellRect(cursor),'cursor',0)}
    </button>
    <div className="roadwork-key" aria-label="Map legend">
      {(['road','path','building','access','proposed'] as const).map((kind,i) => <span key={kind}><i className={'roadwork-' + kind} />{['Road','Footpath','Building','Staff route','Proposed'][i]}</span>)}
    </div>
    <div className="roadwork-coordinates">
      {(['gx','gy'] as const).map((axis,index) => <label key={axis}>Cell {index === 0 ? 'X' : 'Y'}
        <select value={cursor[axis]} onChange={e => setCursor({ ...cursor, [axis]: Number(e.currentTarget.value) })}>
          {Array.from({length: index === 0 ? width : depth}, (_, n) => <option key={n} value={n}>{n}</option>)}
        </select></label>)}
      <button type="button" disabled={suspended} onClick={() => begin(cursor)}>Set start</button>
      <button type="button" disabled={suspended || !start} onClick={() => end(cursor)}>Set end and review</button>
    </div>
    {(start || review) && <p>Start {start ? cellText(start) : '—'}{review && ' · End ' + cellText(review.draft.to)}</p>}
    {review && !current && <p role="status">The studio changed. <button type="button" disabled={suspended} onClick={() => end(review.draft.to)}>Refresh quote</button></p>}
    {quote && <section className="lot-land-review" aria-label="Review route">
      <strong>{surfaceLabels[surface]} · {quote.changedCells.length} changed {quote.changedCells.length === 1 ? 'cell' : 'cells'}</strong>
      <p>Cost {moneyExact(quote.cost)} · Cash after {moneyExact(quote.cashAfter)}</p>
      {quote.accessChanges.length > 0 ? <ul>{quote.accessChanges.map(row => <li key={row.id}>{row.label} · {accessText(row.before)} → {accessText(row.after)}</li>)}</ul>
        : !quote.refusal && <p>Staff access to current worksites is unchanged.</p>}
      {quote.refusal && <p role="alert">{quote.refusal}</p>}
      <button type="button" disabled={suspended || quote.refusal !== null} onClick={commitReviewedRoute}>Confirm route edit</button>
      <button type="button" onClick={() => { setReview(null); setStart(null); setMessage('') }}>Cancel edit</button>
    </section>}
    <p role="status">{message}</p>
  </section>
}
