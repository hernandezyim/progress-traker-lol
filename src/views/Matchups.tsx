import { useMemo, useState } from 'react'
import type { Difficulty, Matchup } from '../types'
import { update, useStore } from '../lib/store'
import { norm, pct } from '../lib/util'
import { Card, ChampIcon, ChampionInput, Empty, Modal, PageHead } from '../components/ui'

const DIFFS: Difficulty[] = ['Fácil', 'Media', 'Difícil', 'Muy difícil']
const DIFF_CLASS: Record<string, string> = { 'Fácil': 'd1', 'Media': 'd2', 'Difícil': 'd3', 'Muy difícil': 'd4' }

function parseDifficulty(v: string): Difficulty {
  const x = norm(v)
  if (!x) return ''
  if (x.includes('veryhard') || x.includes('muydificil') || x === '4' || x === '5') return 'Muy difícil'
  if (x.includes('hard') || x.includes('dificil') || x === '3') return 'Difícil'
  if (x.includes('medium') || x.includes('media') || x.includes('skill') || x === '2') return 'Media'
  if (x.includes('easy') || x.includes('facil') || x === '1') return 'Fácil'
  return ''
}

/** Parse rows copied from Google Sheets / Excel (tab separated). */
export function parseSheet(text: string, myChampion: string): Matchup[] {
  const rows = text.split(/\r?\n/).map((l) => l.split('\t'))
  let cols = { enemy: 0, diff: 1, runes: -1, tips: 2, video: -1 }
  const headerIdx = rows.findIndex((r) => r.some((c) => /^(matchup|campe[oó]n|champion|enemy|rival)$/i.test(c.trim())))
  if (headerIdx >= 0) {
    const h = rows[headerIdx].map((c) => norm(c))
    const find = (...keys: string[]) => h.findIndex((c) => keys.some((k) => c.startsWith(k)))
    cols = {
      enemy: find('matchup', 'campeon', 'champion', 'enemy', 'rival'),
      diff: find('difficulty', 'dificultad'),
      runes: find('runes', 'runas'),
      tips: find('tips', 'notas', 'notes'),
      video: find('ytvid', 'video', 'yt'),
    }
  }
  const out: Matchup[] = []
  rows.slice(headerIdx + 1).forEach((r) => {
    const enemy = (r[cols.enemy] || '').trim()
    if (!enemy || enemy.length > 25) return
    const get = (i: number) => (i >= 0 ? (r[i] || '').trim() : '')
    out.push({
      id: `${norm(myChampion)}-${norm(enemy)}`, myChampion, enemy,
      difficulty: parseDifficulty(get(cols.diff)), runes: get(cols.runes), build: '',
      tips: get(cols.tips), myNotes: '', videoUrl: get(cols.video),
    })
  })
  return out
}

export function Matchups() {
  const s = useStore()
  const champsWithData = [...new Set([s.settings.mainChampion, ...s.matchups.map((m) => m.myChampion)])]
  const [mine, setMine] = useState(s.settings.mainChampion)
  const [q, setQ] = useState('')
  const [diff, setDiff] = useState<string>('Todas')
  const [editing, setEditing] = useState<Matchup | null>(null)
  const [importing, setImporting] = useState(false)

  const records = useMemo(() => {
    const map = new Map<string, { w: number; n: number }>()
    s.games.filter((g) => norm(g.champion) === norm(mine)).forEach((g) => {
      const k = norm(g.enemy)
      const e = map.get(k) || { w: 0, n: 0 }
      e.n++
      if (g.result === 'win') e.w++
      map.set(k, e)
    })
    return map
  }, [s.games, mine])

  const list = s.matchups
    .filter((m) => norm(m.myChampion) === norm(mine))
    .filter((m) => (diff === 'Todas' || m.difficulty === diff) && (!q || norm(m.enemy).includes(norm(q))))
    .sort((a, b) => a.enemy.localeCompare(b.enemy))

  const newMatchup = () =>
    setEditing({ id: '', myChampion: mine, enemy: '', difficulty: '', runes: '', build: '', tips: '', myNotes: '', videoUrl: '' })

  return (
    <div className="page">
      <PageHead
        kicker="Línea"
        title="Matchups"
        sub="Tus notas por rival, con tu winrate real contra cada uno. Pega la hoja de matchups de Elite500 para cargarla de golpe."
        actions={<>
          <button className="soft" onClick={() => setImporting(true)}>Importar hoja</button>
          <button className="btn" onClick={newMatchup}>+ Matchup</button>
        </>}
      />
      <Card>
        <div className="toolbar">
          <div className="tabs">
            {champsWithData.map((c) => (
              <button key={c} className={mine === c ? 'on' : ''} onClick={() => setMine(c)}>
                <ChampIcon name={c} size={20} /> {c}
              </button>
            ))}
          </div>
          <div className="tabs">
            {['Todas', ...DIFFS].map((d) => <button key={d} className={diff === d ? 'on' : ''} onClick={() => setDiff(d)}>{d}</button>)}
          </div>
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar rival…" />
        </div>
        {list.length ? (
          <div className="mu-grid">
            {list.map((m) => {
              const r = records.get(norm(m.enemy))
              return (
                <article key={m.id} className="mu" onClick={() => setEditing(m)}>
                  <div className="mu-head">
                    <ChampIcon name={m.enemy} size={44} />
                    <div>
                      <strong>{m.enemy}</strong>
                      {m.difficulty && <span className={`diff ${DIFF_CLASS[m.difficulty]}`}>{m.difficulty}</span>}
                    </div>
                    {r && <span className={`mu-wr ${r.w * 2 >= r.n ? 'good' : 'bad'}`}>{pct(r.w, r.n)}%<small>{r.n} part.</small></span>}
                  </div>
                  <p className="clamp">{m.myNotes || m.tips || <span className="muted">Sin notas todavía</span>}</p>
                </article>
              )
            })}
          </div>
        ) : (
          <Empty>
            No hay matchups de {mine}. Abre tu hoja en Google Sheets, selecciona las columnas (con la fila de títulos), copia y pégala en “Importar hoja”.
          </Empty>
        )}
      </Card>
      {editing && <MatchupForm initial={editing} onClose={() => setEditing(null)} />}
      {importing && <ImportSheet myChampion={mine} onClose={() => setImporting(false)} />}
    </div>
  )
}

