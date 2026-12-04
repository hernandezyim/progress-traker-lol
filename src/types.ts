export type ConceptStatus = 'nuevo' | 'practicando' | 'dominado'

export interface Concept {
  id: string
  title: string
  rule: string
  category: string
  source: string
  level: 1 | 2 | 3
  videoUrl?: string
  videoTime?: string
  notes?: string
  status: ConceptStatus
  createdAt: string
  startedAt?: string
  masteredAt?: string
  /** games where it was applied */
  reps: number
  /** games where it was forgotten */
  fails: number
  /** index into REVIEW_INTERVALS once mastered */
  reviewStage: number
  nextReview?: string
  /** came back from a failed review */
  relearn?: boolean
  starred?: boolean
  /** minimum league where this applies (index into LEAGUES, 0 = all) */
  eloMin?: number
  /** sort position */
  pos?: number
}

export type Result = 'win' | 'loss'

export interface ConceptCheck {
  conceptId: string
  applied: boolean
}

export interface Game {
  id: string
  date: string
  champion: string
  enemy: string
  role: string
  result: Result
  kills?: number
  deaths?: number
  assists?: number
  cs?: number
  minutes?: number
  lpDelta?: number
  mood: number
  checks: ConceptCheck[]
  mistakes: string[]
  notes: string
}

export type Difficulty = '' | 'Fácil' | 'Media' | 'Difícil' | 'Muy difícil'

export interface Matchup {
  id: string
  myChampion: string
  enemy: string
  difficulty: Difficulty
  runes: string
  build: string
  tips: string
  myNotes: string
  videoUrl: string
}

export interface Video {
  id: string
  title: string
  url: string
  category: string
  source: string
  watched: boolean
  notes: string
  addedAt: string
  /** position in the study path (lower first) */
  order?: number
  eloMin?: number
  /** Google Drive file id when the video lives in the user's Drive */
  driveId?: string
  sizeMb?: number
}

export interface Settings {
  playerName: string
  mainChampion: string
  role: string
  rank: string
  goal: string
  maxActive: number
  repsToMaster: number
  sessionMaxGames: number
  lossStreakBreak: number
}

export interface State {
  version: number
  concepts: Concept[]
  games: Game[]
  matchups: Matchup[]
  videos: Video[]
  settings: Settings
  dailyFocus: { date: string; text: string }
  preGameDone: { date: string; ids: string[] }
}
