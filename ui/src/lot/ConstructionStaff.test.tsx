import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { applyActions } from '../../../src/core/actions.ts'
import { tick } from '../../../src/core/tick.ts'
import { industryManagedStudio } from '../../../tests/helpers/p16-fixtures.ts'
import { ConstructionStaff } from './ConstructionStaff.tsx'
import { commitConstructionStaff } from '../engine/adapter.ts'

describe('construction staff at a selected building', () => {
  it('opens Free Agents when the lot has no Builder and confirms a quoted assignment or return', () => {
    const vacant = applyActions(industryManagedStudio('construction-staff-ui', {}), [{ kind: 'startDevelopmentCastingAnnex' }])
    const navigate = vi.fn()
    const { unmount } = render(<ConstructionStaff state={vacant} placementId={1} onCommit={commitConstructionStaff} onHire={navigate} disabled={false}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Find a Builder in Free Agents' }))
    expect(navigate).toHaveBeenCalledOnce()
    unmount()
    const staffed = applyActions(vacant, [{ kind: 'signContract', talentId: 'lot-builder-01', termWeeks: 52 }])
    function Site() {
      const [state, setState] = useState(staffed)
      return <><button onClick={() => setState(tick(state))}>Advance</button>
        <ConstructionStaff state={state} placementId={1} onHire={navigate} disabled={false} onCommit={(before, action) => {
          const result = commitConstructionStaff(before, action)
          if (result.ok) setState(result.next)
          return result
        }}/></>
    }
    render(<Site/>)
    fireEvent.click(screen.getByRole('button', { name: /opens week 7/ }))
    expect(screen.getByText(/extra charge today \$0/i)).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Advance' }))
    expect(screen.queryByRole('button', { name: 'Confirm Builder assignment' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /opens week 7/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Builder assignment' }))
    expect(screen.getByText(/Opening is due in week 7/)).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Advance' }))
    fireEvent.click(screen.getByRole('button', { name: 'Review return to set repairs' }))
    expect(screen.getByText(/Opening moves to week 12/)).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm return to set repairs' }))
    expect(screen.getByText(/Ordinary crew opens in week 12/)).toBeVisible()
  })
})
