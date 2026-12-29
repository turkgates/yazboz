import type {
  Game,
  GameSettings,
  OkeyYuzbirSettings,
  Round,
  SayiliOkeySettings,
  ScoreGameSettings,
  ScoreGameType,
} from '@/types'
import { calculateTotals, getRanking } from '@/lib/calculations'
import { compute101Totals, get101Ranking } from '@/lib/101calculations'
import { KING_ROUNDS, PISTI_TARGET } from '@/lib/scoreGames'

// Kaç el oynanacağı belli olmayan oyunda el sayısı sütununa yazılan değer
const OPEN_ENDED_ROUNDS = 99

export type GameFilterKey = 'cezali' | 'sayili' | '101' | 'bankolu' | 'solo' | 'esli'
export type GameTypeFilter = GameFilterKey[]

export function parseTeamLabel(label: string): string[] {
  return label.split(' & ').map((s) => s.trim()).filter(Boolean)
}

export function isCezaliSettings(settings: GameSettings): settings is import('@/types').CezaliGameSettings {
  return 'colorMultipliers' in settings && settings.colorMultipliers !== undefined
}

export function isSayiliSettings(settings: GameSettings): settings is SayiliOkeySettings {
  return 'startScore' in settings && settings.startScore !== undefined
}

export function is101Settings(settings: GameSettings): settings is OkeyYuzbirSettings {
  return 'katlamali' in settings && !('startScore' in settings) && !('colorMultipliers' in settings)
}

export const DEFAULT_101_SETTINGS: OkeyYuzbirSettings = {
  katlamali: false,
  defaultRounds: 11,
  winnersCount: 1,
}

export function getWinnersCount(settings: GameSettings): number {
  if ('winnersCount' in settings && typeof settings.winnersCount === 'number') {
    return Math.max(1, Math.min(3, settings.winnersCount))
  }
  return 1
}

// Eşlide tek takım kazanır; teklide en az bir kişi kaybetmeli
export function getEffectiveWinnersCount(game: Game): number {
  if (isEsliGame(game)) return 1
  return Math.min(getWinnersCount(game.settings), Math.max(1, game.players.length - 1))
}

export function getEntities(game: Game): string[] {
  return isEsliGame(game) ? getTeams(game).map(teamLabel) : game.players
}

// Yazbozun sütunları: teklide oyuncu, eşlide takım
export function getColumns(game: Game): { key: string; players: string[] }[] {
  const teams = isEsliGame(game) ? getTeams(game) : []
  return getEntities(game).map((key, i) => ({ key, players: teams[i] ?? [key] }))
}

export function isCezaliGame(game: Game): boolean {
  return game.game_type === 'cezali_okey' || game.game_type === 'cezali_esli'
}

export function isBankoluGame(game: Game): boolean {
  return game.game_type === 'bankolu_cezali_okey'
}

export function isBankoluEsli(game: Game): boolean {
  return game.game_type === 'bankolu_cezali_okey' && game.game_subtype === 'esli'
}

export function is101Game(game: Game): boolean {
  return game.game_type === '101_okey'
}

export function isCezaliEsli(game: Game): boolean {
  return (
    (game.game_type === 'cezali_okey' && game.game_subtype === 'esli') ||
    game.game_type === 'cezali_esli'
  )
}

// ── Okey dışındaki oyunlar ──
const SCORE_GAME_LABELS: Record<ScoreGameType, string> = {
  pisti: 'Pişti',
  king: 'King',
  batak: 'Batak',
  serbest: 'Serbest skor',
}

export const DEFAULT_SCORE_SETTINGS: Record<ScoreGameType, ScoreGameSettings> = {
  pisti: { ending: 'target', target: PISTI_TARGET, highWins: true },
  king: { ending: 'rounds', highWins: true },
  batak: { ending: 'rounds', target: 51, highWins: true, batakVariant: 'ihaleli' },
  serbest: { ending: 'manual', target: 100, highWins: true, gameName: '' },
}

export function isScoreGameType(type: string): type is ScoreGameType {
  return type in SCORE_GAME_LABELS
}

export function getScoreSettings(game: Game): ScoreGameSettings | null {
  return isScoreGameType(game.game_type) ? (game.settings as ScoreGameSettings) : null
}

export function isHighWins(game: Game): boolean {
  return getScoreSettings(game)?.highWins ?? false
}

// King ve batakta "el almak" kâğıt toplamaktır, elin tek bir kazananı yoktur
export function hasRoundWinner(game: Game): boolean {
  return game.game_type !== 'king' && game.game_type !== 'batak'
}

export function isBetterScore(game: Game, a: number, b: number): boolean {
  return isHighWins(game) ? a > b : a < b
}

// undefined: kaç el oynanacağı baştan belli değil
export function getPlannedRounds(game: Game): number | undefined {
  if (isSayiliGame(game)) return undefined
  const settings = getScoreSettings(game)
  if (settings && settings.ending !== 'rounds') return undefined
  return game.total_rounds
}

