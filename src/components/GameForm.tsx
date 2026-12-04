import { useState } from 'react'
import type { Game } from '../types'
import { update, useStore } from '../lib/store'
import { activeConcepts } from '../lib/learning'
import { norm, todayIso, uid } from '../lib/util'
import { COMMON_MISTAKES } from '../data/seed'
import { ChampionInput, Modal } from './ui'

const ROLES = ['TOP', 'JUNGLA', 'MID', 'ADC', 'SUPPORT']
const MOODS = ['😡', '😕', '😐', '🙂', '😎']

export function GameForm({ initial, onClose }: { initial?: Game; onClose: () => void }) {
  const s = useStore()
  const active = activeConcepts(s)
  const [g, setG] = useState<Game>(
    initial || {
      id: uid(), date: todayIso(), champion: s.settings.mainChampion, enemy: '', role: s.settings.role,
      result: 'win', mood: 3, checks: [], mistakes: [], notes: '',
    },
  )
  const [applied, setApplied] = useState<Record<string, boolean | undefined>>(
    Object.fromEntries((initial?.checks || []).map((c) => [c.conceptId, c.applied])),
  )
  const [customMistake, setCustomMistake] = useState('')
  const set = <K extends keyof Game>(k: K, v: Game[K]) => setG((p) => ({ ...p, [k]: v }))
  const num = (v: string) => (v === '' ? undefined : Number(v))
  const isEdit = !!initial

  const matchup = s.matchups.find((m) => norm(m.enemy) === norm(g.enemy) && norm(m.myChampion) === norm(g.champion))

  const toggleMistake = (m: string) =>
    set('mistakes', g.mistakes.includes(m) ? g.mistakes.filter((x) => x !== m) : [...g.mistakes, m])

  const save = () => {
    const checks = Object.entries(applied)
      .filter(([, v]) => v !== undefined)
      .map(([conceptId, v]) => ({ conceptId, applied: !!v }))
    update((st) => {
      const prev = st.games.find((x) => x.id === g.id)
      // undo the previous effect when editing, then apply the new one
      prev?.checks.forEach((ch) => {
        const c = st.concepts.find((x) => x.id === ch.conceptId)
        if (c) ch.applied ? (c.reps = Math.max(0, c.reps - 1)) : (c.fails = Math.max(0, c.fails - 1))
      })
      checks.forEach((ch) => {
        const c = st.concepts.find((x) => x.id === ch.conceptId)
        if (c) ch.applied ? c.reps++ : c.fails++
      })
      const game = { ...g, checks }
      const i = st.games.findIndex((x) => x.id === g.id)
      if (i >= 0) st.games[i] = game
      else st.games.push(game)
      st.games.sort((a, b) => a.date.localeCompare(b.date))
    })
    onClose()
  }

  const remove = () => {
    if (!confirm('¿Borrar esta partida?')) return
    update((st) => {
      const prev = st.games.find((x) => x.id === g.id)
      prev?.checks.forEach((ch) => {
        const c = st.concepts.find((x) => x.id === ch.conceptId)
        if (c) ch.applied ? (c.reps = Math.max(0, c.reps - 1)) : (c.fails = Math.max(0, c.fails - 1))
      })
      st.games = st.games.filter((x) => x.id !== g.id)
    })
    onClose()
  }

  const checkConcepts = isEdit
    ? s.concepts.filter((c) => c.status === 'practicando' || initial!.checks.some((ch) => ch.conceptId === c.id))
    : active

  return (
    <Modal title={isEdit ? 'Editar partida' : 'Registrar partida'} onClose={onClose} wide>
      <div className="form">
        <div className="result-toggle">
          <button className={g.result === 'win' ? 'on win' : ''} onClick={() => set('result', 'win')}>Victoria</button>
          <button className={g.result === 'loss' ? 'on loss' : ''} onClick={() => set('result', 'loss')}>Derrota</button>
        </div>
        <div className="row4">
          <label>Mi campeón<ChampionInput value={g.champion} onChange={(v) => set('champion', v)} /></label>
          <label>Rival de línea<ChampionInput value={g.enemy} onChange={(v) => set('enemy', v)} placeholder="Ej: Syndra" /></label>
          <label>Rol<select value={g.role} onChange={(e) => set('role', e.target.value)}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
          <label>Fecha<input type="date" value={g.date} onChange={(e) => set('date', e.target.value)} /></label>
        </div>
        {matchup && (matchup.tips || matchup.myNotes) && (
          <div className="hint-box">
            <b>Tu nota vs {matchup.enemy}{matchup.difficulty ? ` · ${matchup.difficulty}` : ''}:</b> {matchup.myNotes || matchup.tips}
          </div>
        )}
        <div className="row6">
          <label>K<input inputMode="numeric" value={g.kills ?? ''} onChange={(e) => set('kills', num(e.target.value))} /></label>
          <label>D<input inputMode="numeric" value={g.deaths ?? ''} onChange={(e) => set('deaths', num(e.target.value))} /></label>
          <label>A<input inputMode="numeric" value={g.assists ?? ''} onChange={(e) => set('assists', num(e.target.value))} /></label>
          <label>CS<input inputMode="numeric" value={g.cs ?? ''} onChange={(e) => set('cs', num(e.target.value))} /></label>
          <label>Minutos<input inputMode="numeric" value={g.minutes ?? ''} onChange={(e) => set('minutes', num(e.target.value))} /></label>
          <label>LP ±<input inputMode="numeric" value={g.lpDelta ?? ''} onChange={(e) => set('lpDelta', num(e.target.value))} placeholder="+21" /></label>
        </div>

        {checkConcepts.length > 0 && (
          <div className="field">
            <span className="field-label">¿Aplicaste lo que estás practicando?</span>
            <div className="stack">
              {checkConcepts.map((c) => (
                <div key={c.id} className="check-row">
                  <span>{c.title}</span>
                  <div className="yn">
                    <button className={applied[c.id] === true ? 'on yes' : ''} onClick={() => setApplied((a) => ({ ...a, [c.id]: a[c.id] === true ? undefined : true }))}>Sí</button>
                    <button className={applied[c.id] === false ? 'on no' : ''} onClick={() => setApplied((a) => ({ ...a, [c.id]: a[c.id] === false ? undefined : false }))}>Lo olvidé</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="field">
          <span className="field-label">Errores de esta partida</span>
          <div className="chips">
            {[...new Set([...COMMON_MISTAKES, ...g.mistakes])].map((m) => (
              <button key={m} className={`chip ${g.mistakes.includes(m) ? 'on' : ''}`} onClick={() => toggleMistake(m)}>{m}</button>
            ))}
          </div>
          <form className="inline-form" onSubmit={(e) => { e.preventDefault(); if (customMistake.trim()) { toggleMistake(customMistake.trim()); setCustomMistake('') } }}>
            <input value={customMistake} onChange={(e) => setCustomMistake(e.target.value)} placeholder="Otro error…" />
            <button className="soft">Añadir</button>
          </form>
        </div>

        <div className="field">
          <span className="field-label">¿Cómo te sentías?</span>
          <div className="moods">
            {MOODS.map((m, i) => (
              <button key={i} className={g.mood === i + 1 ? 'on' : ''} onClick={() => set('mood', i + 1)}>{m}</button>
            ))}
          </div>
        </div>

        <label>Notas / qué aprendí<textarea rows={3} value={g.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Una cosa concreta para la próxima" /></label>

        <div className="form-actions">
          {isEdit && <button className="danger" onClick={remove}>Borrar</button>}
          <span className="spacer" />
          <button className="soft" onClick={onClose}>Cancelar</button>
          <button className="btn" onClick={save}>Guardar partida</button>
        </div>
      </div>
    </Modal>
  )
}
