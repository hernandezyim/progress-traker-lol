import { useSyncExternalStore } from 'react'
import type { User } from 'firebase/auth'
import { collection, doc, getDoc, onSnapshot, writeBatch } from 'firebase/firestore'
import type { Concept, State } from '../types'
import { buildSeedConcepts, buildSeedVideos } from '../data/seed'
import { db, onUser } from './firebase'

const LEGACY_KEY = 'supro_hub_v1'
const VERSION = 2
const COLLS = ['concepts', 'games', 'matchups', 'videos'] as const
type Coll = (typeof COLLS)[number]
type Meta = Pick<State, 'settings' | 'dailyFocus' | 'preGameDone' | 'version'>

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
    concepts: buildSeedConcepts().map((c, i) => ({ ...c, pos: i })),
    games: [],
    matchups: [],
    videos: buildSeedVideos().map((v, i) => ({ ...v, order: 1000 + i })),
    settings: { ...DEFAULT_SETTINGS },
    dailyFocus: { date: '', text: '' },
    preGameDone: { date: '', ids: [] },
  }
}

/** Fill in defaults and any seed items that are missing. */
function migrate(raw: Partial<State>): State {
  const base = fresh()
  const s: State = { ...base, ...raw, version: VERSION, settings: { ...DEFAULT_SETTINGS, ...(raw.settings || {}) } }
  const known = new Set(s.concepts.map((c) => c.id))
  s.concepts = [...s.concepts, ...base.concepts.filter((c) => !known.has(c.id))]
  s.concepts.forEach((c, i) => { if (c.pos == null) c.pos = i })
  const knownV = new Set(s.videos.map((v) => v.id))
  s.videos = [...s.videos, ...base.videos.filter((v) => !knownV.has(v.id))]
  s.videos.forEach((v, i) => { if (v.order == null) v.order = 1000 + i })
  return s
}

// ---------------- session ----------------
type Session = { status: 'loading' | 'out' | 'in'; user: User | null; error?: string }
let session: Session = { status: 'loading', user: null }
let state: State | null = null
let uid: string | null = null
let unsubs: (() => void)[] = []
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

const sorters: Record<Coll, (a: never, b: never) => number> = {
  concepts: (a: Concept, b: Concept) => (a.pos ?? 0) - (b.pos ?? 0),
  games: (a: State['games'][number], b: State['games'][number]) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  matchups: (a: State['matchups'][number], b: State['matchups'][number]) => a.enemy.localeCompare(b.enemy),
  videos: (a: State['videos'][number], b: State['videos'][number]) => (a.order ?? 0) - (b.order ?? 0),
}

function detach() {
  unsubs.forEach((u) => u())
  unsubs = []
  state = null
  uid = null
}

async function attach(user: User) {
  detach()
  uid = user.uid
  session = { status: 'loading', user }
  emit()
  try {
    const metaRef = doc(db, 'users', uid, 'meta', 'state')
    const metaSnap = await getDoc(metaRef)
    if (!metaSnap.exists()) {
      // First login: bring over data from the old browser-only version, or start from the seed.
      let initial = fresh()
      const legacy = localStorage.getItem(LEGACY_KEY)
      if (legacy) {
        try { initial = migrate(JSON.parse(legacy)) } catch { /* ignore */ }
      }
      initial.settings.playerName ||= (user.displayName || '').split(' ')[0]
      await persist(null, initial)
      if (legacy) localStorage.setItem(LEGACY_KEY + '_migrated', new Date().toISOString())
    }

    const partial: Partial<State> = {}
    let pending = COLLS.length + 1
    const ready = () => {
      if (pending > 0) return
      state = migrateLoaded(partial as State)
      session = { status: 'in', user }
      emit()
    }
    unsubs.push(
      onSnapshot(metaRef, (snap) => {
        const m = (snap.data() || {}) as Partial<Meta>
        Object.assign(partial, { version: VERSION, settings: { ...DEFAULT_SETTINGS, ...m.settings }, dailyFocus: m.dailyFocus || { date: '', text: '' }, preGameDone: m.preGameDone || { date: '', ids: [] } })
        if (state) { state = { ...state, ...partial }; emit() } else { pending--; ready() }
      }),
    )
    for (const c of COLLS) {
      let first = true
      unsubs.push(
        onSnapshot(collection(db, 'users', uid, c), (snap) => {
          const items = snap.docs.map((d) => d.data()).sort(sorters[c] as (a: unknown, b: unknown) => number)
          ;(partial as Record<string, unknown>)[c] = items
          if (state) { state = { ...state, [c]: items }; emit() }
          if (first) { first = false; pending--; ready() }
        }),
      )
    }
  } catch (e) {
    session = { status: 'in', user, error: (e as Error).message }
    emit()
  }
}