export function getTarget(game: Game): number | undefined {
  const settings = getScoreSettings(game)
  return settings?.ending === 'target' ? settings.target : undefined
}

// Sayılı kendi kuralıyla biter, burada hep açık görünür
export function isGameComplete(game: Game, rounds: Round[]): boolean {
  const planned = getPlannedRounds(game)
  if (planned !== undefined) return rounds.length >= planned
  const target = getTarget(game)
  return target !== undefined && getGameRanking(game, rounds).some((row) => row.total >= target)
}

export function getProgressLabel(game: Game, playedCount: number): string {
  const next = playedCount + 1
  const planned = getPlannedRounds(game)
  return planned === undefined ? `El ${next}` : `El ${Math.min(next, planned)} / ${planned}`
}

export function getTotalRounds(type: ScoreGameType, settings: ScoreGameSettings, chosen: number): number {
  if (type === 'king') return KING_ROUNDS
  return settings.ending === 'rounds' ? chosen : OPEN_ENDED_ROUNDS
}

// Puanları birbiriyle karşılaştırılabilen oyunlar: okey türleri bir arada, ötekiler ayrı ayrı
export interface GameFamily {
  key: string
  label: string
}

export const OKEY_FAMILY: GameFamily = { key: 'okey', label: 'Okey' }

export function getGameFamily(game: Game): GameFamily {
  if (!isScoreGameType(game.game_type)) return OKEY_FAMILY
  const label = getScoreGameName(game)
  if (game.game_type !== 'serbest') return { key: game.game_type, label: SCORE_GAME_LABELS[game.game_type] }
  return { key: `serbest:${label.toLocaleLowerCase('tr')}`, label }
}

// Okey başta, ötekiler çok oynanandan aza
export function listGameFamilies(games: Game[]): GameFamily[] {
  const counts = new Map<string, { family: GameFamily; count: number }>()
  for (const game of games) {
    const family = getGameFamily(game)
    const entry = counts.get(family.key) ?? { family, count: 0 }
    counts.set(family.key, { ...entry, count: entry.count + 1 })
  }
  return [...counts.values()]
    .sort((a, b) => Number(b.family.key === 'okey') - Number(a.family.key === 'okey') || b.count - a.count)
    .map((entry) => entry.family)
}

function getScoreGameName(game: Game): string {
  const settings = getScoreSettings(game)
  if (game.game_type === 'batak' && settings?.batakVariant === 'koz_maca') return 'Koz Maça Batak'
  return settings?.gameName?.trim() || SCORE_GAME_LABELS[game.game_type as ScoreGameType]
}

export function getGameTypeLabel(
  type: Game['game_type'],
  subtype: Game['game_subtype'] = 'solo'
): string {
  let typeLabel: string
  if (type === 'sayili_okey') typeLabel = 'Sayılı Okey'
  else if (type === '101_okey') typeLabel = '101 Okey'
  else if (type === 'bankolu_cezali_okey') typeLabel = 'Bankolu Okey'
  else typeLabel = 'Cezalı Okey'
  return subtype === 'esli' ? `Eşli ${typeLabel}` : typeLabel
}

export function isSayiliGame(game: Game): boolean {
  return game.game_type === 'sayili_okey'
}

export function isEsliGame(game: Game): boolean {
  return game.game_subtype === 'esli' || game.game_type === 'cezali_esli'
}

export function getTeams(game: Game): string[][] {
  if (game.teams && game.teams.length > 0) return game.teams
  if (
    isCezaliEsli(game) ||
    ((game.game_type === 'sayili_okey' ||
      game.game_type === '101_okey' ||
      game.game_type === 'bankolu_cezali_okey') &&
      game.game_subtype === 'esli')
  ) {
    if (game.players.length === 4) {
      return [[game.players[0], game.players[1]], [game.players[2], game.players[3]]]
    }
  }
  return []
}

export function teamLabel(team: string[]): string {
  return team.join(' & ')
}

export function getGameBadgeLabel(game: Game): string {
  const subtype = game.game_subtype ?? (game.game_type === 'cezali_esli' ? 'esli' : 'solo')
  if (isScoreGameType(game.game_type)) return `${subtype === 'esli' ? 'Eşli ' : ''}${getScoreGameName(game)}`
  const type = game.game_type === 'cezali_esli' ? 'cezali_okey' : game.game_type
  return getGameTypeLabel(type, subtype)
}

export function matchesGameFilter(game: Game, filters: GameTypeFilter): boolean {
  if (filters.length === 0) return true
  if (filters.includes('cezali') && !isCezaliGame(game)) return false
  if (filters.includes('sayili') && !isSayiliGame(game)) return false
  if (filters.includes('101') && !is101Game(game)) return false
  if (filters.includes('bankolu') && !isBankoluGame(game)) return false
  if (filters.includes('esli') && !isEsliGame(game)) return false
  if (filters.includes('solo') && isEsliGame(game)) return false
  return true
}

