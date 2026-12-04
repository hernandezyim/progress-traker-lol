import { useState } from 'react'
import type { Game } from '../types'
import { useStore } from '../lib/store'
import { fmtDate, norm } from '../lib/util'
import { Card, ChampIcon, Empty, PageHead } from '../components/ui'
import { GameForm } from '../components/GameForm'

export function Games({ logGame }: { logGame: () => void }) {
  const s = useStore()
  const [editing, setEditing] = useState<Game | null>(null)
  const [q, setQ] = useState('')
  const [res, setRes] = useState<'all' | 'win' | 'loss'>('all')
  const name = (id: string) => s.concepts.find((c) => c.id === id)?.title || 'Concepto borrado'

  const list = [...s.games].reverse().filter((g) =>
    (res === 'all' || g.result === res) &&
    (!q || norm(`${g.champion} ${g.enemy} ${g.notes} ${g.mistakes.join(' ')}`).includes(norm(q))),
  )

  return (
    <div className="page">
      <PageHead kicker="Diario" title="Partidas" sub="Cada partida registrada alimenta tus stats, tus conceptos y tus matchups." actions={<button className="btn" onClick={logGame}>+ Registrar partida</button>} />
      <Card>
        <div className="toolbar">
          <div className="tabs">
            {(['all', 'win', 'loss'] as const).map((r) => (
              <button key={r} className={res === r ? 'on' : ''} onClick={() => setRes(r)}>{r === 'all' ? 'Todas' : r === 'win' ? 'Victorias' : 'Derrotas'}</button>
            ))}
          </div>
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar campeón, error, nota…" />
        </div>
        {list.length ? (
          <div className="game-list">
            {list.map((g) => (
              <article key={g.id} className={`game ${g.result}`} onClick={() => setEditing(g)}>
                <div className="game-champs">
                  <ChampIcon name={g.champion} size={40} />
                  <span className="vs">vs</span>
                  <ChampIcon name={g.enemy} size={32} />
                </div>
                <div className="game-main">
                  <div className="game-title">
                    <strong>{g.champion}</strong> vs {g.enemy || '?'}
                    <span className="muted small">{fmtDate(g.date)} · {g.role}</span>
                  </div>
                  <div className="game-line muted small">
                    {g.kills ?? '-'}/{g.deaths ?? '-'}/{g.assists ?? '-'}
                    {g.cs != null && ` · ${g.cs} CS`}
                    {g.cs != null && g.minutes ? ` (${(g.cs / g.minutes).toFixed(1)}/min)` : ''}
                    {g.lpDelta != null && ` · ${g.lpDelta >= 0 ? '+' : ''}${g.lpDelta} LP`}
                  </div>
                  {(g.checks.length > 0 || g.mistakes.length > 0) && (
                    <div className="chips small">
                      {g.checks.map((c) => <span key={c.conceptId} className={`chip ${c.applied ? 'yes' : 'no'}`}>{c.applied ? '✓' : '✗'} {name(c.conceptId)}</span>)}
                      {g.mistakes.map((m) => <span key={m} className="chip mistake">{m}</span>)}
                    </div>
                  )}
                  {g.notes && <p className="game-notes">{g.notes}</p>}
                </div>
                <span className={`result-badge ${g.result}`}>{g.result === 'win' ? 'V' : 'D'}</span>
              </article>
            ))}
          </div>
        ) : (
          <Empty>{s.games.length ? 'Ninguna partida con este filtro.' : 'Todavía no registraste partidas.'}</Empty>
        )}
      </Card>
      {editing && <GameForm initial={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
