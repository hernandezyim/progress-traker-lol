import { useEffect, useMemo, useState } from 'react'
import { cachedDriveToken, connectDrive } from '../lib/firebase'
import { guessChampion, listDrive, parseTab, readSpreadsheet, type DriveFile, type ParsedTab, type TabKind } from '../lib/drive'
import { update, useStore } from '../lib/store'
import { useChampions } from '../lib/champions'
import { norm, todayIso } from '../lib/util'
import { Card, ChampionInput, Empty, PageHead } from '../components/ui'

const KIND_LABEL: Record<TabKind, string> = { matchups: 'Matchups', concepts: 'Conceptos', links: 'Videos/guías', ignore: 'Ignorar' }

const cleanTitle = (name: string) => name.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim()

export function DriveImport() {
  const s = useStore()
  const champs = useChampions()
  const [token, setToken] = useState<string | null>(cachedDriveToken())
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [files, setFiles] = useState<{ sheets: DriveFile[]; videos: DriveFile[]; folders: Map<string, string> } | null>(null)
  const [pickedVideos, setPickedVideos] = useState<Set<string>>(new Set())
  const [analyzed, setAnalyzed] = useState<Record<string, ParsedTab[]>>({})
  const [done, setDone] = useState<string[]>([])

  const importedDrive = useMemo(() => new Set(s.videos.map((v) => v.driveId).filter(Boolean)), [s.videos])

  const run = async <T,>(label: string, fn: () => Promise<T>) => {
    setBusy(label)
    setError('')
    try {
      return await fn()
    } catch (e) {
      setError((e as Error).message)
      if (/caduc|401/.test((e as Error).message)) setToken(null)
    } finally {
      setBusy('')
    }
  }

  useEffect(() => {
    if (token && !files) void run('Leyendo tu Drive…', async () => setFiles(await listDrive(token)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  const connect = () => run('Esperando permiso de Google…', async () => setToken(await connectDrive()))

  const importVideos = () => {
    if (!files) return
    const chosen = files.videos.filter((f) => pickedVideos.has(f.id)).sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }))
    update((st) => {
      let next = Math.max(0, ...st.videos.filter((v) => (v.order ?? 0) < 1000).map((v) => v.order ?? 0)) + 1
      chosen.forEach((f) => {
        if (st.videos.some((v) => v.driveId === f.id)) return
        const folder = files.folders.get(f.parents?.[0] || '') || 'Drive'
        st.videos.push({
          id: `drive-${f.id}`, driveId: f.id, title: cleanTitle(f.name), url: `https://drive.google.com/file/d/${f.id}/view`,
          category: /vlad/i.test(folder + f.name) ? 'Vladimir' : folder,
          source: /elite|patreon/i.test(folder + f.name) ? 'Elite500' : 'Drive',
          watched: false, notes: '', addedAt: todayIso(), order: next++,
          sizeMb: f.size ? Math.round(Number(f.size) / 1e6) : undefined,
        })
      })
    })
    setDone((d) => [...d, `${chosen.length} videos añadidos a tu Biblioteca`])
    setPickedVideos(new Set())
  }

  const analyze = (f: DriveFile) =>
    run(`Leyendo “${f.name}”…`, async () => {
      const tabs = await readSpreadsheet(token!, f.id)
      const names = champs?.list.map((c) => c.name) || []
      setAnalyzed((a) => ({ ...a, [f.id]: tabs.map((t) => parseTab(t, guessChampion(names, t.title, f.name) || s.settings.mainChampion, f.name)) }))
    })

  const setTab = (fileId: string, i: number, patch: Partial<ParsedTab>) =>
    setAnalyzed((a) => ({ ...a, [fileId]: a[fileId].map((t, j) => (j === i ? { ...t, ...patch } : t)) }))

  const importSheet = (f: DriveFile) => {
    const tabs = analyzed[f.id] || []
    let mu = 0, co = 0, li = 0
    update((st) => {
      for (const t of tabs) {
        if (t.kind === 'matchups') {
          for (const m0 of t.matchups) {
            const id = `${norm(t.champion)}-${norm(m0.enemy)}`
            const m = { ...m0, id, myChampion: t.champion }
            const prev = st.matchups.find((x) => x.id === id)
            if (!prev) { st.matchups.push(m); mu++; continue }
            if (m.tips && !prev.tips.includes(m.tips.slice(0, 40))) prev.tips = prev.tips ? `${prev.tips}\n\n— ${f.name}:\n${m.tips}` : m.tips
            prev.difficulty ||= m.difficulty
            prev.runes ||= m.runes
            prev.build ||= m.build
            prev.videoUrl ||= m.videoUrl
            mu++
          }
        }
        if (t.kind === 'concepts') {
          const seen = new Set(st.concepts.map((c) => norm(c.title) + '|' + norm(c.rule).slice(0, 30)))
          for (const c of t.concepts) {
            const key = norm(c.title) + '|' + norm(c.rule).slice(0, 30)
            const existing = st.concepts.find((x) => norm(x.title) === norm(c.title))
            if (existing && !existing.eloMin && c.eloMin) existing.eloMin = c.eloMin
            if (seen.has(key) || existing) continue
            st.concepts.push(c)
            seen.add(key)
            co++
          }
        }
        if (t.kind === 'links') {
          let next = Math.max(1000, ...st.videos.map((v) => v.order ?? 0)) + 1
          for (const v of t.links) {
            if (st.videos.some((x) => x.url === v.url)) continue
            st.videos.push({ ...v, order: next++ })
            li++
          }
        }
      }
    })
    setDone((d) => [...d, `“${f.name}”: ${mu} matchups, ${co} conceptos nuevos, ${li} videos/guías`])
    setAnalyzed((a) => { const n = { ...a }; delete n[f.id]; return n })
  }

  const byFolder = useMemo(() => {
    const map = new Map<string, DriveFile[]>()
    files?.videos.forEach((v) => {
      const k = files.folders.get(v.parents?.[0] || '') || 'Sin carpeta'
      map.set(k, [...(map.get(k) || []), v])
    })
    return [...map.entries()]
  }, [files])

  const lolSheets = files?.sheets.filter((f) => /lol|league|matchup|vlad|grial|elite|guide|guia|champion|spreadsheet|tracker/i.test(f.name)) || []
  const otherSheets = files?.sheets.filter((f) => !lolSheets.includes(f)) || []

  return (
    <div className="page">
      <PageHead
        kicker="Google Drive"
        title="Importar de Drive"
        sub="Trae a la app tus hojas de matchups, el Santo Grial, guías y los videos de Patreon que subiste a Drive. Solo lectura: la app nunca cambia ni borra nada de tu Drive."
        actions={token ? <button className="soft" onClick={() => { setFiles(null); void run('Leyendo tu Drive…', async () => setFiles(await listDrive(token))) }}>Actualizar lista</button> : undefined}
      />
      {error && <div className="alert bad">{error}</div>}
      {done.length > 0 && <div className="alert good">{done.map((d) => <div key={d}>✓ {d}</div>)}</div>}
      {busy && <div className="alert info">{busy}</div>}

      {!token ? (
        <Card title="Conectar Drive">
          <p className="muted">
            Google te pedirá permiso de <b>solo lectura</b> sobre tu Drive. Como la app es personal y no está verificada por Google,
            verás un aviso “Google no verificó esta app”: pulsa <b>Configuración avanzada → Ir a supro-lol-hub</b>.
          </p>
          <div className="form-actions"><button className="btn" onClick={connect} disabled={!!busy}>Conectar Google Drive</button></div>
        </Card>
      ) : !files ? (
        <Card><Empty>Leyendo tu Drive…</Empty></Card>
      ) : (
        <>
          <Card title={`Videos en tu Drive (${files.videos.length})`} aside={pickedVideos.size > 0 && <button className="btn sm" onClick={importVideos}>Añadir {pickedVideos.size} a la Biblioteca</button>}>
            {byFolder.length ? byFolder.map(([folder, vids]) => (
              <div key={folder} className="drive-group">
                <div className="sub-title">📁 {folder}</div>
                <ul className="drive-list">
                  {vids.map((v) => {
                    const have = importedDrive.has(v.id)
                    return (
                      <li key={v.id} className={have ? 'have' : ''}>
                        <label>
                          <input type="checkbox" disabled={have} checked={have || pickedVideos.has(v.id)} onChange={() => setPickedVideos((p) => { const n = new Set(p); n.has(v.id) ? n.delete(v.id) : n.add(v.id); return n })} />
                          <span>{cleanTitle(v.name)}</span>
                        </label>
                        <span className="muted small">{v.size ? `${(Number(v.size) / 1e9).toFixed(1)} GB` : ''}{have ? ' · ya en la Biblioteca' : ''}</span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )) : <Empty>No encontré videos en tu Drive.</Empty>}
          </Card>

          <Card title={`Hojas de cálculo (${files.sheets.length})`}>
            {[...lolSheets, ...otherSheets].map((f) => {
              const tabs = analyzed[f.id]
              return (
                <div key={f.id} className="sheet-row">
                  <div className="sheet-head">
                    <div>
                      <b>{f.name}</b>
                      <div className="muted small">{f.owners?.[0]?.displayName || ''}{f.modifiedTime ? ` · ${f.modifiedTime.slice(0, 10)}` : ''}</div>
                    </div>
                    {!tabs && <button className="soft sm" disabled={!!busy} onClick={() => analyze(f)}>Analizar</button>}
                    {tabs && <button className="btn sm" onClick={() => importSheet(f)}>Importar</button>}
                  </div>
                  {tabs && (
                    <table className="tabs-table">
                      <thead><tr><th>Pestaña</th><th>Tipo</th><th>Campeón</th><th>Detectado</th></tr></thead>
                      <tbody>
                        {tabs.map((t, i) => (
                          <tr key={t.title} className={t.kind === 'ignore' ? 'muted' : ''}>
                            <td>{t.title}</td>
                            <td>
                              <select value={t.kind} onChange={(e) => setTab(f.id, i, { kind: e.target.value as TabKind })}>
                                {(Object.keys(KIND_LABEL) as TabKind[]).filter((k) => k === 'ignore' || (k === 'matchups' ? t.matchups.length : k === 'concepts' ? t.concepts.length : t.links.length)).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
                              </select>
                            </td>
                            <td>{t.kind === 'matchups' ? <ChampionInput value={t.champion} onChange={(v) => setTab(f.id, i, { champion: v })} /> : '—'}</td>
                            <td className="small">{t.matchups.length ? `${t.matchups.length} matchups ` : ''}{t.concepts.length ? `${t.concepts.length} conceptos ` : ''}{t.links.length ? `${t.links.length} enlaces` : ''}{!t.matchups.length && !t.concepts.length && !t.links.length ? 'nada reconocible' : ''}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )
            })}
          </Card>
        </>
      )}
    </div>
  )
}
