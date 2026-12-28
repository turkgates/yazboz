// 101 Okey puan hesaplama
// Kaynak: pagat.com/rummy/okey101.html ve Türkçe 101 kural sayfaları. Biten -101 alır; okey atarak,
// çiftten ya da elden bitmek her cezayı ikiye katlar, ikisi birden olursa dörde.

export type OkeyYuzbirFinishStyle = 'per' | 'cift' | 'elden'

export type OkeyYuzbirFinishType =
  | 'normal'
  | 'okey_ile'
  | 'cift'
  | 'cift_okey'
  | 'elden'
  | 'elden_okey'

export type OkeyYuzbirOpening = 'none' | 'per' | 'cift'

export const OKEY_YUZBIR_FINISH_MULTIPLIERS: Record<OkeyYuzbirFinishType, number> = {
  normal: 1,
  okey_ile: 2,
  cift: 2,
  elden: 2,
  cift_okey: 4,
  elden_okey: 4,
}

export const OKEY_YUZBIR_BASE = 101
export const OKEY_YUZBIR_NOT_OPENED_PENALTY = 202
export const OKEY_YUZBIR_MIN_OPEN_POINTS = 101
export const OKEY_YUZBIR_MIN_OPEN_PAIRS = 5

export interface OkeyYuzbirPlayerInput {
  playerName: string
  isWinner: boolean
  opening: OkeyYuzbirOpening
  tileSum: number
  okeysInHand: number
  // El içinde yazılan 101'lik cezalar: işlek taş, okey atma, yanlış açma
  penalties: number
}

export function getFinishType(style: OkeyYuzbirFinishStyle, okeyThrown: boolean): OkeyYuzbirFinishType {
  if (style === 'cift') return okeyThrown ? 'cift_okey' : 'cift'
  if (style === 'elden') return okeyThrown ? 'elden_okey' : 'elden'
  return okeyThrown ? 'okey_ile' : 'normal'
}

export function getFinishStyle(finish: OkeyYuzbirFinishType): OkeyYuzbirFinishStyle {
  if (finish === 'cift' || finish === 'cift_okey') return 'cift'
  if (finish === 'elden' || finish === 'elden_okey') return 'elden'
  return 'per'
}

export function isOkeyFinish(finish: OkeyYuzbirFinishType): boolean {
  return finish === 'okey_ile' || finish === 'cift_okey' || finish === 'elden_okey'
}

// finish null: taşlar bitti, kimse bitemedi
export function calculate101Score(
  player: OkeyYuzbirPlayerInput,
  finish: OkeyYuzbirFinishType | null,
  isWinnersPartner = false
): number {
  const multiplier = finish ? OKEY_YUZBIR_FINISH_MULTIPLIERS[finish] : 1
  const penalties = player.penalties * OKEY_YUZBIR_BASE

  if (player.isWinner) return -OKEY_YUZBIR_BASE * multiplier + penalties
  // Eşi biten oyuncunun elindeki ceza silinir, el içinde aldığı 101'ler kalır
  if (isWinnersPartner) return penalties
  if (player.opening === 'none') return OKEY_YUZBIR_NOT_OPENED_PENALTY * multiplier + penalties

  const pairs = player.opening === 'cift' ? 2 : 1
  return player.tileSum * pairs * multiplier + player.okeysInHand * OKEY_YUZBIR_BASE + penalties
}

export function calculate101Scores(
  players: OkeyYuzbirPlayerInput[],
  finish: OkeyYuzbirFinishType | null,
  teams: string[][] = []
): Record<string, number> {
  const winner = players.find((p) => p.isWinner)?.playerName
  const winnerTeam = teams.find((team) => winner !== undefined && team.includes(winner)) ?? []
  return Object.fromEntries(
    players.map((p) => [
      p.playerName,
      calculate101Score(p, finish, !p.isWinner && winnerTeam.includes(p.playerName)),
    ])
  )
}

export function compute101Totals(
  keys: string[],
  roundScores: Record<string, number>[]
): Record<string, number> {
  const totals: Record<string, number> = {}
  for (const key of keys) {
    totals[key] = roundScores.reduce((sum, s) => sum + (s[key] ?? 0), 0)
  }
  return totals
}

export function get101Ranking(
  totals: Record<string, number>
): Array<{ name: string; total: number; rank: number }> {
  return Object.entries(totals)
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => a.total - b.total)
    .map((item, i) => ({ ...item, rank: i + 1 }))
}
