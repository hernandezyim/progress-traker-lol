import { useState } from 'react'
import { update, useStore } from '../lib/store'
import { activeConcepts, dueReviews, suggestions } from '../lib/learning'
import { pct, todayIso } from '../lib/util'
import { Card, Empty, PageHead, Stat } from '../components/ui'
import { ConceptCard } from '../components/concepts'
import type { View } from '../App'

const PRE_GAME = [
  { id: 'pool', text: 'Juego un campeón de mi pool, sin experimentos' },
  { id: 'matchup', text: 'Leí la nota del matchup antes de cargar' },
  { id: 'wincon', text: 'Sé cuál es nuestra win condition y la suya' },
  { id: 'jungle', text: 'Pensé por dónde empieza el jungla rival' },
  { id: 'concepts', text: 'Repasé los conceptos que estoy practicando' },
  { id: 'mute', text: 'Chat silenciado / modo streamer activo' },
]

export function Today({ go, logGame }: { go: (v: View) => void; logGame: () => void }) {
  const s = useStore()
  const today = todayIso()
  const active = activeConcepts(s)
  const reviews = dueReviews(s)
  const next = suggestions(s, 2)
  const todays = s.games.filter((g) => g.date === today)
  const wins = todays.filter((g) => g.result === 'win').length
  let lossStreak = 0
  for (let i = todays.length - 1; i >= 0 && todays[i].result === 'loss'; i--) lossStreak++
  const stop = lossStreak >= s.settings.lossStreakBreak
  const limit = todays.length >= s.settings.sessionMaxGames
  const focus = s.dailyFocus.date === today ? s.dailyFocus.text : ''
  const [focusDraft, setFocusDraft] = useState(focus)
  const checks = s.preGameDone.date === today ? s.preGameDone.ids : []
  const mastered = s.concepts.filter((c) => c.status === 'dominado').length

  const toggleCheck = (id: string) =>
    update((st) => {
      const ids = st.preGameDone.date === today ? st.preGameDone.ids : []
      st.preGameDone = { date: today, ids: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] }
    })

  const hello = s.settings.playerName ? `Hola, ${s.settings.playerName}` : 'Tu sesión de hoy'

  return (
    <div className="page">
      <PageHead
        kicker={new Date().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}
        title={hello}
        sub="Pocos conceptos, bien aplicados. Practica 1-2 cosas por sesión y regístralas al acabar cada partida."
        actions={<button className="btn" onClick={logGame}>+ Registrar partida</button>}
      />

      {(stop || limit) && (
        <div className={`alert ${stop ? 'bad' : 'warn'}`}>
          {stop
            ? `Llevas ${lossStreak} derrotas seguidas. Regla del Santo Grial: descanso obligatorio. Levántate, agua, y vuelve en 20 min o mañana.`
            : `Ya jugaste ${todays.length} partidas hoy (tu límite es ${s.settings.sessionMaxGames}). A partir de aquí rindes peor: mejor revisar un replay.`}
        </div>
      )}

      <div className="stats-row">
        <Stat label="Partidas hoy" value={`${todays.length}/${s.settings.sessionMaxGames}`} hint={todays.length ? `${wins}V · ${todays.length - wins}D` : 'aún ninguna'} />
        <Stat label="WR hoy" value={todays.length ? `${pct(wins, todays.length)}%` : '—'} tone={todays.length ? (wins * 2 >= todays.length ? 'good' : 'bad') : undefined} />
        <Stat label="Practicando" value={`${active.length}/${s.settings.maxActive}`} hint="conceptos activos" />
        <Stat label="Dominados" value={mastered} hint={`de ${s.concepts.length} conceptos`} />
      </div>

      <div className="grid-main">
        <div className="col">
          <Card title="Enfoque de hoy" aside={focus && <button className="link sm" onClick={() => update((st) => { st.dailyFocus = { date: today, text: '' } })}>Cambiar</button>}>
            {focus ? (
              <p className="focus-text">“{focus}”</p>
            ) : (
              <form className="inline-form" onSubmit={(e) => { e.preventDefault(); if (focusDraft.trim()) update((st) => { st.dailyFocus = { date: today, text: focusDraft.trim() } }) }}>
                <input value={focusDraft} onChange={(e) => setFocusDraft(e.target.value)} placeholder="Ej: no morir antes del minuto 10 / CS 70 al 10" />
                <button className="btn">Fijar</button>
              </form>
            )}
          </Card>

          <Card title="Practicando ahora" aside={<button className="link sm" onClick={() => go('aprender')}>Ver todos →</button>}>
            {active.length ? (
              <div className="stack">{active.map((c) => <ConceptCard key={c.id} c={c} />)}</div>
            ) : (
              <Empty>No estás practicando nada. Empieza con una de las sugerencias de abajo.</Empty>
            )}
            {active.length < s.settings.maxActive && next.length > 0 && (
              <>
                <div className="sub-title">Siguiente sugerido</div>
                <div className="stack">{next.slice(0, s.settings.maxActive - active.length).map((c) => <ConceptCard key={c.id} c={c} compact />)}</div>
              </>
            )}
          </Card>

          {reviews.length > 0 && (
            <Card title={`Repasos pendientes (${reviews.length})`} aside={<span className="muted small">¿Lo sigues aplicando sin pensar?</span>}>
              <div className="stack">{reviews.slice(0, 4).map((c) => <ConceptCard key={c.id} c={c} compact />)}</div>
            </Card>
          )}
        </div>

        <div className="col">
          <Card title="Checklist pre-partida" aside={<span className="muted small">{checks.length}/{PRE_GAME.length}</span>}>
            <ul className="checklist">
              {PRE_GAME.map((p) => (
                <li key={p.id} className={checks.includes(p.id) ? 'done' : ''} onClick={() => toggleCheck(p.id)}>
                  <span className="box">{checks.includes(p.id) ? '✓' : ''}</span>
                  {p.text}
                </li>
              ))}
            </ul>
            {checks.length > 0 && <button className="link sm" onClick={() => update((st) => { st.preGameDone = { date: today, ids: [] } })}>Reiniciar para la siguiente</button>}
          </Card>

          <Card title="Partidas de hoy">
            {todays.length ? (
              <ul className="mini-games">
                {todays.map((g) => (
                  <li key={g.id}>
                    <span className={`dot ${g.result}`} />
                    <strong>{g.champion}</strong> vs {g.enemy || '?'}
                    <span className="muted">{g.kills ?? '-'}/{g.deaths ?? '-'}/{g.assists ?? '-'}</span>
                    {g.lpDelta != null && <span className={g.lpDelta >= 0 ? 'good' : 'bad'}>{g.lpDelta >= 0 ? '+' : ''}{g.lpDelta} LP</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Cuando acabes una partida, regístrala: 30 segundos que hacen que todo esto funcione.</Empty>
            )}
          </Card>

          <Card title="Reglas de sesión">
            <ul className="rules">
              <li>Máximo <b>{s.settings.sessionMaxGames}</b> rankeds tryhard por sesión.</li>
              <li><b>{s.settings.lossStreakBreak}</b> derrotas seguidas = descanso obligatorio.</li>
              <li>No juegues para “recuperar LP”.</li>
              <li>Después de una racha de victorias, cuidado con el piloto automático.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}
