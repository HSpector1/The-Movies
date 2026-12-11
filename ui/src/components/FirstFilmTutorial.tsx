import { createContext, useContext, type ReactNode } from 'react'
import type { FirstFilmJourneyView } from '../lot/snapshot/firstFilmJourney.ts'

export const FirstFilmTutorial = createContext<{
  enabled: boolean
  setEnabled: (enabled: boolean) => void
  firstReleaseId: string | null
  openingWeek?: boolean
} | null>(null)

/** The preference controls coaching. Only the studio's actual releases can finish the tutorial. */
export function TutorialToggle({ disabled = false }: { disabled?: boolean }) {
  const tutorial = useContext(FirstFilmTutorial)
  if (!tutorial || tutorial.firstReleaseId !== null) return null
  return <button type="button" className="tutorial-toggle" disabled={disabled} aria-pressed={tutorial.enabled}
    onClick={() => tutorial.setEnabled(!tutorial.enabled)}>
    {tutorial.enabled ? 'Hide first-film tutorial' : 'Show first-film tutorial'}
  </button>
}

export function TutorialLesson({ title, children }: { title: string; children: ReactNode }) {
  const tutorial = useContext(FirstFilmTutorial)
  if (!tutorial?.enabled || tutorial.firstReleaseId !== null) return null
  return <aside aria-label="First-film tutorial" className="first-film-lesson">
    <strong>{title}</strong>{children}
  </aside>
}

export function TutorialRelease({ productionId }: { productionId: string }) {
  const tutorial = useContext(FirstFilmTutorial)
  if (!tutorial?.enabled || productionId !== tutorial.firstReleaseId) return null
  return <p role="status" className="first-film-lesson" data-testid="first-film-tutorial-complete">
    <strong>First-film tutorial complete</strong> Your picture is in theaters. Its opening and critical reception are now on the studio’s record.
  </p>
}

export function LotTutorialLesson({ view, onOpenSetShop, disabled }: {
  view: FirstFilmJourneyView; onOpenSetShop?: (() => void) | undefined; disabled?: boolean
}) {
  const tutorial = useContext(FirstFilmTutorial)
  if (onOpenSetShop) return <TutorialLesson title="Prepare a usable set">
    <p>Open the Scenery Shop under Studio Development. Repair a worn set or commission one on a free stage, then advance the week when a suitable set is ready.</p>
    <button type="button" disabled={disabled} onClick={onOpenSetShop}>Open the Scenery Shop</button>
  </TutorialLesson>
  if (view.beat === 'released') return tutorial?.openingWeek && view.productionId ? <TutorialRelease productionId={view.productionId} /> : null
  if (view.blocked && !view.next) return <TutorialLesson title="Resolve the blocker">
    <p>Check the reason above. For a missing role, open the studio roster, browse free agents and review a contract. If a room is occupied, check when its current project finishes.</p>
  </TutorialLesson>
  const waiting = view.next?.kind === 'advance-week'
  let instruction: string
  switch (view.beat) {
    case 'no-capacity':
      instruction = waiting ? 'Use Advance week until the office opens. Then commission your screenplay.' :
        'Open the Build catalogue, select the Development & Casting Office and place it on an available site. Construction progresses as you advance weeks.'
      break
    case 'no-picture':
      instruction = 'Open Development below, then choose Commission a screenplay. Pick a premise and an available writer.'
      break
    case 'screenplay-writing':
      instruction = 'Use Advance week on the studio bar until the draft is ready. You can return to the lot while your writer works.'
      break
    case 'screenplay-review':
      instruction = 'Open the screenplay review. Accept the draft to cast it, or request a rewrite and give the writer more time.'
      break
    case 'screenplay-ready':
      instruction = view.next?.kind === 'plan-auditions' ?
        'Open Casting and choose Plan auditions. Pick available performers for the test slate and confirm the camera tests.' :
        'Open Casting to review this script’s available next step. A film package needs a director, three different actors and a craft lead.'
      break
    case 'auditions-running':
      instruction = 'Advance the week until the screen tests return. Then review the results at Casting.'
      break
    case 'auditions-ready':
    case 'auditions-reviewed':
      instruction = 'Read the performances in Casting. Open the package to choose your director, lead, antagonist, supporting actor and craft lead.'
      break
    case 'greenlit':
    case 'pre-production':
    case 'rehearsal':
    case 'load-in':
    case 'shooting':
      instruction = view.next?.kind === 'resolve-production' ?
        'Open the production decision below. Use the named action for this picture, then check its next step before advancing time.' :
        'Advance the week while the company works. If a stage, scenery move or take needs your decision, Picture Journey will point to it.'
      break
    case 'post-production':
      instruction = waiting ? 'Advance the week while your picture waits for a Post slot or finishes editing. Watch for Release Ready.' :
        'Open Production & Post and resolve the editing decision for this picture.'
      break
    case 'release-ready':
      instruction = waiting ? 'The release is booked. Advance the week and open the release results to see how your first picture performed.' :
        'Use the release button below to open the Dashboard. Review the named picture, confirm the release commitment and advance the week to open in theaters.'
      break
  }
  return <TutorialLesson title="First-film tutorial"><p>{instruction}</p></TutorialLesson>
}
