import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { applyActions, tick } from '../../../src/core/index.ts'
import { shootingWeek, releaseFilm, backgroundProspect } from '../../../tests/helpers/background-film.ts'
import { TalentProfileDrawer } from '../components/TalentProfileDrawer.tsx'
import { BackgroundCasting } from '../components/BackgroundCasting.tsx'
import { commitBackgroundCall, filmRecordView, productionBoard, runProductionCommand, talentProfile } from '../engine/adapter.ts'
import { FilmRecord } from './FilmRecord.tsx'

describe('background casting on a named film', () => {
  it('reviews without spending, books, and refunds only after explicit withdrawal', () => {
    const { s, film } = shootingWeek()
    function Harness() {
      const [state,setState] = useState(s)
      return <><output aria-label="cash">{state.studio.cash}</output><BackgroundCasting state={state} productionId={film} commit={(before,action) => {
        const outcome = commitBackgroundCall(before,action)
        if (outcome.ok) setState(outcome.next)
        return outcome
      }} /></>
    }
    render(<Harness />)
    fireEvent.change(screen.getByRole('combobox'),{ target:{value:backgroundProspect} })
    fireEvent.click(screen.getByRole('button',{ name:'Review day call' }))
    expect(screen.getByLabelText('cash')).toHaveTextContent(String(s.studio.cash))
    expect(screen.getByLabelText('Background call review')).toHaveTextContent(s.concepts[0]!.title)
    fireEvent.click(screen.getByRole('button',{name:'Book day call'}))
    expect(screen.getByLabelText('cash')).toHaveTextContent(String(s.studio.cash-250))
    fireEvent.click(screen.getByRole('button',{name:'Review withdrawal'}))
    fireEvent.click(screen.getByRole('button',{name:'Withdraw and refund'}))
    expect(screen.getByLabelText('cash')).toHaveTextContent(String(s.studio.cash))
    expect(screen.getByText(/day fee refunded/)).toBeVisible()
  })

  it('schedules a managed take through the ordinary production commands, then grants acting experience at the film’s release', () => {
    const {s,film} = shootingWeek(true)
    let state = s
    for (let i = 0; i < 12; i++) {
      const card = productionBoard(state).cards.find(c => c.productionId === film)!
      if (card.shootingTaskStatus === 'scheduled') break
      if (!card.command) { state = tick(state); continue }
      const result = runProductionCommand(state,card.command)
      if (!result.ok) throw new Error(result.error)
      state = result.next
    }
    expect(productionBoard(state).cards[0]?.shootingTaskStatus).toBe('scheduled')
    const booked = commitBackgroundCall(state,{kind:'bookBackgroundActor',productionId:film,talentId:backgroundProspect})
    if (!booked.ok) throw new Error(booked.error)
    const worked = tick(booked.next)
    expect(worked.backgroundCalls![0]).toMatchObject({status:'performed',credit:null})
    const published = releaseFilm(worked,film)
    expect(published.backgroundCalls![0]!.credit?.filmTitle).toBe(s.concepts[0]!.title)
  })

  it('shows the earned credit on the performer’s profile and in the released film’s credits', () => {
    const {s, film} = shootingWeek()
    const state = releaseFilm(tick(applyActions(s,[{kind:'bookBackgroundActor',productionId:film,talentId:backgroundProspect}])),film)
    const performer = talentProfile(state,backgroundProspect)!
    const call = state.backgroundCalls![0]!
    const { unmount } = render(<TalentProfileDrawer profile={performer} history={[]} preV5Credits={0} onClose={() => {}} backgroundCredits={[call.credit!]} />)
    expect(screen.getByTestId('talent-profile-history')).toHaveTextContent(call.credit!.filmTitle)
    expect(screen.getByTestId('talent-profile-history')).toHaveTextContent('Background performer')
    expect(screen.queryByText('No recorded career events yet.')).toBeNull()
    unmount()
    const picture = state.studio.releasedFilms[0]!
    const view = filmRecordView(state,picture)
    render(<FilmRecord view={view!} onBack={() => {}} onOpenProfile={() => {}} backgroundPerformers={[{id:performer.id,name:performer.name,week:call.week}]} />)
    expect(screen.getByRole('button', {name:performer.name})).toBeVisible()
    expect(screen.getByText(/Background performer/)).toHaveTextContent('Filmed week ' + call.week)
  })
})