function MatchupForm({ initial, onClose }: { initial: Matchup; onClose: () => void }) {
  const s = useStore()
  const [m, setM] = useState(initial)
  const set = <K extends keyof Matchup>(k: K, v: Matchup[K]) => setM((p) => ({ ...p, [k]: v }))
  const exists = !!initial.id
  const games = s.games.filter((g) => norm(g.enemy) === norm(m.enemy) && norm(g.champion) === norm(m.myChampion)).reverse()

  const save = () => {
    if (!m.enemy.trim()) return
    const id = `${norm(m.myChampion)}-${norm(m.enemy)}`
    update((st) => {
      st.matchups = st.matchups.filter((x) => x.id !== initial.id && x.id !== id)
      st.matchups.push({ ...m, id })
    })
    onClose()
  }
  const remove = () => {
    if (!confirm('¿Borrar este matchup?')) return
    update((st) => { st.matchups = st.matchups.filter((x) => x.id !== initial.id) })
    onClose()
  }

  return (
    <Modal title={exists ? `${m.myChampion} vs ${m.enemy}` : 'Nuevo matchup'} onClose={onClose} wide>
      <div className="form">
        <div className="row3">
          <label>Mi campeón<ChampionInput value={m.myChampion} onChange={(v) => set('myChampion', v)} /></label>
          <label>Rival<ChampionInput value={m.enemy} onChange={(v) => set('enemy', v)} /></label>
          <label>Dificultad
            <select value={m.difficulty} onChange={(e) => set('difficulty', e.target.value as Difficulty)}>
              <option value="">—</option>{DIFFS.map((d) => <option key={d}>{d}</option>)}
            </select>
          </label>
        </div>
        <div className="row2">
          <label>Runas / hechizos<input value={m.runes} onChange={(e) => set('runes', e.target.value)} placeholder="Ej: Fase / ghost-flash" /></label>
          <label>Build / primer ítem<input value={m.build} onChange={(e) => set('build', e.target.value)} /></label>
        </div>
        <label>Tips de la hoja<textarea rows={4} value={m.tips} onChange={(e) => set('tips', e.target.value)} /></label>
        <label>Mis notas (lo que yo aprendí jugándolo)<textarea rows={3} value={m.myNotes} onChange={(e) => set('myNotes', e.target.value)} /></label>
        <label>Video<input value={m.videoUrl} onChange={(e) => set('videoUrl', e.target.value)} placeholder="https://…" /></label>
        {games.length > 0 && (
          <div className="field">
            <span className="field-label">Tus partidas en este matchup</span>
            <ul className="mini-games">
              {games.slice(0, 8).map((g) => (
                <li key={g.id}><span className={`dot ${g.result}`} />{g.date} · {g.kills ?? '-'}/{g.deaths ?? '-'}/{g.assists ?? '-'} {g.notes && <span className="muted">— {g.notes}</span>}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="form-actions">
          {exists && <button className="danger" onClick={remove}>Borrar</button>}
          <span className="spacer" />
          <button className="soft" onClick={onClose}>Cancelar</button>
          <button className="btn" onClick={save} disabled={!m.enemy.trim()}>Guardar</button>
        </div>
      </div>
    </Modal>
  )
}

function ImportSheet({ myChampion, onClose }: { myChampion: string; onClose: () => void }) {
  const [champ, setChamp] = useState(myChampion)
  const [text, setText] = useState('')
  const parsed = text ? parseSheet(text, champ) : []
  const apply = () => {
    update((st) => {
      parsed.forEach((m) => {
        const prev = st.matchups.find((x) => x.id === m.id)
        if (prev) Object.assign(prev, { ...m, myNotes: prev.myNotes, build: prev.build || m.build })
        else st.matchups.push(m)
      })
    })
    onClose()
  }
  return (
    <Modal title="Importar hoja de matchups" onClose={onClose} wide>
      <div className="form">
        <p className="muted small">
          En Google Sheets selecciona desde la fila de títulos (Matchup, Difficulty, Runes, Tips…) hasta el último campeón, copia (Cmd+C) y pega aquí.
          Tus notas personales no se sobrescriben.
        </p>
        <label>¿De qué campeón son estos matchups?<ChampionInput value={champ} onChange={setChamp} /></label>
        <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="Pega aquí…" />
        {parsed.length > 0 && (
          <div className="hint-box">
            Detectados <b>{parsed.length}</b> matchups: {parsed.slice(0, 8).map((m) => m.enemy).join(', ')}{parsed.length > 8 ? '…' : ''}
          </div>
        )}
        <div className="form-actions">
          <span className="spacer" />
          <button className="soft" onClick={onClose}>Cancelar</button>
          <button className="btn" disabled={!parsed.length} onClick={apply}>Importar {parsed.length || ''}</button>
        </div>
      </div>
    </Modal>
  )
}
