import { useStore } from '../lib/store'
import { pct } from '../lib/util'
import { Bar, Card, ChampIcon, Empty, PageHead, Stat } from '../components/ui'
import type { Game } from '../types'

function groupWR(games: Game[], key: (g: Game) => string) {
  const map = new Map<string, { w: number; n: number }>()
  games.forEach((g) => {
    const k = key(g)
    if (!k) return
    const e = map.get(k) || { w: 0, n: 0 }
    e.n++
    if (g.result === 'win') e.w++
    map.set(k, e)
  })
  return [...map.entries()].sort((a, b) => b[1].n - a[1].n)
}

function LpChart({ games }: { games: Game[] }) {
  const pts = games.filter((g) => g.lpDelta != null)
  if (pts.length < 2) return <Empty>Registra el LP de tus partidas para ver la curva.</Empty>
  let acc = 0
  const values = [0, ...pts.map((g) => (acc += g.lpDelta!))]
  const min = Math.min(...values), max = Math.max(...values)
  const W = 600, H = 160, span = max - min || 1
  const xy = values.map((v, i) => [(i / (values.length - 1)) * W, H - ((v - min) / span) * (H - 20) - 10])
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const zeroY = H - ((0 - min) / span) * (H - 20) - 10
  return (
    <svg className="lp-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`LP neto ${acc}`}>
      <line x1="0" x2={W} y1={zeroY} y2={zeroY} className="zero" />
      <path d={`${d} L${W},${H} L0,${H} Z`} className="area" />
      <path d={d} className="line" />
    </svg>
  )
}

export function Stats() {
  const s = useStore()
  const g = s.games
  if (!g.length)
    return (
      <div className="page">
        <PageHead kicker="Análisis" title="Stats" />
        <Card><Empty>Cuando registres partidas aquí verás tu winrate por campeón, matchup, estado de ánimo, tus errores más repetidos y qué conceptos aplicas de verdad.</Empty></Card>
      </div>
    )

  const wins = g.filter((x) => x.result === 'win').length
  const last20 = g.slice(-20)
  const w20 = last20.filter((x) => x.result === 'win').length
  const lp = g.reduce((a, x) => a + (x.lpDelta || 0), 0)
  const kdaGames = g.filter((x) => x.kills != null && x.deaths != null)
  const kda = kdaGames.length ? kdaGames.reduce((a, x) => a + ((x.kills || 0) + (x.assists || 0)) / Math.max(1, x.deaths || 0), 0) / kdaGames.length : null
  const csGames = g.filter((x) => x.cs && x.minutes)
  const csMin = csGames.length ? csGames.reduce((a, x) => a + x.cs! / x.minutes!, 0) / csGames.length : null

  const byChamp = groupWR(g, (x) => x.champion)
  const byEnemy = groupWR(g, (x) => x.enemy).slice(0, 12)
  const MOOD = ['', '😡', '😕', '😐', '🙂', '😎']
  const byMood = groupWR(g, (x) => String(x.mood)).sort((a, b) => Number(a[0]) - Number(b[0]))

  const mistakes = new Map<string, number>()
  g.forEach((x) => x.mistakes.forEach((m) => mistakes.set(m, (mistakes.get(m) || 0) + 1)))
  const topMistakes = [...mistakes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)
  const maxMistake = topMistakes[0]?.[1] || 1

  const conceptRate = s.concepts
    .filter((c) => c.reps + c.fails > 0)
    .map((c) => ({ c, rate: pct(c.reps, c.reps + c.fails), n: c.reps + c.fails }))
    .sort((a, b) => a.rate - b.rate)

  return (
    <div className="page">
      <PageHead kicker="Análisis" title="Stats" sub={`${g.length} partidas registradas`} />
      <div className="stats-row">
        <Stat label="Winrate total" value={`${pct(wins, g.length)}%`} hint={`${wins}V ${g.length - wins}D`} tone={wins * 2 >= g.length ? 'good' : 'bad'} />
        <Stat label="Últimas 20" value={`${pct(w20, last20.length)}%`} hint={`${w20}V ${last20.length - w20}D`} tone={w20 * 2 >= last20.length ? 'good' : 'bad'} />
        <Stat label="LP neto" value={`${lp >= 0 ? '+' : ''}${lp}`} tone={lp >= 0 ? 'good' : 'bad'} />
        <Stat label="KDA medio" value={kda ? kda.toFixed(2) : '—'} />
        <Stat label="CS/min" value={csMin ? csMin.toFixed(1) : '—'} tone={csMin ? (csMin >= 7 ? 'good' : 'warn') : undefined} hint="meta: 7+" />
      </div>

      <div className="grid-2">
        <Card title="Curva de LP"><LpChart games={g} /></Card>
        <Card title="Racha (últimas 30)">
          <div className="streak">
            {g.slice(-30).map((x) => <span key={x.id} className={`sq ${x.result}`} title={`${x.date} ${x.champion} vs ${x.enemy}`} />)}
          </div>
          <div className="sub-title">Winrate por estado de ánimo</div>
          <ul className="bars">
            {byMood.map(([m, e]) => (
              <li key={m}><span>{MOOD[Number(m)]}</span><Bar value={pct(e.w, e.n)} tone={e.w * 2 >= e.n ? 'good' : 'bad'} /><b>{pct(e.w, e.n)}%</b><small>{e.n}</small></li>
            ))}
          </ul>
        </Card>
        <Card title="Por campeón">
          <ul className="bars">
            {byChamp.map(([c, e]) => (
              <li key={c}><span className="with-icon"><ChampIcon name={c} size={22} />{c}</span><Bar value={pct(e.w, e.n)} tone={e.w * 2 >= e.n ? 'good' : 'bad'} /><b>{pct(e.w, e.n)}%</b><small>{e.n}</small></li>
            ))}
          </ul>
        </Card>
        <Card title="Rivales más jugados">
          <ul className="bars">
            {byEnemy.map(([c, e]) => (
              <li key={c}><span className="with-icon"><ChampIcon name={c} size={22} />{c}</span><Bar value={pct(e.w, e.n)} tone={e.w * 2 >= e.n ? 'good' : 'bad'} /><b>{pct(e.w, e.n)}%</b><small>{e.n}</small></li>
            ))}
          </ul>
        </Card>
        <Card title="Errores que más repites">
          {topMistakes.length ? (
            <ul className="bars">
              {topMistakes.map(([m, n]) => (
                <li key={m}><span>{m}</span><Bar value={(n / maxMistake) * 100} tone="bad" /><b>{n}×</b><small>{pct(n, g.length)}%</small></li>
              ))}
            </ul>
          ) : <Empty>Marca errores al registrar partidas.</Empty>}
          {topMistakes[0] && <p className="muted small">Tu error #1 es “{topMistakes[0][0]}”. ¿Hay un concepto en tu tracker que lo ataque? Ponlo a practicar.</p>}
        </Card>
        <Card title="¿Aplicas lo que practicas?">
          {conceptRate.length ? (
            <ul className="bars">
              {conceptRate.slice(0, 10).map(({ c, rate, n }) => (
                <li key={c.id}><span>{c.title}</span><Bar value={rate} tone={rate >= 70 ? 'good' : rate >= 40 ? 'warn' : 'bad'} /><b>{rate}%</b><small>{n}</small></li>
              ))}
            </ul>
          ) : <Empty>Marca “Sí / Lo olvidé” en tus conceptos al registrar partidas.</Empty>}
        </Card>
      </div>
    </div>
  )
}
