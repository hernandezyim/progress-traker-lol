import { useRef, useState } from 'react'
import type { Video } from '../types'
import { update, useStore } from '../lib/store'
import { norm, todayIso, uid, youtubeId } from '../lib/util'
import { fitsLeague, leagueLabel, LEAGUES, myLeague } from '../lib/leagues'
import { Card, Empty, Modal, PageHead } from '../components/ui'
import { blankConcept, ConceptForm } from '../components/concepts'
import type { View } from '../App'

const isLocal = (v: Video) => v.url.startsWith('local:')
const isPath = (v: Video) => (v.order ?? 0) < 1000

export function Library({ go }: { go: (v: View) => void }) {
  const s = useStore()
  const [mode, setMode] = useState<'ruta' | 'todo'>(s.videos.some(isPath) ? 'ruta' : 'todo')
  const [cat, setCat] = useState('Todas')
  const [src, setSrc] = useState('Todas')
  const [league, setLeague] = useState<number>(myLeague(s.settings.rank))
  const [seen, setSeen] = useState<'all' | 'pending' | 'watched'>('all')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Video | null>(null)
  const [studying, setStudying] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const cats = ['Todas', ...new Set(s.videos.map((v) => v.category))]
  const srcs = ['Todas', ...new Set(s.videos.map((v) => v.source))]
  const conceptsFor = (v: Video) => s.concepts.filter((c) => c.videoUrl === v.url).length

  const pool = s.videos.filter((v) => (mode === 'ruta' ? isPath(v) : true))
  const list = pool.filter((v) =>
    (cat === 'Todas' || v.category === cat) &&
    (src === 'Todas' || v.source === src) &&
    fitsLeague(v.eloMin, league) &&
    (seen === 'all' || (seen === 'watched') === v.watched) &&
    (!q || norm(`${v.title} ${v.notes}`).includes(norm(q))),
  )
  const path = s.videos.filter(isPath)
  const nextUp = path.find((v) => !v.watched)
  const watched = s.videos.filter((v) => v.watched).length

  const move = (v: Video, dir: -1 | 1) =>
    update((st) => {
      const p = st.videos.filter(isPath).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      const i = p.findIndex((x) => x.id === v.id)
      const j = i + dir
      if (i < 0 || j < 0 || j >= p.length) return
      ;[p[i], p[j]] = [p[j], p[i]]
      p.forEach((x, k) => (x.order = k + 1))
    })
  const togglePath = (v: Video) =>
    update((st) => {
      const x = st.videos.find((y) => y.id === v.id)
      if (!x) return
      x.order = isPath(x) ? 1000 + Math.round(Math.random() * 1e6) : Math.max(0, ...st.videos.filter(isPath).map((y) => y.order ?? 0)) + 1
    })

  const addLocalFiles = (files: FileList | null) => {
    if (!files) return
    update((st) => {
      const known = new Set(st.videos.map((v) => v.url))
      let next = Math.max(0, ...st.videos.filter(isPath).map((v) => v.order ?? 0)) + 1
      Array.from(files).forEach((f) => {
        const url = `local:${f.name}`
        if (known.has(url)) return
        st.videos.push({
          id: uid(), title: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), url,
          category: s.settings.mainChampion, source: 'Patreon', watched: false, notes: '', addedAt: todayIso(), order: next++,
        })
      })
    })
  }

  return (
    <div className="page">
      <PageHead
        kicker="Videos y guías"
        title="Biblioteca"
        sub={`${watched}/${s.videos.length} vistos. Sigue tu ruta en orden: mira un video, saca 1-3 conceptos con tus palabras y mándalos al tracker.`}
        actions={<>
          <button className="soft" onClick={() => go('drive')}>Importar de Drive</button>
          <button className="soft" onClick={() => fileRef.current?.click()}>Del Mac</button>
          <button className="btn" onClick={() => setEditing({ id: '', title: '', url: '', category: s.settings.mainChampion, source: 'Patreon', watched: false, notes: '', addedAt: todayIso() })}>+ Video</button>
        </>}
      />
      <input ref={fileRef} type="file" accept="video/*" multiple hidden onChange={(e) => { addLocalFiles(e.target.files); e.target.value = '' }} />

      {nextUp && (
        <div className="continue" onClick={() => setStudying(nextUp.id)}>
          <span className="continue-n">{path.indexOf(nextUp) + 1}</span>
          <div>
            <div className="kicker">Continuar tu ruta · {path.filter((v) => v.watched).length}/{path.length}</div>
            <strong>{nextUp.title}</strong>
          </div>
          <span className="btn sm">▶ Ver</span>
        </div>
      )}

      <Card>
        <div className="toolbar">
          <div className="tabs">
            <button className={mode === 'ruta' ? 'on' : ''} onClick={() => setMode('ruta')}>Mi ruta <span className="count">{path.length}</span></button>
            <button className={mode === 'todo' ? 'on' : ''} onClick={() => setMode('todo')}>Todo <span className="count">{s.videos.length}</span></button>
          </div>
          <div className="tabs">
            {(['all', 'pending', 'watched'] as const).map((k) => (
              <button key={k} className={seen === k ? 'on' : ''} onClick={() => setSeen(k)}>{k === 'pending' ? 'Por ver' : k === 'watched' ? 'Vistos' : 'Todos'}</button>
            ))}
          </div>
          <label className="inline-select">Liga
            <select value={league} onChange={(e) => setLeague(Number(e.target.value))}>
              {LEAGUES.map((l, i) => <option key={l} value={i}>{i ? l : 'Todas'}</option>)}
            </select>
          </label>
          <label className="inline-select">Fuente<select value={src} onChange={(e) => setSrc(e.target.value)}>{srcs.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className="inline-select">Tema<select value={cat} onChange={(e) => setCat(e.target.value)}>{cats.map((x) => <option key={x}>{x}</option>)}</select></label>
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar video…" />
        </div>

        {list.length ? (
          mode === 'ruta' ? (
            <ol className="path-list">
              {list.map((v) => {
                const n = conceptsFor(v)
                return (
                  <li key={v.id} className={v.watched ? 'watched' : ''}>
                    <span className="path-n">{v.watched ? '✓' : path.indexOf(v) + 1}</span>
                    <button className="path-main" onClick={() => setStudying(v.id)}>
                      <strong>{v.title}</strong>
                      <span className="muted small">
                        {v.source} · {v.category}{v.eloMin ? ` · ${leagueLabel(v.eloMin)}` : ''}{v.sizeMb ? ` · ${(v.sizeMb / 1000).toFixed(1)} GB` : ''}{n ? ` · ${n} conceptos` : ''}
                      </span>
                    </button>
                    <div className="path-actions">
                      <button className="icon-btn" title="Subir" onClick={() => move(v, -1)}>↑</button>
                      <button className="icon-btn" title="Bajar" onClick={() => move(v, 1)}>↓</button>
                      <button className="link sm" onClick={() => setEditing(v)}>Editar</button>
                    </div>
                  </li>
                )
              })}
            </ol>
          ) : (
            <div className="video-grid">
              {list.map((v) => {
                const yt = youtubeId(v.url)
                const n = conceptsFor(v)
                return (
                  <article key={v.id} className={`video ${v.watched ? 'watched' : ''}`}>
                    <button className="thumb" onClick={() => setStudying(v.id)}>
                      {yt ? <img src={`https://i.ytimg.com/vi/${yt}/mqdefault.jpg`} alt="" loading="lazy" /> : <span className="thumb-ph">{v.driveId ? '☁︎' : isLocal(v) ? '🎞' : '🔗'}</span>}
                      <span className="play">▶ Estudiar</span>
                    </button>
                    <div className="video-body">
                      <div className="video-tags">
                        <span className="pill">{v.source}</span>
                        <span className="pill cat">{v.category}</span>
                        {v.eloMin ? <span className="pill">{leagueLabel(v.eloMin)}</span> : null}
                        {n > 0 && <span className="pill good">{n} conceptos</span>}
                      </div>
                      <h3>{v.title}</h3>
                      <div className="video-actions">
                        <button className={`soft sm ${v.watched ? 'on' : ''}`} onClick={() => update((st) => { const x = st.videos.find((y) => y.id === v.id); if (x) x.watched = !x.watched })}>
                          {v.watched ? '✓ Visto' : 'Marcar visto'}
                        </button>
                        <button className="link sm" onClick={() => togglePath(v)}>{isPath(v) ? 'Quitar de ruta' : '+ Ruta'}</button>
                        <button className="link sm" onClick={() => setEditing(v)}>Editar</button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )
        ) : (
          <Empty>
            {mode === 'ruta' && !path.length
              ? 'Tu ruta está vacía. Importa los videos de Patreon desde Drive o pulsa “+ Ruta” en cualquier video.'
              : 'No hay videos con estos filtros.'}
          </Empty>
        )}
      </Card>
      {editing && <VideoForm initial={editing} onClose={() => setEditing(null)} />}
      {studying && <Study id={studying} order={mode === 'ruta' ? list : list} onChange={setStudying} onClose={() => setStudying(null)} />}
    </div>
  )
}

function VideoForm({ initial, onClose }: { initial: Video; onClose: () => void }) {
  const [v, setV] = useState(initial)
  const set = <K extends keyof Video>(k: K, val: Video[K]) => setV((p) => ({ ...p, [k]: val }))
  const exists = !!initial.id
  const save = () => {
    if (!v.title.trim()) return
    update((st) => {
      if (exists) st.videos = st.videos.map((x) => (x.id === v.id ? v : x))
      else st.videos.push({ ...v, id: uid(), order: Math.max(0, ...st.videos.filter(isPath).map((y) => y.order ?? 0)) + 1 })
    })
    onClose()
  }
  const remove = () => {
    if (!confirm('¿Quitar este video de la biblioteca? (No se borra de tu Drive)')) return
    update((st) => { st.videos = st.videos.filter((x) => x.id !== v.id) })
    onClose()
  }
  return (
    <Modal title={exists ? 'Editar video' : 'Añadir video'} onClose={onClose}>
      <div className="form">
        <label>Título<input autoFocus value={v.title} onChange={(e) => set('title', e.target.value)} /></label>
        <label>Enlace<input value={v.url} onChange={(e) => set('url', e.target.value)} placeholder="YouTube, Drive o local:nombre.mp4" /></label>
        <div className="row3">
          <label>Fuente<input value={v.source} onChange={(e) => set('source', e.target.value)} /></label>
          <label>Tema<input value={v.category} onChange={(e) => set('category', e.target.value)} /></label>
          <label>Liga
            <select value={v.eloMin || 0} onChange={(e) => set('eloMin', Number(e.target.value))}>
              {LEAGUES.map((l, i) => <option key={l} value={i}>{leagueLabel(i)}</option>)}
            </select>
          </label>
        </div>
        <label>Notas<textarea rows={3} value={v.notes} onChange={(e) => set('notes', e.target.value)} /></label>
        <div className="form-actions">
          {exists && <button className="danger" onClick={remove}>Quitar</button>}
          <span className="spacer" />
          <button className="soft" onClick={onClose}>Cancelar</button>
          <button className="btn" onClick={save}>Guardar</button>
        </div>
      </div>
    </Modal>
  )
}

function fmtTime(sec: number) {
  const m = Math.floor(sec / 60)
  return `${m}:${String(Math.floor(sec % 60)).padStart(2, '0')}`
}

function driveIdOf(v: Video) {
  return v.driveId || v.url.match(/drive\.google\.com\/file\/d\/([\w-]+)/)?.[1] || null
}

export function Study({ id, order, onChange, onClose }: { id: string; order: Video[]; onChange: (id: string) => void; onClose: () => void }) {
  const s = useStore()
  const v = s.videos.find((x) => x.id === id)
  const [fileUrl, setFileUrl] = useState<string | null>(null)
  const [adding, setAdding] = useState<ReturnType<typeof blankConcept> | null>(null)
  const [manualTime, setManualTime] = useState('')
  const playerRef = useRef<HTMLVideoElement>(null)
  if (!v) return null
  const yt = youtubeId(v.url)
  const drive = driveIdOf(v)
  const concepts = s.concepts.filter((c) => c.videoUrl === v.url)
  const idx = order.findIndex((x) => x.id === v.id)
  const prev = idx > 0 ? order[idx - 1] : null
  const next = idx >= 0 && idx < order.length - 1 ? order[idx + 1] : null

  const go = (target: Video | null, markWatched = false) => {
    if (markWatched) update((st) => { const x = st.videos.find((y) => y.id === v.id); if (x) x.watched = true })
    if (target) { setFileUrl(null); onChange(target.id) } else if (markWatched) onClose()
  }

  const addConcept = () => {
    const t = playerRef.current ? fmtTime(playerRef.current.currentTime) : manualTime
    playerRef.current?.pause()
    setAdding(blankConcept({ videoUrl: v.url, videoTime: t, source: v.source, category: v.category, eloMin: v.eloMin }))
  }

  return (
    <Modal title={`${idx >= 0 ? `${idx + 1}. ` : ''}${v.title}`} onClose={onClose} wide>
      <div className="study">
        <div className="study-player">
          {yt ? (
            <iframe src={`https://www.youtube.com/embed/${yt}`} title={v.title} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          ) : drive ? (
            <iframe key={drive} src={`https://drive.google.com/file/d/${drive}/preview`} title={v.title} allow="autoplay; fullscreen" allowFullScreen />
          ) : isLocal(v) ? (
            fileUrl ? (
              <video ref={playerRef} src={fileUrl} controls autoPlay />
            ) : (
              <label className="pick-file">
                <span>Elige el archivo <b>{v.url.slice(6)}</b> de tu Mac para verlo aquí</span>
                <input type="file" accept="video/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) setFileUrl(URL.createObjectURL(f)) }} />
              </label>
            )
          ) : (
            <div className="pick-file">
              <a className="btn" href={v.url} target="_blank" rel="noreferrer">Abrir en otra pestaña ↗</a>
            </div>
          )}
        </div>
        <aside className="study-side">
          <div className="sub-title">Conceptos de este video ({concepts.length})</div>
          {concepts.length ? (
            <ul className="study-list">
              {concepts.map((c) => (
                <li key={c.id}>
                  {c.videoTime && <span className="time">{c.videoTime}</span>}
                  <div><b>{c.title}</b><p className="muted small">{c.rule}</p></div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small">Cuando veas algo importante, pausa y anótalo con tus palabras.</p>
          )}
          {!fileUrl && (
            <input value={manualTime} onChange={(e) => setManualTime(e.target.value)} placeholder="Minuto (ej: 12:30)" />
          )}
          <button className="btn wide" onClick={addConcept}>+ Concepto{fileUrl ? ' en este minuto' : ''}</button>
          <label className="small">Notas del video
            <textarea rows={3} value={v.notes} onChange={(e) => update((st) => { const x = st.videos.find((y) => y.id === v.id); if (x) x.notes = e.target.value })} />
          </label>
          {drive && <p className="muted small">Si el video no carga, abre Drive en este navegador con tu cuenta de Google.</p>}
        </aside>
      </div>
      <div className="study-nav">
        <button className="soft" disabled={!prev} onClick={() => go(prev)}>← Anterior</button>
        <button className={`soft ${v.watched ? 'on' : ''}`} onClick={() => update((st) => { const x = st.videos.find((y) => y.id === v.id); if (x) x.watched = !x.watched })}>
          {v.watched ? '✓ Visto' : 'Marcar visto'}
        </button>
        <button className="btn" onClick={() => go(next, true)}>{next ? 'Visto · Siguiente →' : 'Visto · Terminar'}</button>
      </div>
      {adding && <ConceptForm initial={adding} onClose={() => setAdding(null)} />}
    </Modal>
  )
}
