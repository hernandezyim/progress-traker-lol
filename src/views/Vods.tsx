import { useState } from 'react'
import type { Video } from '../types'
import { update, useStore } from '../lib/store'
import { cachedDriveToken, connectDrive } from '../lib/firebase'
import { listDrive } from '../lib/drive'
import { todayIso } from '../lib/util'
import { Card, Empty, PageHead } from '../components/ui'
import { Study } from './Library'

const VOD_RE = /elite|patreon|vlad/i
const isVod = (v: Video) => !!v.driveId && (v.source === 'Elite500' || v.category === 'Vladimir')
const cleanTitle = (name: string) => name.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim()

export function Vods() {
  const s = useStore()
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null)
  const [playing, setPlaying] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'pending' | 'watched'>('all')

  const vods = s.videos.filter(isVod).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const shown = vods.filter((v) => filter === 'all' || (filter === 'watched') === v.watched)
  const seen = vods.filter((v) => v.watched).length
  const next = vods.find((v) => !v.watched)

  const sync = async () => {
    setMsg(null)
    try {
      setBusy('Conectando con Drive…')
      const token = cachedDriveToken() || (await connectDrive())
      setBusy('Buscando VODs en tu Drive…')
      const { videos, folders } = await listDrive(token)
      const found = videos
        .filter((f) => VOD_RE.test(`${folders.get(f.parents?.[0] || '') || ''} ${f.name}`))
        .sort((a, b) => (a.modifiedTime || '').localeCompare(b.modifiedTime || '') || a.name.localeCompare(b.name, 'es', { numeric: true }))
      let added = 0
      update((st) => {
        let order = Math.max(0, ...st.videos.filter((v) => (v.order ?? 0) < 1000).map((v) => v.order ?? 0)) + 1
        for (const f of found) {
          if (st.videos.some((v) => v.driveId === f.id)) continue
          st.videos.push({
            id: `drive-${f.id}`, driveId: f.id, title: cleanTitle(f.name), url: `https://drive.google.com/file/d/${f.id}/view`,
            category: 'Vladimir', source: 'Elite500', watched: false, notes: '', addedAt: todayIso(), order: order++,
            sizeMb: f.size ? Math.round(Number(f.size) / 1e6) : undefined,
          })
          added++
        }
      })
      setMsg({ tone: 'good', text: added ? `${added} VODs nuevos añadidos (${found.length} en total en tu Drive).` : `Todo al día: ${found.length} VODs en tu Drive.` })
    } catch (e) {
      setMsg({ tone: 'bad', text: (e as Error).message })
    } finally {
      setBusy('')
    }
  }

  const rename = (v: Video) => {
    const t = prompt('Nombre del VOD', v.title)
    if (t?.trim()) update((st) => { const x = st.videos.find((y) => y.id === v.id); if (x) x.title = t.trim() })
  }

  return (
    <div className="page">
      <PageHead
        kicker="Elite500 · Patreon"
        title="VODs de Vlad"
        sub={`${seen}/${vods.length} vistos. Los videos viven en tu Google Drive privado: súbelos a la carpeta de Elite500 y pulsa Sincronizar.`}
        actions={<button className="btn" onClick={sync} disabled={!!busy}>{busy || '⟳ Sincronizar con Drive'}</button>}
      />
      {msg && <div className={`alert ${msg.tone}`}>{msg.text}</div>}

      {next && (
        <div className="continue" onClick={() => setPlaying(next.id)}>
          <span className="continue-n">{vods.indexOf(next) + 1}</span>
          <div>
            <div className="kicker">Siguiente VOD</div>
            <strong>{next.title}</strong>
          </div>
          <span className="btn sm">▶ Ver</span>
        </div>
      )}

      <Card>
        <div className="toolbar">
          <div className="tabs">
            {(['all', 'pending', 'watched'] as const).map((k) => (
              <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{k === 'all' ? 'Todos' : k === 'pending' ? 'Por ver' : 'Vistos'}</button>
            ))}
          </div>
        </div>
        {shown.length ? (
          <div className="vod-grid">
            {shown.map((v) => {
              const n = s.concepts.filter((c) => c.videoUrl === v.url).length
              return (
                <article key={v.id} className={`vod ${v.watched ? 'watched' : ''}`}>
                  <button className="vod-thumb" onClick={() => setPlaying(v.id)}>
                    <span className="vod-n">{v.watched ? '✓' : vods.indexOf(v) + 1}</span>
                    <span className="vod-play">▶</span>
                    {v.sizeMb ? <span className="vod-size">{(v.sizeMb / 1000).toFixed(1)} GB</span> : null}
                  </button>
                  <div className="video-body">
                    <h3>{v.title}</h3>
                    <div className="video-actions">
                      {n > 0 && <span className="pill good">{n} conceptos</span>}
                      <button className="link sm" onClick={() => rename(v)}>Renombrar</button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <Empty>
            {vods.length ? 'Nada con este filtro.' : (
              <>
                Aún no hay VODs. Descarga los videos de Patreon, súbelos a tu carpeta de Drive
                <b> “Vladimir guia de pago elite500”</b> y pulsa <b>Sincronizar con Drive</b>.
              </>
            )}
          </Empty>
        )}
      </Card>
      {playing && <Study id={playing} order={vods} onChange={setPlaying} onClose={() => setPlaying(null)} />}
    </div>
  )
}