/** Add seed items introduced after the user's first login. */
function migrateLoaded(s: State): State {
  const m = migrate(s)
  const added = m.concepts.length !== s.concepts.length || m.videos.length !== s.videos.length
  if (added) void persist(s, m)
  return m
}

onUser((u) => {
  if (u) void attach(u)
  else {
    detach()
    session = { status: 'out', user: null }
    emit()
  }
})

// ---------------- persistence ----------------
async function persist(prev: State | null, next: State) {
  if (!uid) return
  const ops: ((b: ReturnType<typeof writeBatch>) => void)[] = []
  for (const c of COLLS) {
    const before = new Map((prev?.[c] || []).map((x: { id: string }) => [x.id, JSON.stringify(x)]))
    const after = new Set<string>()
    for (const item of next[c] as { id: string }[]) {
      after.add(item.id)
      if (before.get(item.id) !== JSON.stringify(item)) {
        const ref = doc(db, 'users', uid, c, item.id)
        ops.push((b) => b.set(ref, item))
      }
    }
    for (const id of before.keys()) {
      if (!after.has(id)) {
        const ref = doc(db, 'users', uid, c, id)
        ops.push((b) => b.delete(ref))
      }
    }
  }
  const meta = (s: State | null): string | null =>
    s ? JSON.stringify({ settings: s.settings, dailyFocus: s.dailyFocus, preGameDone: s.preGameDone }) : null
  if (meta(prev) !== meta(next)) {
    const ref = doc(db, 'users', uid, 'meta', 'state')
    ops.push((b) => b.set(ref, { version: VERSION, settings: next.settings, dailyFocus: next.dailyFocus, preGameDone: next.preGameDone }))
  }
  for (let i = 0; i < ops.length; i += 450) {
    const batch = writeBatch(db)
    ops.slice(i, i + 450).forEach((op) => op(batch))
    await batch.commit()
  }
}

// ---------------- public API ----------------
export function getState() {
  return state!
}

export function update(fn: (draft: State) => void) {
  if (!state) return
  const prev = state
  const draft = structuredClone(state)
  fn(draft)
  let n = 0
  draft.concepts.forEach((c) => { if (c.pos == null) c.pos = -(Date.now() + n++) })
  draft.videos.forEach((v) => { if (v.order == null) v.order = -(Date.now() + n++) })
  state = draft
  emit()
  persist(prev, draft).catch((e) => {
    console.error(e)
    alert('No se pudo guardar en la nube: ' + (e as Error).message)
  })
}

export function updateConcept(id: string, fn: (c: Concept) => void) {
  update((s) => {
    const c = s.concepts.find((x) => x.id === id)
    if (c) fn(c)
  })
}

/** Current data. Only call inside the signed-in app. */
export function useStore(): State {
  return useSyncExternalStore(subscribe, () => state) as State
}

export function useSession(): Session {
  return useSyncExternalStore(subscribe, () => session)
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
  const next = migrate(parsed)
  update((s) => Object.assign(s, next))
}

export function resetAll() {
  const next = fresh()
  next.settings.playerName = state?.settings.playerName || ''
  update((s) => Object.assign(s, next))
}
