import type { NamedPartCredit } from '../engine/namedParts.ts'

export function NamedCharacterCredits({ credits }: { credits: NamedPartCredit[] }) {
  if (!credits.length) return null
  return <section className="stack" aria-label="Named screenplay credits">
    <h3>Named screenplay credits</h3>
    {credits.map(credit => <article className="card" key={credit.characterId + ':' + credit.productionId}>
      <strong>{credit.characterName}</strong> · {credit.talentName} in <i>{credit.filmTitle}</i>
      <p>Filmed week {credit.workWeek} · Released week {credit.releaseWeek} · Scouted acting {credit.actingBefore} → {credit.actingAfter}</p>
    </article>)}
  </section>
}
