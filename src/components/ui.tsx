import { useEffect, type ReactNode } from 'react'
import { champIcon, useChampions } from '../lib/champions'

export function Card({ title, aside, children, className = '' }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || aside) && (
        <header className="card-head">
          {title && <h2>{title}</h2>}
          {aside && <div className="card-aside">{aside}</div>}
        </header>
      )}
      {children}
    </section>
  )
}

export function PageHead({ kicker, title, sub, actions }: { kicker: string; title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <div className="kicker">{kicker}</div>
        <h1>{title}</h1>
        {sub && <p className="sub">{sub}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: 'good' | 'bad' | 'warn' }) {
  return (
    <div className={`stat ${tone || ''}`}>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  )
}

export function Bar({ value, tone }: { value: number; tone?: string }) {
  return (
    <div className="bar">
      <div className={`bar-fill ${tone || ''}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-label={title}>
        <header className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">✕</button>
        </header>
        {children}
      </div>
    </div>
  )
}

export function ChampIcon({ name, size = 32 }: { name: string; size?: number }) {
  const champs = useChampions()
  const src = champIcon(champs, name)
  return src ? (
    <img className="champ-icon" src={src} alt={name} width={size} height={size} loading="lazy" />
  ) : (
    <span className="champ-icon fallback" style={{ width: size, height: size }}>{name.slice(0, 2) || '?'}</span>
  )
}

export function ChampionInput({ value, onChange, placeholder, id }: { value: string; onChange: (v: string) => void; placeholder?: string; id?: string }) {
  const champs = useChampions()
  const listId = 'champ-list'
  return (
    <>
      <input id={id} list={listId} value={value} placeholder={placeholder || 'Campeón'} onChange={(e) => onChange(e.target.value)} />
      <datalist id={listId}>{champs?.list.map((c) => <option key={c.id} value={c.name} />)}</datalist>
    </>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}
