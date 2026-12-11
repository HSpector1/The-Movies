import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { industryManagedStudio } from '../../../tests/helpers/p16-fixtures.ts'
import { landOffers } from '../engine/land.ts'
import { LandMarket } from './LandMarket.tsx'

afterEach(cleanup)

it('opens the named land quote from map or list and returns the keyboard to its origin after cancel or purchase', async () => {
  const state = industryManagedStudio('land-keyboard-review', {})
  const east = landOffers(state)[0]!
  const buy = vi.fn(() => ({ ok: true as const, next: state }))
  const user = userEvent.setup()
  const ui = render(<LandMarket state={state} buy={buy} inspect={vi.fn()} suspended={false} />)
  await user.click(screen.getByText('Expand studio land'))
  const map = screen.getByRole('button', { name: 'Locate ' + east.label })
  map.focus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('heading', { name: east.label })).toHaveFocus()
  await user.keyboard('{Escape}')
  expect(map).toHaveFocus()
  expect(screen.queryByRole('region', { name: 'Review ' + east.label })).toBeNull()
  expect(buy).not.toHaveBeenCalled()

  const listed = screen.getByRole('button', { name: 'Review ' + east.label })
  listed.focus()
  await user.keyboard('{Enter}{Tab}')
  expect(screen.getByRole('button', { name: new RegExp('^Buy ' + east.label) })).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(buy.mock.calls).toEqual([[state, east.parcelId, east.price]])
  expect(listed).toHaveFocus()
  expect(screen.getByRole('status')).toHaveTextContent(east.label + ' purchased')

  await user.keyboard('{Enter}')
  ui.rerender(<LandMarket state={{ ...state }} buy={buy} inspect={vi.fn()} suspended={false} />)
  expect(listed).toHaveFocus()
  expect(screen.getByRole('status')).toHaveTextContent('Review the current quote')
  expect(screen.queryByRole('button', { name: /^Buy / })).toBeNull()
})
