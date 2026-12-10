import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { EpisodeSchedule } from '../components/EpisodeSchedule.tsx'
import { paidEpisodeSeason } from '../../../tests/helpers/episode-season.ts'

it('previews weekly or paired installments, protects adjacent slots and lets the studio discard unfiled edits', () => {
  const state = paidEpisodeSeason()
  const season = state.television!.seasons.at(-1)!
  const file = vi.fn(() => undefined)
  render(<EpisodeSchedule state={state} seasonId={season.seasonId} onFile={file} />)
  fireEvent.click(screen.getByRole('button', { name: 'Schedule six episodes' }))
  expect(screen.getByText(/6 broadcast weeks/)).toBeTruthy()
  const slot = (episode: number) => screen.getByRole('combobox', { name: `Episode ${episode} slot` }) as HTMLSelectElement
  fireEvent.change(slot(2), { target: { value: 'paired' } })
  expect(slot(3).options[1]!.disabled).toBe(true)
  fireEvent.change(slot(5), { target: { value: 'paired' } })
  expect(slot(4).options[1]!.disabled).toBe(true)
  expect(slot(6).options[1]!.disabled).toBe(true)
  expect(screen.getByText(/4 broadcast weeks.*3 weeks after delivery/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel edits' }))
  expect(file).not.toHaveBeenCalled()
  expect(season.episodeSchedule).toBeUndefined()
  fireEvent.click(screen.getByRole('button', { name: 'Schedule six episodes' }))
  expect(slot(2).value).toBe('weekly')
  fireEvent.change(slot(2), { target: { value: 'paired' } })
  fireEvent.click(screen.getByRole('button', { name: 'File episode schedule' }))
  expect(file).toHaveBeenCalledWith(season.seasonId, [2])
})
