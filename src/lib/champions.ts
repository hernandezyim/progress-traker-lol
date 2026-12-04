import { useEffect, useState } from 'react'
import { norm } from './util'

interface ChampData {
  version: string
  list: { id: string; name: string }[]
}

let cache: ChampData | null = null
let pending: Promise<ChampData> | null = null

async function fetchChamps(): Promise<ChampData> {
  const stored = localStorage.getItem('supro_champs')
  if (stored) {
    const parsed = JSON.parse(stored) as ChampData & { at: number }
    if (Date.now() - parsed.at < 7 * 86400000) return parsed
  }
  const versions = await fetch('https://ddragon.leagueoflegends.com/api/versions.json').then((r) => r.json())
  const version = versions[0]
  const json = await fetch(`https://ddragon.leagueoflegends.com/cdn/${version}/data/es_ES/champion.json`).then((r) => r.json())
  const list = Object.values(json.data as Record<string, { id: string; name: string }>)
    .map(({ id, name }) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name))
  const data = { version, list }
  localStorage.setItem('supro_champs', JSON.stringify({ ...data, at: Date.now() }))
  return data
}

export function useChampions() {
  const [data, setData] = useState<ChampData | null>(cache)
  useEffect(() => {
    if (cache) return
    pending ??= fetchChamps()
    pending.then((d) => setData((cache = d))).catch(() => {})
  }, [])
  return data
}

export function champIcon(data: ChampData | null, name: string) {
  if (!data || !name) return null
  const key = norm(name)
  const c = data.list.find((x) => norm(x.name) === key || norm(x.id) === key)
  return c ? `https://ddragon.leagueoflegends.com/cdn/${data.version}/img/champion/${c.id}.png` : null
}
