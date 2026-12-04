import { useState } from 'react'
import type { Concept } from '../types'
import { update, useStore } from '../lib/store'
import { canStart, masterConcept, pauseConcept, readyToMaster, reviewConcept, startConcept, STATUS_LABEL } from '../lib/learning'
import { fmtDate, todayIso, uid } from '../lib/util'
import { Bar, Modal } from './ui'
import { leagueLabel, LEAGUES } from '../lib/leagues'

const LEVEL = { 1: 'Básico', 2: 'Intermedio', 3: 'Avanzado' } as const

export function ConceptCard({ c, onEdit, compact }: { c: Concept; onEdit?: (c: Concept) => void; compact?: boolean }) {
  const s = useStore()
  const need = s.settings.repsToMaster
  const ready = readyToMaster(c, need)
  const due = c.status === 'dominado' && c.nextReview && c.nextReview <= todayIso()
  return (
    <article className={`concept ${c.status} ${due ? 'due' : ''}`}>
      <div className="concept-top">
        <span className={`pill cat`}>{c.category}</span>
        <span className="pill">{LEVEL[c.level]}</span>
        {c.eloMin ? <span className="pill">{leagueLabel(c.eloMin)}</span> : null}
        {c.relearn && <span className="pill warn">Repasar de nuevo</span>}
        {due && <span className="pill warn">Toca repaso</span>}
        <button
          className={`star ${c.starred ? 'on' : ''}`}
          title="Marcar como prioridad"
          onClick={() => update((st) => { const x = st.concepts.find((y) => y.id === c.id); if (x) x.starred = !x.starred })}
        >★</button>
      </div>
      <h3>{c.title}</h3>
      {!compact && <p className="rule">{c.rule}</p>}
      {compact && <p className="rule clamp">{c.rule}</p>}
      {(c.videoUrl || c.notes) && !compact && (
        <div className="concept-meta">
          {c.videoUrl && (
            <a href={c.videoUrl} target="_blank" rel="noreferrer">▶ Ver video{c.videoTime ? ` (min ${c.videoTime})` : ''}</a>
          )}
          {c.notes && <span className="muted">{c.notes}</span>}
        </div>
      )}
      {c.status === 'practicando' && (
        <div className="reps">
          <div className="reps-row">
            <span>Aplicado en {c.reps}/{need} partidas</span>
            {c.fails > 0 && <span className="muted">olvidado {c.fails}×</span>}
          </div>
          <Bar value={(c.reps / need) * 100} tone={ready ? 'good' : ''} />
        </div>
      )}
      {c.status === 'dominado' && (
        <div className="muted small">Dominado el {fmtDate(c.masteredAt)} · próximo repaso {fmtDate(c.nextReview)}</div>
      )}
      <div className="concept-actions">
        {c.status === 'nuevo' && (
          <button className="btn sm" disabled={!canStart(s)} title={canStart(s) ? '' : `Ya tienes ${s.settings.maxActive} conceptos activos`} onClick={() => startConcept(c.id)}>
            Empezar a practicar
          </button>
        )}
        {c.status === 'practicando' && (
          <>
            <button className={`btn sm ${ready ? '' : 'ghost'}`} onClick={() => masterConcept(c.id)}>
              {ready ? '✓ Marcar dominado' : 'Ya lo domino'}
            </button>
            <button className="soft sm" onClick={() => pauseConcept(c.id)}>Pausar</button>
          </>
        )}
        {due && (
          <>
            <button className="btn sm" onClick={() => reviewConcept(c.id, true)}>Lo sigo aplicando</button>
            <button className="soft sm" onClick={() => reviewConcept(c.id, false)}>Lo olvidé</button>
          </>
        )}
        {onEdit && <button className="link sm" onClick={() => onEdit(c)}>Editar</button>}
      </div>
    </article>
  )
}

export function blankConcept(partial: Partial<Concept> = {}): Concept {
  return {
    id: uid(), title: '', rule: '', category: 'Vladimir', source: 'Elite500', level: 1,
    status: 'nuevo', createdAt: todayIso(), reps: 0, fails: 0, reviewStage: 0, ...partial,
  }
}

export function ConceptForm({ initial, onClose }: { initial: Concept; onClose: () => void }) {
  const s = useStore()
  const exists = s.concepts.some((c) => c.id === initial.id)
  const [c, setC] = useState<Concept>(initial)
  const set = <K extends keyof Concept>(k: K, v: Concept[K]) => setC((p) => ({ ...p, [k]: v }))
  const categories = [...new Set(s.concepts.map((x) => x.category))]
  const sources = [...new Set(s.concepts.map((x) => x.source).concat(['Elite500', 'Patreon', 'YouTube', 'Mío']))]

  const save = () => {
    if (!c.title.trim()) return
    update((st) => {
      const i = st.concepts.findIndex((x) => x.id === c.id)
      if (i >= 0) st.concepts[i] = c
      else st.concepts.unshift(c)
    })
    onClose()
  }
  const remove = () => {
    if (!confirm('¿Borrar este concepto?')) return
    update((st) => { st.concepts = st.concepts.filter((x) => x.id !== c.id) })
    onClose()
  }

  return (
    <Modal title={exists ? 'Editar concepto' : 'Nuevo concepto'} onClose={onClose}>
      <div className="form">
        <label>Concepto<input autoFocus value={c.title} onChange={(e) => set('title', e.target.value)} placeholder="Ej: Guardar Q potenciada para el trade" /></label>
        <label>Regla / qué hacer en partida<textarea rows={3} value={c.rule} onChange={(e) => set('rule', e.target.value)} placeholder="Escríbelo con tus palabras, en una o dos frases accionables" /></label>
        <div className="row3">
          <label>Categoría
            <input list="cat-list" value={c.category} onChange={(e) => set('category', e.target.value)} />
            <datalist id="cat-list">{categories.map((x) => <option key={x} value={x} />)}</datalist>
          </label>
          <label>Fuente
            <input list="src-list" value={c.source} onChange={(e) => set('source', e.target.value)} />
            <datalist id="src-list">{sources.map((x) => <option key={x} value={x} />)}</datalist>
          </label>
          <label>Nivel
            <select value={c.level} onChange={(e) => set('level', Number(e.target.value) as 1 | 2 | 3)}>
              <option value={1}>Básico</option><option value={2}>Intermedio</option><option value={3}>Avanzado</option>
            </select>
          </label>
        </div>
        <label>Liga desde la que aplica
          <select value={c.eloMin || 0} onChange={(e) => set('eloMin', Number(e.target.value))}>
            {LEAGUES.map((l, i) => <option key={l} value={i}>{leagueLabel(i)}</option>)}
          </select>
        </label>
        <div className="row2">
          <label>Video (enlace)<input value={c.videoUrl || ''} onChange={(e) => set('videoUrl', e.target.value)} placeholder="https://…" /></label>
          <label>Minuto<input value={c.videoTime || ''} onChange={(e) => set('videoTime', e.target.value)} placeholder="12:30" /></label>
        </div>
        <label>Notas<textarea rows={2} value={c.notes || ''} onChange={(e) => set('notes', e.target.value)} /></label>
        {exists && (
          <label>Estado
            <select value={c.status} onChange={(e) => set('status', e.target.value as Concept['status'])}>
              {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        )}
        <div className="form-actions">
          {exists && <button className="danger" onClick={remove}>Borrar</button>}
          <span className="spacer" />
          <button className="soft" onClick={onClose}>Cancelar</button>
          <button className="btn" onClick={save} disabled={!c.title.trim()}>Guardar</button>
        </div>
      </div>
    </Modal>
  )
}
