import { useEffect, useState } from 'react'
import { useSession, useStore } from './lib/store'
import { login } from './lib/firebase'
import { DriveImport } from './views/DriveImport'
import { Vods } from './views/Vods'
import { dueReviews } from './lib/learning'
import { Today } from './views/Today'
import { Learn } from './views/Learn'
import { Games } from './views/Games'
import { Matchups } from './views/Matchups'
import { Library } from './views/Library'
import { Stats } from './views/Stats'
import { Settings } from './views/Settings'
import { GameForm } from './components/GameForm'
import { ChampIcon } from './components/ui'

export type View = 'hoy' | 'aprender' | 'partidas' | 'matchups' | 'biblioteca' | 'vods' | 'drive' | 'stats' | 'ajustes'

const NAV: { id: View; label: string; icon: string }[] = [
  { id: 'hoy', label: 'Hoy', icon: '⌂' },
  { id: 'aprender', label: 'Aprender', icon: '◆' },
  { id: 'partidas', label: 'Partidas', icon: '☰' },
  { id: 'matchups', label: 'Matchups', icon: '⚔' },
  { id: 'vods', label: 'VODs Vlad', icon: '🩸' },
  { id: 'biblioteca', label: 'Biblioteca', icon: '▶' },
  { id: 'drive', label: 'Drive', icon: '☁' },
  { id: 'stats', label: 'Stats', icon: '◎' },
  { id: 'ajustes', label: 'Ajustes', icon: '⚙' },
]

const fromHash = (): View => {
  const h = location.hash.slice(1) as View
  return NAV.some((n) => n.id === h) ? h : 'hoy'
}

export default function App() {
  const session = useSession()
  if (session.status === 'loading') return <Splash text="Cargando tus datos…" />
  if (session.status === 'out') return <Login />
  if (session.error) return <Splash text={`Error al cargar: ${session.error}`} />
  return <Shell />
}

function Splash({ text }: { text: string }) {
  return (
    <div className="splash">
      <img src="./logo.png" alt="" />
      <p className="muted">{text}</p>
    </div>
  )
}

function Login() {
  const [err, setErr] = useState('')
  return (
    <div className="login">
      <div className="login-card">
        <img src="./logo.png" alt="" />
        <div className="kicker">SUPRO · LoL Hub</div>
        <h1>Tu centro para subir de liga</h1>
        <p className="muted">Conceptos con repaso espaciado, diario de partidas, matchups, tu ruta de videos y stats. Todo guardado en la nube con tu cuenta.</p>
        <button className="btn google" onClick={() => login().catch((e) => setErr(e.message))}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
          Entrar con Google
        </button>
        {err && <p className="bad small">{err}</p>}
      </div>
    </div>
  )
}

function Shell() {
  const s = useStore()
  const [view, setView] = useState<View>(fromHash)
  const [logging, setLogging] = useState(false)
  const reviews = dueReviews(s).length

  useEffect(() => {
    const onHash = () => setView(fromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (v: View) => {
    location.hash = v
    window.scrollTo({ top: 0 })
  }
  const logGame = () => setLogging(true)

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <img src="./logo.png" alt="" />
          <div>
            <b>SUPRO</b>
            <span>LoL Hub</span>
          </div>
        </div>
        <nav>
          {NAV.map((n) => (
            <button key={n.id} className={view === n.id ? 'on' : ''} onClick={() => go(n.id)}>
              <span className="nav-icon">{n.icon}</span>
              <span className="nav-label">{n.label}</span>
              {n.id === 'aprender' && reviews > 0 && <span className="badge">{reviews}</span>}
            </button>
          ))}
        </nav>
        <div className="side-profile">
          <ChampIcon name={s.settings.mainChampion} size={36} />
          <div>
            <b>{s.settings.playerName || 'Invocador'}</b>
            <span>{s.settings.mainChampion} · {s.settings.role}{s.settings.rank ? ` · ${s.settings.rank}` : ''}</span>
          </div>
        </div>
      </aside>
      <main className="main">
        {view === 'hoy' && <Today go={go} logGame={logGame} />}
        {view === 'aprender' && <Learn />}
        {view === 'partidas' && <Games logGame={logGame} />}
        {view === 'matchups' && <Matchups />}
        {view === 'vods' && <Vods />}
        {view === 'biblioteca' && <Library go={go} />}
        {view === 'drive' && <DriveImport />}
        {view === 'stats' && <Stats />}
        {view === 'ajustes' && <Settings />}
      </main>
      <button className="fab" onClick={logGame} aria-label="Registrar partida">+</button>
      {logging && <GameForm onClose={() => setLogging(false)} />}
    </div>
  )
}
