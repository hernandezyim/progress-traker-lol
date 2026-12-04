import type { Concept, Difficulty, Matchup, Video } from '../types'
import { parseLeague } from './leagues'
import { norm, todayIso } from './util'

export interface DriveFile {
  id: string
  name: string
  mimeType: string
  size?: string
  modifiedTime?: string
  parents?: string[]
  owners?: { displayName?: string }[]
}

async function gapi<T>(token: string, url: string): Promise<T> {
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (r.status === 401) throw new Error('El permiso de Drive caducó. Vuelve a conectar Drive.')
  if (!r.ok) throw new Error(`Google respondió ${r.status}: ${(await r.text()).slice(0, 200)}`)
  return r.json()
}

const SHEET = 'application/vnd.google-apps.spreadsheet'
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export async function listDrive(token: string): Promise<{ sheets: DriveFile[]; videos: DriveFile[]; folders: Map<string, string> }> {
  const all: DriveFile[] = []
  let pageToken = ''
  const q = encodeURIComponent(`trashed = false and (mimeType = '${SHEET}' or mimeType contains 'video/' or mimeType = 'application/vnd.google-apps.folder')`)
  do {
    const res = await gapi<{ files: DriveFile[]; nextPageToken?: string }>(
      token,
      `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=1000&fields=nextPageToken,files(id,name,mimeType,size,modifiedTime,parents,owners(displayName))&orderBy=name${pageToken ? `&pageToken=${pageToken}` : ''}`,
    )
    all.push(...res.files)
    pageToken = res.nextPageToken || ''
  } while (pageToken)
  const folders = new Map(all.filter((f) => f.mimeType.endsWith('folder')).map((f) => [f.id, f.name]))
  return {
    sheets: all.filter((f) => f.mimeType === SHEET || f.mimeType === XLSX),
    videos: all.filter((f) => f.mimeType.startsWith('video/')),
    folders,
  }
}

interface Cell { formattedValue?: string; hyperlink?: string }
export interface SheetTab { title: string; rows: Cell[][] }

/** Reads every tab of a spreadsheet with values and links. */
export async function readSpreadsheet(token: string, id: string): Promise<SheetTab[]> {
  const meta = await gapi<{ sheets: { properties: { title: string; gridProperties?: { rowCount: number } } }[] }>(
    token,
    `https://sheets.googleapis.com/v4/spreadsheets/${id}?fields=sheets.properties(title,gridProperties.rowCount)`,
  )
  const tabs: SheetTab[] = []
  for (const s of meta.sheets) {
    const range = encodeURIComponent(`'${s.properties.title.replace(/'/g, "''")}'!A1:L600`)
    const data = await gapi<{ sheets: { data?: { rowData?: { values?: Cell[] }[] }[] }[] }>(
      token,
      `https://sheets.googleapis.com/v4/spreadsheets/${id}?ranges=${range}&fields=sheets.data.rowData.values(formattedValue,hyperlink)`,
    )
    const rows = (data.sheets[0]?.data?.[0]?.rowData || []).map((r) => r.values || [])
    tabs.push({ title: s.properties.title, rows })
  }
  return tabs
}

// ---------------- parsing ----------------
export type TabKind = 'matchups' | 'concepts' | 'links' | 'ignore'

export interface ParsedTab {
  title: string
  kind: TabKind
  champion: string
  matchups: Matchup[]
  concepts: Concept[]
  links: Video[]
}

const txt = (c?: Cell) => (c?.formattedValue || '').trim()

function findHeader(rows: Cell[][], test: (h: string[]) => boolean) {
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const h = rows[i].map((c) => norm(txt(c)))
    if (test(h)) return { i, h }
  }
  return null
}

function parseDifficulty(v: string): Difficulty {
  const x = norm(v)
  if (!x) return ''
  if (x.includes('veryhard') || x.includes('muydificil') || x === '4' || x === '5' || x.includes('extreme')) return 'Muy difícil'
  if (x.includes('hard') || x.includes('dificil') || x === '3') return 'Difícil'
  if (x.includes('medium') || x.includes('media') || x.includes('skill') || x.includes('even') || x === '2') return 'Media'
  if (x.includes('easy') || x.includes('facil') || x === '1') return 'Fácil'
  return ''
}

/** Guess the champion a matchup sheet is for from its titles. */
export function guessChampion(champs: string[], ...titles: string[]) {
  const t = norm(titles.join(' '))
  if (t.includes('vlad')) return 'Vladimir'
  return champs.filter((c) => c.length > 2 && t.includes(norm(c))).sort((a, b) => b.length - a.length)[0] || ''
}

