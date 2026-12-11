import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { GameState, LotRect } from '../../../src/core/types.ts'
import { landOffers, type BuyStudioLand, type LandOffer } from '../engine/land.ts'
import './land-market.css'

const dollars = (value: number) => '$' + value.toLocaleString('en-US', { maximumFractionDigits: 0 })

export function LandMarket({ state, buy, inspect, suspended }: {
  state: GameState; buy: BuyStudioLand; inspect: (parcelId: string) => void; suspended: boolean
}) {
  const offers = landOffers(state)
  const [review, setReview] = useState<{ state: GameState; offer: LandOffer } | null>(null)
  const [message, setMessage] = useState('')
  const selected = review !== null && review.state === state ? review.offer : null
  const opener = useRef<HTMLButtonElement | null>(null)
  const summary = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  function restoreFocus() {
    if (opener.current?.isConnected && !opener.current.disabled) opener.current.focus()
    else summary.current?.focus()
  }
  useEffect(() => {
    if (!review || suspended) return
    if (selected) heading.current?.focus()
    else restoreFocus()
  }, [review, selected, suspended])
  function closeReview() {
    setReview(null)
    restoreFocus()
  }
  const width = Math.max(state.property.bounds.width, ...offers.map(site => site.rect.x1 + 1))
  const depth = Math.max(state.property.bounds.depth, ...offers.map(site => site.rect.y1 + 1))
  function mapRect(rect: LotRect): CSSProperties {
    return { left: 100 * rect.x0 / width + '%', top: 100 * rect.y0 / depth + '%',
      width: 100 * (rect.x1 - rect.x0 + 1) / width + '%', height: 100 * (rect.y1 - rect.y0 + 1) / depth + '%' }
  }
  function choose(site: LandOffer, button: HTMLButtonElement) {
    opener.current = button
    setMessage('')
    if (site.owned) { setReview(null); inspect(site.parcelId) }
    else setReview({ state, offer: site })
  }
  return <details className="lot-land-market" onToggle={e => {
    if (!e.currentTarget.open) { setReview(null); setMessage('') }
  }}>
    <summary ref={summary}>Expand studio land</summary>
    <div className="lot-land-body">
      <div className="lot-land-map" style={{ aspectRatio: width + '/' + depth }} role="group" aria-label="Studio land survey, north up">
        {state.property.parcels.map(parcel => <span key={parcel.id} className={'land-map-' + parcel.terrain} style={mapRect(parcel.rect)} />)}
        {state.property.roads.map((road, i) => <span key={i} className="land-map-road" style={mapRect(road)} />)}
        {offers.map((site, i) => <button key={site.parcelId} type="button" style={mapRect(site.rect)}
          className={site.owned ? 'land-map-owned' : 'land-map-offer'} disabled={suspended}
          aria-label={'Locate ' + site.label} title={site.label} onClick={event => choose(site, event.currentTarget)}>{i + 1}</button>)}
      </div>
      <p>Surveyed land adjoins the lot by road. Shaded ground is owned. Outlined sites are available for expansion.</p>
      <ul>{offers.map((site, i) => <li key={site.parcelId}>
        <strong>{i + 1}. {site.label}</strong>
        <span>{site.width} × {site.depth} · {site.buildableCells} buildable cells · {site.owned ? 'Owned' : dollars(site.price)}</span>
        {!site.owned && !site.canBuy && <span>{site.reason}</span>}
        <button type="button" disabled={suspended || (!site.owned && !site.canBuy)} onClick={event => choose(site, event.currentTarget)}>
          {site.owned ? 'Inspect ' + site.label : 'Review ' + site.label}
        </button>
      </li>)}</ul>
      {selected && <div role="region" aria-label={'Review ' + selected.label} className="lot-land-review"
        onKeyDown={event => {
          if (!suspended && event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            closeReview()
          }
        }}>
        <h3 tabIndex={-1} ref={heading}>{selected.label}</h3>
        <p>{selected.buildableCells} buildable cells and connecting road. Property bounds after purchase: {selected.boundsAfter.width} × {selected.boundsAfter.depth} cells.</p>
        {selected.canBuy ? <>
          <p>Pay {dollars(selected.price)} now. Studio cash goes from {dollars(state.studio.cash)} to {dollars(state.studio.cash - selected.price)}.</p>
          <button type="button" disabled={suspended} onClick={() => {
            const result = buy(state, selected.parcelId, selected.price)
            setMessage(result.ok ? selected.label + ' purchased. Inspect it to place a building.' : result.error)
            closeReview()
          }}>Buy {selected.label} for {dollars(selected.price)}</button>
        </> : <p>{selected.reason}</p>}
        <button type="button" disabled={suspended} onClick={closeReview}>Cancel review</button>
      </div>}
      <p role="status">{review && review.state !== state ? 'The studio changed. Review the current quote.' : message}</p>
    </div>
  </details>
}
