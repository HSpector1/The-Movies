// A background fills editable simulation attributes through the same core template as the native client.
import { useState } from 'react'
import {
  crossoverTalentInput, createCustomTalent, type CrossoverBackground, type GameState,
} from '../engine/adapter.ts'

const suggestions: Record<string, CrossoverBackground> = {
  'The Rock': 'wrestling', 'Jim Brown': 'football', 'Hulk Hogan': 'wrestling', 'Stone Cold Steve Austin': 'wrestling',
}
const backgrounds: Record<CrossoverBackground, string> = {
  wrestling: 'Professional wrestling', football: 'Professional football', music: 'Music', stage: 'Stage',
}

export function CrossoverCreator({ state, onCreated, onBack }: {
  state: GameState
  onCreated: (state: GameState, id: string, name: string) => void
  onBack: () => void
}) {
  const [name, setName] = useState('')
  const [background, setBackground] = useState<CrossoverBackground>('wrestling')
  const [age, setAge] = useState('30')
  const [fame, setFame] = useState('65')
  const [error, setError] = useState('')
  return (
    <form className="card stack crossover-creator" aria-label="Create crossover star" onSubmit={(event) => {
      event.preventDefault()
      try {
        const input = crossoverTalentInput(name.trim(), Number(age), background, Number(fame))
        const result = createCustomTalent(state, input)
        if (!result.ok) {
          setError(result.error)
          return
        }
        const priorIds = new Set(state.talent.map((person) => person.id))
        const added = result.next.talent.find((person) => !priorIds.has(person.id))
        if (added) onCreated(result.next, added.id, added.name)
        else setError('The actor could not be added to the market.')
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'The actor could not be added to the market.')
      }
    }}>
      <h2>Create a crossover actor</h2>
      <p className="hint">Choose a name and background, then set the age and star power you want in this campaign.</p>
      <div className="staff-controls">
        <label>Name
          <input autoFocus required maxLength={80} list="crossover-names" value={name} onChange={(event) => {
            setName(event.target.value)
            if (Object.hasOwn(suggestions, event.target.value)) setBackground(suggestions[event.target.value]!)
          }} />
        </label>
        <datalist id="crossover-names">{Object.keys(suggestions).map((star) => <option key={star} value={star} />)}</datalist>
        <label>Background
          <select value={background} onChange={(e) => setBackground(e.target.value as CrossoverBackground)}>
            {Object.entries(backgrounds).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label>Age <input type="number" required min={18} max={70} value={age} onChange={(e) => setAge(e.target.value)} /></label>
        <label>Star power <input type="number" required min={0} max={100} value={fame} onChange={(e) => setFame(e.target.value)} /></label>
      </div>
      {error && <p role="alert" className="errbox">{error}</p>}
      <div className="btn-row">
        <button type="submit" className="primary" disabled={!name.trim()}>Add to free agents</button>
        <button type="button" className="ghost" onClick={onBack}>Cancel</button>
      </div>
    </form>
  )
}
