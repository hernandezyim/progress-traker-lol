import type { Concept, State } from '../types'
import { addDays, todayIso } from './util'
import { update } from './store'

/** Days until the next review after each successful review of a mastered concept. */
export const REVIEW_INTERVALS = [3, 7, 21, 45, 90]

export const STATUS_LABEL = { nuevo: 'Por aprender', practicando: 'Practicando', dominado: 'Dominado' } as const

export const activeConcepts = (s: State) => s.concepts.filter((c) => c.status === 'practicando')

export const dueReviews = (s: State) => {
  const today = todayIso()
  return s.concepts.filter((c) => c.status === 'dominado' && c.nextReview && c.nextReview <= today)
}

/** Next concepts to learn: relearns first, then starred, then lower level, then seed order. */
export function suggestions(s: State, n = 3): Concept[] {
  const main = s.settings.mainChampion
  return s.concepts
    .filter((c) => c.status === 'nuevo')
    .map((c, i) => ({ c, i }))
    .sort((a, b) => {
      const score = (c: Concept) =>
        (c.relearn ? -100 : 0) + (c.starred ? -50 : 0) + c.level * 10 + (c.category === main ? -2 : 0)
      return score(a.c) - score(b.c) || a.i - b.i
    })
    .slice(0, n)
    .map((x) => x.c)
}

export function canStart(s: State) {
  return activeConcepts(s).length < s.settings.maxActive
}

export function startConcept(id: string) {
  update((s) => {
    if (activeConcepts(s).length >= s.settings.maxActive) return
    const c = s.concepts.find((x) => x.id === id)
    if (!c) return
    c.status = 'practicando'
    c.startedAt = todayIso()
  })
}

export function pauseConcept(id: string) {
  update((s) => {
    const c = s.concepts.find((x) => x.id === id)
    if (c) c.status = 'nuevo'
  })
}

export function masterConcept(id: string) {
  update((s) => {
    const c = s.concepts.find((x) => x.id === id)
    if (!c) return
    c.status = 'dominado'
    c.masteredAt = todayIso()
    c.reviewStage = 0
    c.relearn = false
    c.nextReview = addDays(todayIso(), REVIEW_INTERVALS[0])
  })
}

export function reviewConcept(id: string, remembered: boolean) {
  update((s) => {
    const c = s.concepts.find((x) => x.id === id)
    if (!c) return
    if (remembered) {
      c.reviewStage = Math.min(c.reviewStage + 1, REVIEW_INTERVALS.length - 1)
      c.nextReview = addDays(todayIso(), REVIEW_INTERVALS[c.reviewStage])
    } else {
      c.status = 'nuevo'
      c.relearn = true
      c.reps = 0
      c.nextReview = undefined
    }
  })
}

export function readyToMaster(c: Concept, repsToMaster: number) {
  return c.status === 'practicando' && c.reps >= repsToMaster
}
