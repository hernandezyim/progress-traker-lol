import { norm } from './util'

/** League ladder used for "liga" filters. Index 0 = applies to every league. */
export const LEAGUES = ['Todas', 'Hierro', 'Bronce', 'Plata', 'Oro', 'Platino', 'Esmeralda', 'Diamante', 'Master+'] as const

export const leagueLabel = (i?: number) => (!i ? 'Todas las ligas' : `${LEAGUES[i]}+`)

const ALIASES: [RegExp, number][] = [
  [/todos|todas|all|cualquier/, 0],
  [/iron|hierro/, 1],
  [/bronze|bronce/, 2],
  [/silver|plata/, 3],
  [/gold|oro/, 4],
  [/plat/, 5],
  [/emerald|esmeralda/, 6],
  [/diamond|diamante/, 7],
  [/master|grandmaster|challenger|gm|chall/, 8],
]

/** "Silver/Gold+" → 3, "Diamond+" → 7, "Todos los elos" → 0. Takes the lowest league mentioned. */
export function parseLeague(text: string): number {
  const t = norm(text)
  if (!t) return 0
  let best = -1
  for (const [re, i] of ALIASES) if (re.test(t) && (best < 0 || i < best)) best = i
  return best < 0 ? 0 : best
}

/** Your league from the free-text rank in settings ("Esmeralda 2" → 6). */
export function myLeague(rank: string) {
  return parseLeague(rank)
}

/** Does content tagged for `eloMin`+ apply to a player in `league`? */
export const fitsLeague = (eloMin: number | undefined, league: number) => !eloMin || !league || eloMin <= league
