import { useMemo, useState } from 'react'
import type { Concept, ConceptStatus } from '../types'
import { useStore } from '../lib/store'
import { activeConcepts, dueReviews, STATUS_LABEL } from '../lib/learning'
import { norm, pct } from '../lib/util'
import { fitsLeague, LEAGUES, myLeague } from '../lib/leagues'
import { Bar, Card, Empty, PageHead } from '../components/ui'
import { blankConcept, ConceptCard, ConceptForm } from '../components/concepts'

type Filter = ConceptStatus | 'todos' | 'repaso'

export function Learn() {
  const s = useStore()
  const [filter, setFilter] = useState<Filter>('practicando')
  const [cat, setCat] = useState('Todas')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Concept | null>(null)
  const [limit, setLimit] = useState(30)
  const [league, setLeague] = useState<number>(myLeague(s.settings.rank))

  const categories = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>()
    s.concepts.forEach((c) => {
      const e = map.get(c.category) || { total: 0, done: 0 }
      e.total++
      if (c.status === 'dominado') e.done++
      map.set(c.category, e)
    })
    return [...map.entries()].sort((a, b) => b[1].total - a[1].total)
  }, [s.concepts])

  const due = dueReviews(s)
  const counts = {
    todos: s.concepts.length,
    nuevo: s.concepts.filter((c) => c.status === 'nuevo').length,
    practicando: activeConcepts(s).length,
    dominado: s.concepts.filter((c) => c.status === 'dominado').length,
    repaso: due.length,
  }

  const list = s.concepts.filter((c) => {
    if (filter === 'repaso' ? !due.includes(c) : filter !== 'todos' && c.status !== filter) return false
    if (cat !== 'Todas' && c.category !== cat) return false
    if (!fitsLeague(c.eloMin, league)) return false
    if (q && !norm(`${c.title} ${c.rule} ${c.notes || ''}`).includes(norm(q))) return false
    return true
  })
  const sorted = filter === 'nuevo' || filter === 'todos'
    ? [...list].sort((a, b) => Number(!!b.relearn) - Number(!!a.relearn) || Number(!!b.starred) - Number(!!a.starred) || a.level - b.level)
    : list

  const tabs: [Filter, string][] = [
    ['practicando', 'Practicando'], ['repaso', 'Repaso'], ['nuevo', STATUS_LABEL.nuevo], ['dominado', 'Dominados'], ['todos', 'Todos'],
  ]

  return (
    <div className="page">
      <PageHead
        kicker="Tracker de conceptos"
        title="Aprender"
        sub={`Máximo ${s.settings.maxActive} conceptos a la vez. Un concepto pasa a dominado tras aplicarlo en ${s.settings.repsToMaster} partidas, y después vuelve para repasarlo a los 3, 7, 21, 45 y 90 días.`}
        actions={<button className="btn" onClick={() => setEditing(blankConcept({ category: s.settings.mainChampion }))}>+ Nuevo concepto</button>}
      />

      <div className="cat-grid">
        <button className={`cat-chip ${cat === 'Todas' ? 'on' : ''}`} onClick={() => setCat('Todas')}>
          <span>Todas</span>
          <small>{counts.dominado}/{counts.todos}</small>
          <Bar value={pct(counts.dominado, counts.todos)} />
        </button>
        {categories.map(([name, e]) => (
          <button key={name} className={`cat-chip ${cat === name ? 'on' : ''}`} onClick={() => setCat(name)}>
            <span>{name}</span>
            <small>{e.done}/{e.total}</small>
            <Bar value={pct(e.done, e.total)} tone="good" />
          </button>
        ))}
      </div>

      <Card>
        <div className="toolbar">
          <div className="tabs">
            {tabs.map(([k, label]) => (
              <button key={k} className={filter === k ? 'on' : ''} onClick={() => { setFilter(k); setLimit(30) }}>
                {label} <span className="count">{counts[k]}</span>
              </button>
            ))}
          </div>
          <label className="inline-select">Liga
            <select value={league} onChange={(e) => setLeague(Number(e.target.value))}>
              {LEAGUES.map((l, i) => <option key={l} value={i}>{i ? l : 'Todas'}</option>)}
            </select>
          </label>
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar concepto…" />
        </div>

        {sorted.length ? (
          <div className="concept-grid">
            {sorted.slice(0, limit).map((c) => <ConceptCard key={c.id} c={c} onEdit={setEditing} />)}
          </div>
        ) : (
          <Empty>
            {filter === 'practicando'
              ? 'No tienes conceptos activos. Ve a “Por aprender” y elige uno o dos.'
              : filter === 'repaso'
                ? 'Nada que repasar hoy.'
                : 'No hay conceptos con este filtro.'}
          </Empty>
        )}
        {sorted.length > limit && (
          <button className="soft wide" onClick={() => setLimit((l) => l + 30)}>Mostrar más ({sorted.length - limit})</button>
        )}
      </Card>

      {editing && <ConceptForm initial={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
