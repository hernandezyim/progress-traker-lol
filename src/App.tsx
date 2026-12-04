import { useEffect, useState } from 'react'
import { useStore } from './lib/store'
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

export type View = 'hoy' | 'aprender' | 'partidas' | 'matchups' | 'biblioteca' | 'stats' | 'ajustes'

const NAV: { id: View; label: string; icon: string }[] = [
  { id: 'hoy', label: 'Hoy', icon: '⌂' },
  { id: 'aprender', label: 'Aprender', icon: '◆' },
  { id: 'partidas', label: 'Partidas', icon: '☰' },
  { id: 'matchups', label: 'Matchups', icon: '⚔' },
  { id: 'biblioteca', label: 'Biblioteca', icon: '▶' },
  { id: 'stats', label: 'Stats', icon: '◎' },
  { id: 'ajustes', label: 'Ajustes', icon: '⚙' },
]

const fromHash = (): View => {
  const h = location.hash.slice(1) as View
  return NAV.some((n) => n.id === h) ? h : 'hoy'
}

export default function App() {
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
        {view === 'biblioteca' && <Library />}
        {view === 'stats' && <Stats />}
        {view === 'ajustes' && <Settings />}
      </main>
      <button className="fab" onClick={logGame} aria-label="Registrar partida">+</button>
      {logging && <GameForm onClose={() => setLogging(false)} />}
    </div>
  )
}
