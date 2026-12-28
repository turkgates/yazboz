import { getHandPoints } from '@/lib/calculations'
import { DEFAULT_SETTINGS, type ColorMultipliers } from '@/types'

export type BankoluColor = 'black' | 'red' | 'yellow' | 'green' | 'fake'

export interface BankoluPlayerInput {
  name: string
  isBanko: boolean
  isWinner: boolean
  isFakeOkeyOpener: boolean
  isOkeyBurned: boolean
  rawPoints: number
  goingPairs?: boolean
}

export interface BankoluRoundInput {
  color: BankoluColor
  okeyThrown: boolean
  doubleFinish: boolean
  players: BankoluPlayerInput[]
}

export const BANKOLU_FAKE_MULTIPLIER = 10

function specialMultiplier(round: BankoluRoundInput): number {
  return (round.okeyThrown ? 2 : 1) * (round.doubleFinish ? 2 : 1)
}

export function getBankoluBurnPenalty(
  round: BankoluRoundInput,
  winnerIsBanko: boolean,
  burnerIsBanko: boolean
): number {
  let penalty = 100
  if (round.okeyThrown) penalty = 200
  if (round.okeyThrown && winnerIsBanko) penalty = burnerIsBanko ? 800 : 400
  return round.color === 'fake' ? Math.max(penalty, 200) : penalty
}

export function calculateBankoluScore(
  player: BankoluPlayerInput,
  round: BankoluRoundInput,
  winnerIsBanko: boolean,
  colorMultipliers: ColorMultipliers = DEFAULT_SETTINGS.colorMultipliers
): number {
  const openerPenalty = player.isFakeOkeyOpener ? 100 : 0

  if (player.isOkeyBurned) return getBankoluBurnPenalty(round, winnerIsBanko, player.isBanko)

  if (player.isWinner) {
    const base = round.color === 'fake' ? 100 : 50
    return openerPenalty - base * specialMultiplier(round) * (player.isBanko ? 2 : 1)
  }

  const colorMultiplier = round.color === 'fake' ? BANKOLU_FAKE_MULTIPLIER : colorMultipliers[round.color]
  const multiplier =
    colorMultiplier * specialMultiplier(round) * (winnerIsBanko ? 2 : 1) * (player.isBanko ? 2 : 1)
  return getHandPoints(player.rawPoints, player.goingPairs) * multiplier + openerPenalty
}

export function calculateBankoluScores(
  input: BankoluRoundInput,
  colorMultipliers?: ColorMultipliers
): Record<string, number> {
  const winnerIsBanko = input.players.find((p) => p.isWinner)?.isBanko ?? false
  return Object.fromEntries(
    input.players.map((player) => [
      player.name,
      calculateBankoluScore(player, input, winnerIsBanko, colorMultipliers),
    ])
  )
}