export function parseTab(tab: SheetTab, champion: string, fileName: string): ParsedTab {
  const out: ParsedTab = { title: tab.title, kind: 'ignore', champion, matchups: [], concepts: [], links: [] }
  const rows = tab.rows

  const mu = findHeader(rows, (h) => h.some((c) => /^(matchup|campeon|champion|enemy|rival|vs)$/.test(c)))
  if (mu) {
    const col = (...keys: string[]) => mu.h.findIndex((c) => keys.some((k) => c.startsWith(k)))
    const ci = { enemy: col('matchup', 'campeon', 'champion', 'enemy', 'rival', 'vs'), diff: col('difficulty', 'dificultad', 'diff'), runes: col('runes', 'runas', 'keystone'), build: col('build', 'items', 'item'), tips: col('tips', 'notas', 'notes', 'how', 'explanation', 'gameplan'), video: col('ytvid', 'video', 'yt', 'vod') }
    for (const r of rows.slice(mu.i + 1)) {
      const enemy = txt(r[ci.enemy])
      if (!enemy || enemy.length > 25 || /^\[?merged/.test(enemy)) continue
      const get = (i: number) => (i >= 0 ? txt(r[i]) : '')
      const link = ci.video >= 0 ? r[ci.video]?.hyperlink || get(ci.video) : ''
      out.matchups.push({
        id: `${norm(champion)}-${norm(enemy)}`, myChampion: champion, enemy,
        difficulty: parseDifficulty(get(ci.diff)), runes: get(ci.runes), build: get(ci.build),
        tips: get(ci.tips), myNotes: '', videoUrl: link.startsWith('http') ? link : '',
      })
    }
    if (out.matchups.length) out.kind = 'matchups'
    return out
  }

  const cc = findHeader(rows, (h) => h.some((c) => c === 'concepto' || c === 'concept') && h.some((c) => c.startsWith('regla') || c.startsWith('rule') || c.startsWith('accion')))
  if (cc) {
    const col = (...keys: string[]) => cc.h.findIndex((c) => keys.some((k) => c.startsWith(k)))
    const ci = { phase: col('fase', 'phase'), concept: col('concepto', 'concept'), rule: col('regla', 'rule', 'accion'), moment: col('momento', 'moment'), elo: col('elo', 'aplicacion', 'liga', 'rank') }
    let phase = ''
    rows.slice(cc.i + 1).forEach((r, i) => {
      const p = txt(r[ci.phase])
      if (p && !/merged/i.test(p)) phase = p
      const title = txt(r[ci.concept])
      const rule = txt(r[ci.rule])
      if (!title || !rule || norm(title) === norm(phase) || /merged/i.test(title)) return
      const eloText = ci.elo >= 0 ? txt(r[ci.elo]) : ''
      const level: 1 | 2 | 3 = /diamond|diamante|master/i.test(eloText) ? 3 : /plat|emerald|esmeralda/i.test(eloText) ? 2 : 1
      out.concepts.push({
        id: `sheet-${norm(fileName).slice(0, 12)}-${norm(tab.title).slice(0, 10)}-${i}`,
        title, rule, category: phase.replace(/^\d+\.\s*/, '') || tab.title, source: fileName.slice(0, 30), level,
        status: 'nuevo', createdAt: todayIso(), reps: 0, fails: 0, reviewStage: 0,
        notes: ci.moment >= 0 && txt(r[ci.moment]) ? `Momento: ${txt(r[ci.moment])}` : undefined,
        eloMin: parseLeague(eloText),
      })
    })
    if (out.concepts.length) out.kind = 'concepts'
    return out
  }

  // A tab full of links (guides): every cell with a URL becomes a library video, the header is its category.
  const header = rows[0]?.map(txt) || []
  rows.slice(1).forEach((r) =>
    r.forEach((c, colIdx) => {
      const url = c.hyperlink || (txt(c).startsWith('http') ? txt(c) : '')
      if (!url) return
      const title = txt(c) && !txt(c).startsWith('http') ? txt(c) : url
      out.links.push({
        id: `link-${norm(url).slice(-40)}`, title, url, category: header[colIdx] || tab.title,
        source: /youtu/.test(url) ? 'YouTube' : 'Web', watched: false, notes: '', addedAt: todayIso(),
      })
    }),
  )
  if (out.links.length) out.kind = 'links'
  return out
}
