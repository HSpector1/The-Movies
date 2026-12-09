import type { Talent } from './types.js'

export const STAFF_JOB_TITLES = ['Actor', 'Director', 'Writer', 'Crew', 'Cleaner', 'Builder', 'Scientist'] as const
export type StaffJobTitle = typeof STAFF_JOB_TITLES[number]

const professionTitles = {
  actor: 'Actor', director: 'Director', writer: 'Writer', craft: 'Crew', scientist: 'Scientist',
} as const

export type SupportJob = 'Cleaner' | 'Builder'
type StaffIdentity = Pick<Talent, 'id'> & Partial<Pick<Talent, 'role' | 'authored'>>

// Namespaces minted by the existing simulation are t-* and person-*. Dedicated lot IDs let
// a trade survive the Save51 round trip without changing older people's craft profession.
export function supportJob(person: StaffIdentity): SupportJob | undefined {
  if (person.authored || (person.role !== undefined && person.role !== 'craft')) return undefined
  const match = /^lot-(cleaner|builder)-(?:0[1-9]|[1-9][0-9]+)$/.exec(person.id)
  return match ? (match[1] === 'cleaner' ? 'Cleaner' : 'Builder') : undefined
}

export function isStudioSupportStaff(person: StaffIdentity): boolean {
  return supportJob(person) !== undefined
}

export function staffJobTitle(person: Pick<Talent, 'id' | 'role'>): StaffJobTitle {
  return supportJob(person) ?? professionTitles[person.role]
}
