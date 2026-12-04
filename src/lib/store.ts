import { useSyncExternalStore } from 'react'
import type { Concept, State } from '../types'
import { buildSeedConcepts, buildSeedVideos } from '../data/seed'

const KEY = 'supro_hub_v1'
const VERSION = 1

export const DEFAULT_SETTINGS: State['settings'] = {
  playerName: '',
  mainChampion: 'Vladimir',
  role: 'MID',
  rank: '',
  goal: '',
  maxActive: 2,
  repsToMaster: 5,
  sessionMaxGames: 5,
  lossStreakBreak: 2,
}

function fresh(): State {
  return {
    version: VERSION,
    concepts: buildSeedConcepts(),
    games: [],
    matchups: [],
    videos: buildSeedVideos(),
    settings: { ...DEFAULT_SETTINGS },
    dailyFocus: { date: '', text: '' },
    preGameDone: { date: '', ids: [] },
  }
}

function migrate(raw: Partial<State>): State {
  const base = fresh()
  const s: State = { ...base, ...raw, settings: { ...DEFAULT_SETTINGS, ...(raw.settings || {}) } }
  // add any new seed concepts/videos shipped in later versions
  const known = new Set(s.concepts.map((c) => c.id))
  s.concepts = [...s.concepts, ...base.concepts.filter((c) => !known.has(c.id))]
  const knownV = new Set(s.videos.map((v) => v.id))
  s.videos = [...s.videos, ...base.videos.filter((v) => !knownV.has(v.id))]
  return s
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return migrate(JSON.parse(raw))
  } catch {
    /* fall through */
  }
  return fresh()
}

let state: State = load()
const listeners = new Set<() => void>()

export function getState() {
  return state
}

export function setState(next: State) {
  state = next
  localStorage.setItem(KEY, JSON.stringify(state))
  listeners.forEach((l) => l())
}

export function update(fn: (draft: State) => void) {
  const draft = structuredClone(state)
  fn(draft)
  setState(draft)
}

export function updateConcept(id: string, fn: (c: Concept) => void) {
  update((s) => {
    const c = s.concepts.find((x) => x.id === id)
    if (c) fn(c)
  })
}

export function useStore() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

export function exportBackup() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `supro-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(a.href)
}

export function importBackup(text: string) {
  const parsed = JSON.parse(text)
  if (!parsed || !Array.isArray(parsed.concepts)) throw new Error('Archivo no válido')
  setState(migrate(parsed))
}

export function resetAll() {
  setState(fresh())
}
