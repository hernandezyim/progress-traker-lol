import type { Concept, Video } from '../types'
import tips from './santo-grial-tips.json'
import guides from './guides.json'
import { FUNDAMENTALS, VLAD_CONCEPTS, type SeedRow } from './vlad'

const CREATED = '2026-12-04'

const PHASE_CATEGORY: Record<string, string> = {
  '1. Antes de Rankear': 'Mentalidad',
  '2. Draft': 'Draft',
  '3. Loading Screen': 'Draft',
  '4. Early Game': 'Early game',
  '5. Mid Game': 'Mid game',
  '6. Teamfights': 'Teamfights',
  '7. Late Game / Cierre': 'Late game',
  '8. Mentalidad Avanzada': 'Mentalidad',
}

function make(id: string, row: SeedRow, source: string): Concept {
  const [title, rule, category, level] = row
  return {
    id, title, rule, category, source, level,
    status: 'nuevo', createdAt: CREATED, reps: 0, fails: 0, reviewStage: 0,
  }
}

export function buildSeedConcepts(): Concept[] {
  const out: Concept[] = []
  VLAD_CONCEPTS.forEach((r, i) => out.push(make(`vlad-${i}`, r, 'SUPRO')))
  FUNDAMENTALS.forEach((r, i) => out.push(make(`fund-${i}`, r, 'SUPRO')))
  ;(tips as { phase: string; items: string[][] }[]).forEach((phase, p) => {
    const category = PHASE_CATEGORY[phase.phase] || 'Macro'
    const level: 1 | 2 | 3 = p >= 6 ? 3 : p >= 4 ? 2 : 1
    phase.items.forEach(([title, rule, moment], i) => {
      const c = make(`grial-${p}-${i}`, [title, rule, category, level], 'Santo Grial')
      c.notes = moment ? `Momento: ${moment}` : undefined
      out.push(c)
    })
  })
  return out
}

const GUIDE_CATEGORY: Record<string, string> = {
  general: 'General', recursos: 'Recursos', top: 'Top', jg: 'Jungla', mid: 'Mid', supp: 'Support', adc: 'ADC',
}

export function buildSeedVideos(): Video[] {
  return (guides as { id: number; url: string; title: string; category: string }[]).map((g) => ({
    id: `guide-${g.id}`,
    title: g.title,
    url: g.url,
    category: GUIDE_CATEGORY[g.category] || 'General',
    source: g.url.includes('youtu') ? 'YouTube' : 'Web',
    watched: false,
    notes: '',
    addedAt: CREATED,
  }))
}

export const COMMON_MISTAKES = [
  'Morí sin visión',
  'No miré el minimapa',
  'Tradeé con sus CDs arriba',
  'Mal estado de oleada',
  'Recall tarde',
  'Pelea sin mi pico',
  'Ignoré al jungla rival',
  'Gasté W mal',
  'Entré primero a la pelea',
  'Tilt / chat',
  'Perdí CS por pokear',
  'Facecheck',
]
