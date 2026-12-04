import { useRef } from 'react'
import type { Settings as S } from '../types'
import { exportBackup, importBackup, resetAll, update, useSession, useStore } from '../lib/store'
import { logout } from '../lib/firebase'
import { LEAGUES } from '../lib/leagues'
import { Card, ChampionInput, PageHead } from '../components/ui'

export function Settings() {
  const s = useStore()
  const { user } = useSession()
  const fileRef = useRef<HTMLInputElement>(null)
  const set = <K extends keyof S>(k: K, v: S[K]) => update((st) => { st.settings[k] = v })
  const n = (v: string, min: number, max: number) => Math.max(min, Math.min(max, Number(v) || min))

  return (
    <div className="page">
      <PageHead kicker="Configuración" title="Ajustes" sub="Tus datos se guardan en la nube (Firebase) con tu cuenta de Google: los ves igual en el PC y en el móvil." />
      <div className="grid-2">
        <Card title="Cuenta">
          <div className="account">
            {user?.photoURL && <img src={user.photoURL} alt="" referrerPolicy="no-referrer" />}
            <div>
              <b>{user?.displayName}</b>
              <div className="muted small">{user?.email}</div>
            </div>
            <span className="spacer" />
            <button className="soft" onClick={() => logout()}>Cerrar sesión</button>
          </div>
          <p className="muted small">La liga filtra conceptos y videos: solo ves lo que aplica a tu nivel (puedes cambiar el filtro en cada pantalla).</p>
        </Card>
        <Card title="Perfil">
          <div className="form">
            <label>Nombre / Riot ID<input value={s.settings.playerName} onChange={(e) => set('playerName', e.target.value)} placeholder="Ej: Yim" /></label>
            <div className="row2">
              <label>Main<ChampionInput value={s.settings.mainChampion} onChange={(v) => set('mainChampion', v)} /></label>
              <label>Rol
                <select value={s.settings.role} onChange={(e) => set('role', e.target.value)}>
                  {['TOP', 'JUNGLA', 'MID', 'ADC', 'SUPPORT'].map((r) => <option key={r}>{r}</option>)}
                </select>
              </label>
            </div>
            <div className="row2">
              <label>Tu liga actual
                <select value={LEAGUES.find((l) => s.settings.rank.startsWith(l)) || ''} onChange={(e) => set('rank', e.target.value)}>
                  <option value="">—</option>{LEAGUES.slice(1).map((l) => <option key={l}>{l}</option>)}
                </select>
              </label>
              <label>Meta
                <select value={LEAGUES.find((l) => s.settings.goal.startsWith(l)) || ''} onChange={(e) => set('goal', e.target.value)}>
                  <option value="">—</option>{LEAGUES.slice(1).map((l) => <option key={l}>{l}</option>)}
                </select>
              </label>
            </div>
          </div>
        </Card>
        <Card title="Método de aprendizaje">
          <div className="form">
            <div className="row2">
              <label>Conceptos activos a la vez<input type="number" min={1} max={5} value={s.settings.maxActive} onChange={(e) => set('maxActive', n(e.target.value, 1, 5))} /></label>
              <label>Partidas para dominar<input type="number" min={1} max={20} value={s.settings.repsToMaster} onChange={(e) => set('repsToMaster', n(e.target.value, 1, 20))} /></label>
            </div>
            <div className="row2">
              <label>Máx. partidas por sesión<input type="number" min={1} max={20} value={s.settings.sessionMaxGames} onChange={(e) => set('sessionMaxGames', n(e.target.value, 1, 20))} /></label>
              <label>Derrotas seguidas = descanso<input type="number" min={1} max={10} value={s.settings.lossStreakBreak} onChange={(e) => set('lossStreakBreak', n(e.target.value, 1, 10))} /></label>
            </div>
            <p className="muted small">Recomendado: 2 conceptos a la vez y 5 partidas para dominarlos. Más que eso y no se queda nada.</p>
          </div>
        </Card>
        <Card title="Copia de seguridad">
          <p className="muted small">Tus datos ya están en la nube. Además puedes descargar un archivo con todo (conceptos, partidas, matchups, videos) por si acaso.</p>
          <div className="form-actions">
            <button className="btn" onClick={exportBackup}>Descargar copia</button>
            <button className="soft" onClick={() => fileRef.current?.click()}>Restaurar copia</button>
          </div>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            try { importBackup(await f.text()); alert('Copia restaurada') } catch (err) { alert((err as Error).message) }
            e.target.value = ''
          }} />
        </Card>
        <Card title="Zona peligrosa">
          <p className="muted small">Borra todo tu progreso en la nube y vuelve a los conceptos iniciales. No se puede deshacer (descarga una copia antes).</p>
          <button className="danger" onClick={() => confirm('¿Seguro? Se borrará todo tu progreso.') && resetAll()}>Reiniciar todo</button>
        </Card>
      </div>
    </div>
  )
}