export function computeCezaliTeamTotals(
  game: Game,
  rounds: Round[]
): Record<string, number> {
  const teams = getTeams(game)
  const totals: Record<string, number> = {}
  for (const team of teams) {
    const label = teamLabel(team)
    totals[label] = rounds.reduce(
      (sum, r) => sum + (r.scores[label] ?? team.reduce((s, p) => s + (r.scores[p] ?? 0), 0)),
      0
    )
  }
  return totals
}

export const DEFAULT_SAYILI_SETTINGS: SayiliOkeySettings = {
  startScore: 21,
  showIndicator: true,
  indicatorValue: 1,
  normalFinish: 2,
  okeyOrDouble: 4,
  okeyAndDouble: 8,
  winnersCount: 1,
}

export type SayiliFinishType = 'normal' | 'okey' | 'double' | 'okey_double'

export function getSayiliFinishValue(
  settings: SayiliOkeySettings,
  type: SayiliFinishType
): number {
  switch (type) {
    case 'normal':
      return settings.normalFinish
    case 'okey':
    case 'double':
      return settings.okeyOrDouble
    case 'okey_double':
      return settings.okeyAndDouble
  }
}

export function computeSayiliCurrentScores(
  game: Game,
  rounds: import('@/types').Round[]
): Record<string, number> {
  const settings = game.settings as SayiliOkeySettings
  const start = settings.startScore ?? 21
  const keys = isEsliGame(game)
    ? getTeams(game).map(teamLabel)
    : game.players

  const scores: Record<string, number> = {}
  for (const key of keys) scores[key] = start

  for (const round of rounds) {
    for (const key of keys) {
      scores[key] += round.scores[key] ?? 0
    }
  }
  return scores
}

export function getSayiliRanking(
  currentScores: Record<string, number>
): Array<{ name: string; score: number; rank: number }> {
  return Object.entries(currentScores)
    .map(([name, score]) => ({ name, score }))
    .sort((a, b) => a.score - b.score)
    .map((item, i) => ({ ...item, rank: i + 1 }))
}

export function getGameRanking(
  game: Game,
  rounds: Round[]
): Array<{ name: string; total: number; rank: number }> {
  if (isScoreGameType(game.game_type)) {
    const totals = calculateTotals(getEntities(game), rounds.map((r) => r.scores))
    return Object.entries(totals)
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => (isHighWins(game) ? b.total - a.total : a.total - b.total))
      .map((row, i) => ({ ...row, rank: i + 1 }))
  }
  if (is101Game(game)) {
    const keys = isEsliGame(game) ? getTeams(game).map(teamLabel) : game.players
    const totals = compute101Totals(keys, rounds.map((r) => r.scores))
    return get101Ranking(totals)
  }
  if (isBankoluEsli(game)) {
    const totals = computeCezaliTeamTotals(game, rounds)
    return getSayiliRanking(totals).map((r) => ({
      name: r.name,
      total: r.score,
      rank: r.rank,
    }))
  }
  if (isSayiliGame(game) || isCezaliEsli(game)) {
    const scores = isSayiliGame(game)
      ? computeSayiliCurrentScores(game, rounds)
      : computeCezaliTeamTotals(game, rounds)
    return getSayiliRanking(scores).map((r) => ({
      name: r.name,
      total: r.score,
      rank: r.rank,
    }))
  }
  const totals = calculateTotals(game.players, rounds.map((r) => r.scores))
  return getRanking(totals)
}

export interface Placement {
  name: string
  total: number
  // Eşit puanlılar aynı sırayı paylaşır
  rank: number
  won: boolean
}

export function getPlacements(game: Game, rounds: Round[]): Placement[] {
  const ranking = getGameRanking(game, rounds)
  const winnersCount = getEffectiveWinnersCount(game)
  return ranking.map(({ name, total }) => {
    const rank = 1 + ranking.filter((row) => isBetterScore(game, row.total, total)).length
    return { name, total, rank, won: rank <= winnersCount }
  })
}

export function getIndicatorUsedThisEl(
  rounds: Round[],
  entities: string[]
): Record<string, boolean> {
  const used: Record<string, boolean> = {}
  for (const e of entities) used[e] = false

  let elStart = 0
  for (let i = rounds.length - 1; i >= 0; i--) {
    if (!rounds[i].is_indicator_only) {
      elStart = i + 1
      break
    }
  }

  for (const round of rounds.slice(elStart)) {
    if (round.is_indicator_only) {
      for (const player of round.indicator_players ?? []) {
        used[player] = true
      }
    }
  }

  return used
}

export function getSayiliEntityScore(
  game: Game,
  rounds: Round[],
  playerName: string
): number {
  const settings = game.settings as SayiliOkeySettings
  const start = settings.startScore ?? 21
  const scores = computeSayiliCurrentScores(game, rounds)
  if (isEsliGame(game)) {
    const team = getTeams(game).find((t) =>
      t.some((p) => p.toLowerCase() === playerName.toLowerCase())
    )
    if (!team) return start
    return scores[teamLabel(team)] ?? start
  }
  return scores[playerName] ?? start
}
