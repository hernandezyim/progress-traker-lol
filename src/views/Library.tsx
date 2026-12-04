import { useRef, useState } from 'react'
import type { Video } from '../types'
import { update, useStore } from '../lib/store'
import { norm, todayIso, uid, youtubeId } from '../lib/util'
import { Card, Empty, Modal, PageHead } from '../components/ui'
import { blankConcept, ConceptForm } from '../components/concepts'

const isLocal = (v: Video) => v.url.startsWith('local:')

export function Library() {
  const s = useStore()
  const [cat, setCat] = useState('Todas')
  const [src, setSrc] = useState('Todas')
  const [seen, setSeen] = useState<'all' | 'pending' | 'watched'>('pending')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Video | null>(null)
  const [studying, setStudying] = useState<Video | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const cats = ['Todas', ...new Set(s.videos.map((v) => v.category))]
  const srcs = ['Todas', ...new Set(s.videos.map((v) => v.source))]
  const conceptsFor = (v: Video) => s.concepts.filter((c) => c.videoUrl === v.url).length

  const list = s.videos.filter((v) =>
    (cat === 'Todas' || v.category === cat) &&
    (src === 'Todas' || v.source === src) &&
    (seen === 'all' || (seen === 'watched') === v.watched) &&
    (!q || norm(`${v.title} ${v.notes}`).includes(norm(q))),
  )
  const watched = s.videos.filter((v) => v.watched).length

  const addLocalFiles = (files: FileList | null) => {
    if (!files) return
    update((st) => {
      const known = new Set(st.videos.map((v) => v.url))
      Array.from(files).forEach((f) => {
        const url = `local:${f.name}`
        if (known.has(url)) return
        st.videos.unshift({
          id: uid(), title: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), url,
          category: s.settings.mainChampion, source: 'Patreon', watched: false, notes: '', addedAt: todayIso(),
        })
      })
    })
  }

  return (
    <div className="page">
      <PageHead
        kicker="Videos y guías"
        title="Biblioteca"
        sub={`${watched}/${s.videos.length} vistos. Mira un video, saca 1-3 conceptos con tus palabras y mándalos a tu tracker: así lo aprendes de verdad.`}
        actions={<>
          <button className="soft" onClick={() => fileRef.current?.click()}>Añadir videos del Mac</button>
          <button className="btn" onClick={() => setEditing({ id: '', title: '', url: '', category: s.settings.mainChampion, source: 'Patreon', watched: false, notes: '', addedAt: todayIso() })}>+ Video</button>
        </>}
      />
      <input ref={fileRef} type="file" accept="video/*" multiple hidden onChange={(e) => { addLocalFiles(e.target.files); e.target.value = '' }} />
      <Card>
        <div className="toolbar">
          <div className="tabs">
            {(['pending', 'watched', 'all'] as const).map((k) => (
              <button key={k} className={seen === k ? 'on' : ''} onClick={() => setSeen(k)}>{k === 'pending' ? 'Por ver' : k === 'watched' ? 'Vistos' : 'Todos'}</button>
            ))}
          </div>
          <select value={src} onChange={(e) => setSrc(e.target.value)}>{srcs.map((x) => <option key={x}>{x}</option>)}</select>
          <select value={cat} onChange={(e) => setCat(e.target.value)}>{cats.map((x) => <option key={x}>{x}</option>)}</select>
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar video…" />
        </div>
        {list.length ? (
          <div className="video-grid">
            {list.map((v) => {
              const yt = youtubeId(v.url)
              const n = conceptsFor(v)
              return (
                <article key={v.id} className={`video ${v.watched ? 'watched' : ''}`}>
                  <button className="thumb" onClick={() => setStudying(v)}>
                    {yt ? <img src={`https://i.ytimg.com/vi/${yt}/mqdefault.jpg`} alt="" loading="lazy" /> : <span className="thumb-ph">{isLocal(v) ? '🎞' : '🔗'}</span>}
                    <span className="play">▶ Estudiar</span>
                  </button>
                  <div className="video-body">
                    <div className="video-tags">
                      <span className="pill">{v.source}</span>
                      <span className="pill cat">{v.category}</span>
                      {n > 0 && <span className="pill good">{n} conceptos</span>}
                    </div>
                    <h3>{v.title}</h3>
                    <div className="video-actions">
                      <button className={`soft sm ${v.watched ? 'on' : ''}`} onClick={() => update((st) => { const x = st.videos.find((y) => y.id === v.id); if (x) x.watched = !x.watched })}>
                        {v.watched ? '✓ Visto' : 'Marcar visto'}
                      </button>
                      <button className="link sm" onClick={() => setEditing(v)}>Editar</button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <Empty>No hay videos con este filtro.</Empty>
        )}
      </Card>
      {editing && <VideoForm initial={editing} onClose={() => setEditing(null)} />}
      {studying && <Study video={studying} onClose={() => setStudying(null)} />}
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
      else st.videos.unshift({ ...v, id: uid() })
    })
    onClose()
  }
  const remove = () => {
    if (!confirm('¿Quitar este video de la biblioteca?')) return
    update((st) => { st.videos = st.videos.filter((x) => x.id !== v.id) })
    onClose()
  }
  return (
    <Modal title={exists ? 'Editar video' : 'Añadir video'} onClose={onClose}>
      <div className="form">
        <label>Título<input autoFocus value={v.title} onChange={(e) => set('title', e.target.value)} /></label>
        <label>Enlace<input value={v.url} onChange={(e) => set('url', e.target.value)} placeholder="YouTube, Patreon o local:nombre.mp4" /></label>
        <div className="row2">
          <label>Fuente<input value={v.source} onChange={(e) => set('source', e.target.value)} /></label>
          <label>Categoría<input value={v.category} onChange={(e) => set('category', e.target.value)} /></label>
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

function Study({ video, onClose }: { video: Video; onClose: () => void }) {
  const s = useStore()
  const v = s.videos.find((x) => x.id === video.id) || video
  const [fileUrl, setFileUrl] = useState<string | null>(null)
  const [adding, setAdding] = useState<ReturnType<typeof blankConcept> | null>(null)
  const playerRef = useRef<HTMLVideoElement>(null)
  const yt = youtubeId(v.url)
  const concepts = s.concepts.filter((c) => c.videoUrl === v.url)

  const addConcept = () => {
    const t = playerRef.current ? fmtTime(playerRef.current.currentTime) : ''
    playerRef.current?.pause()
    setAdding(blankConcept({ videoUrl: v.url, videoTime: t, source: v.source, category: v.category }))
  }

  return (
    <Modal title={v.title} onClose={onClose} wide>
      <div className="study">
        <div className="study-player">
          {yt ? (
            <iframe src={`https://www.youtube.com/embed/${yt}`} title={v.title} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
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
              <a className="btn" href={v.url} target="_blank" rel="noreferrer">Abrir video en otra pestaña ↗</a>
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
          <button className="btn wide" onClick={addConcept}>+ Concepto{fileUrl ? ' en este minuto' : ''}</button>
          <label className="small">Notas del video
            <textarea rows={4} value={v.notes} onChange={(e) => update((st) => { const x = st.videos.find((y) => y.id === v.id); if (x) x.notes = e.target.value })} />
          </label>
          <button className={`soft wide ${v.watched ? 'on' : ''}`} onClick={() => update((st) => { const x = st.videos.find((y) => y.id === v.id); if (x) x.watched = !x.watched })}>
            {v.watched ? '✓ Visto' : 'Marcar como visto'}
          </button>
        </aside>
      </div>
      {adding && <ConceptForm initial={adding} onClose={() => setAdding(null)} />}
    </Modal>
  )
}
