import type { Game, Round } from '@/types'
import { getPlayerEntity } from '@/lib/statsUtils'

export interface SpecialCount {
  key: string
  // Oyuncunun kendi sayfasında
  label: string
  // Sonuç kartında, en çok yapanın yanında
  topLabel: string
  unit: string
  count: (round: Round, entity: string) => number
}

// Her oyunun kendine özgü sayılan olayları
const SPECIAL_COUNTS: Partial<Record<Game['game_type'], SpecialCount[]>> = {
  pisti: [
    {
      key: 'pisti',
      label: 'Pişti yaptı',
      topLabel: 'En çok pişti yapan',
      unit: 'kez',
      count: ({ details }, entity) => {
        const entry = details?.kind === 'pisti' ? details.players[entity] : undefined
        return entry ? entry.pistis + entry.jackPistis : 0
      },
    },
  ],
  king: [
    {
      key: 'rifki',
      label: 'Rıfkı aldı',
      topLabel: 'En çok Rıfkı alan',
      unit: 'kez',
      count: ({ details }, entity) =>
        details?.kind === 'king' && details.contract === 'rifki' ? (details.players[entity]?.count ?? 0) : 0,
    },
    {
      key: 'koz',
      label: 'Kozda aldığı el',
      topLabel: 'Kozda en çok el alan',
      unit: 'el',
      count: ({ details }, entity) =>
        details?.kind === 'king' && details.contract === 'koz' ? (details.players[entity]?.count ?? 0) : 0,
    },
  ],
  batak: [
    {
      key: 'made',
      label: 'Sözünü tuttu',
      topLabel: 'Sözünü en çok tutan',
      unit: 'kez',
      count: ({ details }, entity) => {
        const entry = details?.kind === 'batak' ? details.players[entity] : undefined
        return entry?.bid !== undefined && entry.tricks >= entry.bid ? 1 : 0
      },
    },
    {
      key: 'failed',
      label: 'Battı',
      topLabel: 'En çok batan',
      unit: 'kez',
      count: ({ details }, entity) => {
        const entry = details?.kind === 'batak' ? details.players[entity] : undefined
        return entry?.bid !== undefined && entry.tricks < entry.bid ? 1 : 0
      },
    },
  ],
}

export function getSpecialCounts(game: Game): SpecialCount[] {
  return SPECIAL_COUNTS[game.game_type] ?? []
}

export function computePlayerSpecials(
  playerName: string,
  games: Game[],
  roundsByGame: Record<string, Round[]>
): [label: string, count: number][] {
  const totals = new Map<string, number>()
  for (const game of games) {
    const entity = getPlayerEntity(game, playerName)
    if (!entity) continue
    for (const special of getSpecialCounts(game)) {
      const count = (roundsByGame[game.id] ?? []).reduce((sum, round) => sum + special.count(round, entity), 0)
      totals.set(special.label, (totals.get(special.label) ?? 0) + count)
    }
  }
  return [...totals]
}
