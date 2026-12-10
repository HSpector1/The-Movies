// Sample comparably staffed new studios using the same Free Agents eligibility and title rules as the roster.
import { hiringMarketIds } from '../src/core/employment.js'
import { starTitle } from '../src/core/starRecognition.js'
import { newFoundedGame } from '../ui/src/test/founding.ts'

let freeActors = 0
let stars = 0
let marketsWithoutStars = 0
let mostStars = 0
for (let index = 0; index < 100; index++) {
  const state = newFoundedGame('star-title-check-' + index)
  const available = new Set(hiringMarketIds(state))
  const actors = state.talent.filter(person => person.role === 'actor' && available.has(person.id))
  const count = actors.filter(person => starTitle(person.fame)).length
  freeActors += actors.length
  stars += count
  if (count === 0) marketsWithoutStars++
  mostStars = Math.max(mostStars, count)
}
console.log(JSON.stringify({ studios: 100, freeActors, stars, marketsWithoutStars, mostStars }, null, 2))
