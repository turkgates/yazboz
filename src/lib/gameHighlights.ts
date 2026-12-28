import type { Game, Round } from '@/types'
import { getEntities, getTeams, isEsliGame, isSayiliGame } from '@/lib/gameTypes'
import { getBankoHistory } from '@/lib/bankoluUtils'
import { getRoundEntityScore, isOkeyBurn, isRoundWinner, threwOkey } from '@/lib/statsUtils'

export interface Highlight {
  label: string
  value: string
}

// En yüksek sayının sahibi; herkes ya da üç kişi eşitse öne çıkan yoktur
function getTop(names: string[], countOf: (name: string) => number): { names: string; count: number } | null {
  const counts = names.map(countOf)
  const max = Math.max(...counts)
  const holders = names.filter((_, i) => counts[i] === max)
  if (max === 0 || holders.length > 2 || holders.length === names.length) return null
  return { names: holders.join(' ve '), count: max }
}

export function getGameHighlights(game: Game, rounds: Round[]): Highlight[] {
  const played = rounds.filter((r) => !r.is_indicator_only)
  const entities = getEntities(game)
  const teams = isEsliGame(game) ? getTeams(game) : []
  const highlights: Highlight[] = []

  const finisher = getTop(entities, (entity) => {
    const player = teams[entities.indexOf(entity)]?.[0] ?? entity
    return played.filter((round) => isRoundWinner(game, round, player)).length
  })
  if (finisher) highlights.push({ label: 'En çok biten', value: `${finisher.names}, ${finisher.count} el` })

  if (!isSayiliGame(game)) {
    const thrower = getTop(game.players, (p) => played.filter((r) => threwOkey(game, r, p)).length)
    if (thrower) highlights.push({ label: 'Okey atan', value: `${thrower.names}, ${thrower.count} kez` })

    const burner = getTop(game.players, (p) => played.filter((r) => isOkeyBurn(game, r, p)).length)
    if (burner) highlights.push({ label: 'Okeyi yakan', value: `${burner.names}, ${burner.count} kez` })

    const heaviest = getTop(entities, (entity) =>
      Math.max(0, ...played.map((round) => getRoundEntityScore(game, round, entity)))
    )
    if (heaviest) highlights.push({ label: 'En ağır el', value: `${heaviest.names}, ${heaviest.count}` })

    const history = getBankoHistory(game)
    const banko = getTop(Object.keys(history), (name) => history[name].length)
    if (banko && banko.count > 1) {
      highlights.push({ label: 'En çok banko diyen', value: `${banko.names}, ${banko.count} kez` })
    }
  }

  return highlights.slice(0, 4)
}
