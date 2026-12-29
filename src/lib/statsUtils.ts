import type { CezaliGameSettings, Game, Round } from '@/types'
import { DEFAULT_SETTINGS } from '@/types'
import { deriveOkeyBurnType, getFakeOkeyBurnPenalty, getOkeyBurnPenalty } from '@/lib/calculations'
import { getBurnFromDetails, getFinisherKeys } from '@/lib/roundDetails'
import { is101Game, isBankoluGame, isCezaliGame, isCezaliSettings, isEsliGame, getEntities, getTeams, teamLabel, getPlacements, hasRoundWinner, isBetterScore, isHighWins, isScoreGameType } from '@/lib/gameTypes'

export function getScoreForPlayer(scores: Record<string, number>, playerName: string): number {
  if (playerName in scores) return scores[playerName] ?? 0
  const match = Object.entries(scores).find(([k]) => k.toLowerCase() === playerName.toLowerCase())
  return match ? match[1] : 0
}

export function groupRoundsByGame(rounds: Round[]): Record<string, Round[]> {
  const map: Record<string, Round[]> = {}
  for (const round of rounds) {
    if (!map[round.game_id]) map[round.game_id] = []
    map[round.game_id].push(round)
  }
  return map
}

// Eşli oyunlarda skorlar ve sıralama takım adıyla tutulur
export function getPlayerEntity(game: Game, playerName: string): string | null {
  const lower = playerName.toLowerCase()
  if (isEsliGame(game)) {
    const team = getTeams(game).find((t) => t.some((p) => p.toLowerCase() === lower))
    if (team) return teamLabel(team)
  }
  return game.players.find((p) => p.toLowerCase() === lower) ?? null
}

// Çok eski eşli ellerde puanlar takım yerine oyuncu adıyla durur
export function getRoundEntityScore(game: Game, round: Round, entity: string): number {
  if (entity in round.scores) return round.scores[entity]
  const team = getTeams(game).find((t) => teamLabel(t) === entity)
  if (!team) return 0
  return team.reduce((sum, player) => sum + (round.scores[player] ?? 0), 0)
}

export function getPlayerRoundScore(game: Game, round: Round, playerName: string): number {
  return getScoreForPlayer(round.scores, getPlayerEntity(game, playerName) ?? playerName)
}

// Eli bitiren oyuncular. Takım olarak girilen eski ellerde iki eş birden döner.
// null: ham giriş yok, bitiren yalnızca puandan tahmin edilebilir
function getFinishers(game: Game, round: Round): string[] | null {
  const keys = getFinisherKeys(round.details)
  if (!keys) return null
  return keys.flatMap((key) => getTeams(game).find((t) => teamLabel(t) === key) ?? [key])
}

const includesName = (names: string[], name: string) =>
  names.some((n) => n.toLowerCase() === name.toLowerCase())

// Eşlide eşlerden biri biterse el takımın sayılır
export function isRoundWinner(game: Game, round: Round, playerName: string): boolean {
  // Okey dışında "biten" yoktur: elin en iyi puanını alan kazanır, herkes eşitse kimse
  if (!hasRoundWinner(game)) return false
  if (isScoreGameType(game.game_type)) {
    const mine = getPlayerRoundScore(game, round, playerName)
    const scores = getEntities(game).map((entity) => getRoundEntityScore(game, round, entity))
    return scores.some((s) => s !== mine) && !scores.some((s) => isBetterScore(game, s, mine))
  }
  const finishers = getFinishers(game, round)
  if (finishers) {
    const mates = getTeams(game).find((t) => includesName(t, playerName)) ?? [playerName]
    return mates.some((mate) => includesName(finishers, mate))
  }
  const score = getPlayerRoundScore(game, round, playerName)
  if (score >= 0) return false
  return game.players.every((p) => getPlayerRoundScore(game, round, p) >= score)
}

// Okeyi atan kişinin kendisi; eski eşli ellerde kimin attığı bilinmez, takıma yazılır
export function threwOkey(game: Game, round: Round, playerName: string): boolean {
  if (!round.okey_thrown) return false
  const finishers = getFinishers(game, round)
  return finishers ? includesName(finishers, playerName) : isRoundWinner(game, round, playerName)
}

export interface PlayerGameResult {
  entity: string
  rank: number
  won: boolean
  last: boolean
}

export function getPlayerGameResult(
  game: Game,
  rounds: Round[],
  playerName: string
): PlayerGameResult | null {
  if (rounds.length === 0) return null
  const entity = getPlayerEntity(game, playerName)
  if (!entity) return null

  const placements = getPlacements(game, rounds)
  const row = placements.find((r) => r.name.toLowerCase() === entity.toLowerCase())
  if (!row) return null

  const last = row.rank > 1 && !placements.some((r) => isBetterScore(game, row.total, r.total))
  return { entity, rank: row.rank, won: row.won, last }
}

export function isOkeyBurn(
  game: Game,
  round: Round,
  playerName: string
): boolean {
  const fromDetails = getBurnFromDetails(round.details, playerName)
  if (fromDetails !== null) return fromDetails

  // Eski kayıtlarda ham giriş yok: yakma cezası puandan tahmin edilir, yalnızca Cezalı'da mümkün
  if (!isCezaliGame(game)) return false
  const score = getScoreForPlayer(round.scores, playerName)
  if (score <= 0) return false
  const settings: CezaliGameSettings = isCezaliSettings(game.settings)
    ? game.settings
    : DEFAULT_SETTINGS
  const burnType = deriveOkeyBurnType(round.okey_thrown, round.double_finish)
  const penalty = round.fake_okey
    ? getFakeOkeyBurnPenalty(burnType)
    : getOkeyBurnPenalty(burnType, round.color, settings)
  return score === penalty
}

export interface PlayerProfileStats {
  totalGames: number
  wins: number
  winPercentage: number
  firstPlaceCount: number
  secondPlaceCount: number
  thirdPlaceCount: number
  averageGameScore: number
  totalRounds: number
  okeyCount: number
  burnedCount: number
  bestRound: number | null
  worstRound: number | null
  bestGame: number | null
  worstGame: number | null
}

export function computePlayerProfileStats(
  playerName: string,
  games: Game[],
  roundsByGame: Record<string, Round[]>
): PlayerProfileStats {
  let wins = 0
  let firstPlaceCount = 0
  let secondPlaceCount = 0
  let thirdPlaceCount = 0
  let totalScore = 0
  let totalRounds = 0
  let okeyCount = 0
  let burnedCount = 0
  let bestRound: number | null = null
  let worstRound: number | null = null
  let bestGame: number | null = null
  let worstGame: number | null = null

  for (const game of games) {
    const gameRounds = roundsByGame[game.id] ?? []
    const gameTotal = gameRounds.reduce((sum, r) => sum + getPlayerRoundScore(game, r, playerName), 0)
    totalScore += gameTotal

    if (bestGame === null || isBetterScore(game, gameTotal, bestGame)) bestGame = gameTotal
    if (worstGame === null || isBetterScore(game, worstGame, gameTotal)) worstGame = gameTotal

    const result = getPlayerGameResult(game, gameRounds, playerName)

    if (result?.won) wins++
    if (result?.rank === 1) firstPlaceCount++
    if (result?.rank === 2) secondPlaceCount++
    if (result?.rank === 3) thirdPlaceCount++

    for (const round of gameRounds) {
      const score = getPlayerRoundScore(game, round, playerName)
      totalRounds++

      if (bestRound === null || isBetterScore(game, score, bestRound)) bestRound = score
      if (worstRound === null || isBetterScore(game, worstRound, score)) worstRound = score

      if (threwOkey(game, round, playerName)) okeyCount++

      if (isOkeyBurn(game, round, playerName)) {
        burnedCount++
      }
    }
  }

  const totalGames = games.length
  return {
    totalGames,
    wins,
    winPercentage: totalGames > 0 ? Math.round((wins / totalGames) * 100) : 0,
    firstPlaceCount,
    secondPlaceCount,
    thirdPlaceCount,
    averageGameScore: totalGames > 0 ? Math.round(totalScore / totalGames) : 0,
    totalRounds,
    okeyCount,
    burnedCount,
    bestRound,
    worstRound,
    bestGame,
    worstGame,
  }
}

export function filterGamesWithPlayer(games: Game[], playerName: string): Game[] {
  const lower = playerName.toLowerCase()
  return games.filter((g) => g.players.some((p) => p.toLowerCase() === lower))
}

// Oyunlar isimle eşleşir: başkasının kaydındaki aynı isim, ancak o kişi beni oyuncu
// listesine bağladıysa benimdir. Aksi halde aynı adlı yerel oyuncu bana yazılırdı.
export function selectMyGames(
  games: Game[],
  myId: string,
  myName: string,
  linkedOwnerIds: Set<string>,
  seatedGameIds: Set<string> = new Set()
): Game[] {
  return filterGamesWithPlayer(games, myName).filter(
    (g) => g.user_id === myId || linkedOwnerIds.has(g.user_id) || seatedGameIds.has(g.id)
  )
}

export function selectFriendGames(
  games: Game[],
  friendId: string,
  friendName: string,
  myId: string,
  myLinkedFriendIds: Set<string>,
  friendSeatedGameIds: Set<string> = new Set()
): Game[] {
  return filterGamesWithPlayer(games, friendName).filter(
    (g) =>
      g.user_id === friendId ||
      (g.user_id === myId && myLinkedFriendIds.has(friendId)) ||
      friendSeatedGameIds.has(g.id)
  )
}

export function intersectGames(a: Game[], b: Game[]): Game[] {
  const ids = new Set(b.map((g) => g.id))
  return a.filter((g) => ids.has(g.id))
}

export interface ComparisonStats {
  games: number
  wins: number
  winRate: number
  avgRank: number | null
  roundWins: number
  roundWinRate: number
  okeyThrows: number
  okeyBurns: number
}

export function computeComparisonStats(
  playerName: string,
  games: Game[],
  roundsByGame: Record<string, Round[]>
): ComparisonStats {
  let played = 0
  let wins = 0
  let rankTotal = 0
  let soloGames = 0
  let rounds = 0
  let roundWins = 0
  let okeyThrows = 0
  let okeyBurns = 0

  for (const game of games) {
    const gameRounds = roundsByGame[game.id] ?? []
    const result = getPlayerGameResult(game, gameRounds, playerName)
    if (!result) continue

    played++
    if (result.won) wins++

    // Eşlide iki, teklide dört sıra var: ortalamayı karıştırmamak için yalnızca tekli
    if (!isEsliGame(game)) {
      rankTotal += result.rank
      soloGames++
    }

    const hasOkey = isCezaliGame(game) || isBankoluGame(game)
    for (const round of gameRounds) {
      if (round.is_indicator_only || !hasRoundWinner(game)) continue
      rounds++
      if (isRoundWinner(game, round, playerName)) roundWins++
      if (hasOkey && threwOkey(game, round, playerName)) okeyThrows++
      if (hasOkey && isOkeyBurn(game, round, playerName)) okeyBurns++
    }
  }

  return {
    games: played,
    wins,
    winRate: played > 0 ? Math.round((wins / played) * 100) : 0,
    avgRank: soloGames > 0 ? Math.round((rankTotal / soloGames) * 10) / 10 : null,
    roundWins,
    roundWinRate: rounds > 0 ? Math.round((roundWins / rounds) * 100) : 0,
    okeyThrows,
    okeyBurns,
  }
}

export type HeadToHeadOutcome = 'me' | 'friend' | 'tie' | 'same_team'

export interface HeadToHeadGame {
  game: Game
  myRank: number
  friendRank: number
  outcome: HeadToHeadOutcome
}

export interface HeadToHead {
  myWins: number
  friendWins: number
  ties: number
  sameTeam: number
  games: HeadToHeadGame[]
}

export function computeHeadToHead(
  myName: string,
  friendName: string,
  games: Game[],
  roundsByGame: Record<string, Round[]>
): HeadToHead {
  const summary: HeadToHead = { myWins: 0, friendWins: 0, ties: 0, sameTeam: 0, games: [] }

  for (const game of games) {
    const gameRounds = roundsByGame[game.id] ?? []
    const mine = getPlayerGameResult(game, gameRounds, myName)
    const theirs = getPlayerGameResult(game, gameRounds, friendName)
    if (!mine || !theirs) continue

    let outcome: HeadToHeadOutcome
    if (mine.entity === theirs.entity) {
      outcome = 'same_team'
      summary.sameTeam++
    } else if (mine.rank === theirs.rank) {
      outcome = 'tie'
      summary.ties++
    } else if (mine.rank < theirs.rank) {
      outcome = 'me'
      summary.myWins++
    } else {
      outcome = 'friend'
      summary.friendWins++
    }

    summary.games.push({ game, myRank: mine.rank, friendRank: theirs.rank, outcome })
  }

  return summary
}

export interface PlayerAggregateStats {
  name: string
  wins: number
  winPercentage: number
  gamesPlayed: number
  firstPlaceCount: number
  secondPlaceCount: number
  thirdPlaceCount: number
  totalScore: number
  averageGameScore: number
  okeyThrows: number
  okeyBurns: number
}

export interface GlobalRecords {
  highestPenalty: { player: string; score: number; date: string; gameId: string } | null
  lowestScore: { player: string; score: number; date: string; gameId: string; okeyThrown: boolean } | null
  mostOkeyThrows: { player: string; count: number } | null
  mostOkeyBurns: { player: string; count: number } | null
  longestGame: { rounds: number; date: string; gameId: string } | null
}

export interface GlobalStatsSummary {
  totalGames: number
  totalRounds: number
  totalOkeyThrows: number
  totalOkeyBurns: number
  playerStats: PlayerAggregateStats[]
  records: GlobalRecords
}

export function computeGlobalStats(
  games: Game[],
  rounds: Round[]
): GlobalStatsSummary {
  const roundsByGame = groupRoundsByGame(rounds)
  const playerMap = new Map<string, PlayerAggregateStats>()

  let totalOkeyThrows = 0
  let totalOkeyBurns = 0
  let highestPenalty: GlobalRecords['highestPenalty'] = null
  let lowestScore: GlobalRecords['lowestScore'] = null
  const okeyThrowByPlayer = new Map<string, number>()
  const okeyBurnByPlayer = new Map<string, number>()
  let longestGame: GlobalRecords['longestGame'] = null

  const ensurePlayer = (name: string): PlayerAggregateStats => {
    let stats = playerMap.get(name)
    if (!stats) {
      stats = {
        name,
        wins: 0,
        winPercentage: 0,
        gamesPlayed: 0,
        firstPlaceCount: 0,
        secondPlaceCount: 0,
        thirdPlaceCount: 0,
        totalScore: 0,
        averageGameScore: 0,
        okeyThrows: 0,
        okeyBurns: 0,
      }
      playerMap.set(name, stats)
    }
    return stats
  }

  for (const game of games) {
    const gameRounds = roundsByGame[game.id] ?? []
    const gameDate = game.finished_at ?? game.created_at
    const entities = getEntities(game)

    if (!longestGame || gameRounds.length > longestGame.rounds) {
      longestGame = { rounds: gameRounds.length, date: gameDate, gameId: game.id }
    }

    for (const player of game.players) {
      const stats = ensurePlayer(player)
      stats.gamesPlayed++
      stats.totalScore += gameRounds.reduce((sum, r) => sum + getPlayerRoundScore(game, r, player), 0)

      const result = getPlayerGameResult(game, gameRounds, player)
      if (result?.won) stats.wins++
      if (result?.rank === 1) stats.firstPlaceCount++
      if (result?.rank === 2) stats.secondPlaceCount++
      if (result?.rank === 3) stats.thirdPlaceCount++
    }

    for (const round of gameRounds) {
      const throwers = game.players.filter((p) => threwOkey(game, round, p))
      if (throwers.length > 0) totalOkeyThrows++
      for (const player of throwers) {
        okeyThrowByPlayer.set(player, (okeyThrowByPlayer.get(player) ?? 0) + 1)
        ensurePlayer(player).okeyThrows++
      }

      for (const entity of entities) {
        const score = getScoreForPlayer(round.scores, entity)

        if (score > 0 && (!highestPenalty || score > highestPenalty.score)) {
          highestPenalty = { player: entity, score, date: gameDate, gameId: game.id }
        }
        if (score < 0 && (!lowestScore || score < lowestScore.score)) {
          lowestScore = {
            player: entity,
            score,
            date: gameDate,
            gameId: game.id,
            okeyThrown: round.okey_thrown,
          }
        }
      }

      for (const player of game.players) {
        if (isOkeyBurn(game, round, player)) {
          totalOkeyBurns++
          okeyBurnByPlayer.set(player, (okeyBurnByPlayer.get(player) ?? 0) + 1)
          ensurePlayer(player).okeyBurns++
        }
      }
    }
  }

  // Çağıran tek bir oyunun kayıtlarını verir, yön hepsinde aynıdır
  const highWins = games.length > 0 && isHighWins(games[0])
  const playerStats = [...playerMap.values()]
    .map((p) => ({
      ...p,
      winPercentage: p.gamesPlayed > 0 ? Math.round((p.wins / p.gamesPlayed) * 100) : 0,
      averageGameScore: p.gamesPlayed > 0 ? Math.round(p.totalScore / p.gamesPlayed) : 0,
    }))
    .sort((a, b) => b.wins - a.wins || (highWins ? -1 : 1) * (a.averageGameScore - b.averageGameScore))

  const topOkeyThrow = [...okeyThrowByPlayer.entries()].sort((a, b) => b[1] - a[1])[0]
  const topOkeyBurn = [...okeyBurnByPlayer.entries()].sort((a, b) => b[1] - a[1])[0]

  return {
    totalGames: games.length,
    totalRounds: rounds.length,
    totalOkeyThrows,
    totalOkeyBurns,
    playerStats,
    records: {
      highestPenalty,
      lowestScore,
      mostOkeyThrows: topOkeyThrow ? { player: topOkeyThrow[0], count: topOkeyThrow[1] } : null,
      mostOkeyBurns: topOkeyBurn ? { player: topOkeyBurn[0], count: topOkeyBurn[1] } : null,
      longestGame,
    },
  }
}

// Eski kurallarla yazılan ellerin puanları: ham girişi olmayan kayıtlar buradan tanınır
const LEGACY_101_ELDEN = -202
const LEGACY_101_ELDEN_OKEY = -303

function get101Finish(game: Game, round: Round, playerName: string) {
  if (round.details?.kind === '101') {
    if (!isRoundWinner(game, round, playerName)) return { elden: false, okey: false, cift: false }
    const finish = Object.values(round.details.players).find((p) => p.winner)?.finish
    return {
      elden: finish === 'elden' || finish === 'elden_okey',
      okey: finish === 'okey_ile' || finish === 'elden_okey' || finish === 'cift_okey',
      cift: finish === 'cift' || finish === 'cift_okey',
    }
  }
  const score = getPlayerRoundScore(game, round, playerName)
  return {
    elden: score === LEGACY_101_ELDEN || score === LEGACY_101_ELDEN_OKEY,
    okey: score === LEGACY_101_ELDEN_OKEY,
    cift: false,
  }
}

export interface OkeyYuzbir101Stats {
  avgRoundScore: number
  eldenCount: number
  eldenOkeyCount: number
  ciftCount: number
}

export function computePlayer101Stats(
  playerName: string,
  games: Game[],
  roundsByGame: Record<string, Round[]>
): OkeyYuzbir101Stats {
  let roundScoreTotal = 0
  let roundCount = 0
  let eldenCount = 0
  let eldenOkeyCount = 0
  let ciftCount = 0

  for (const game of games.filter(is101Game)) {
    for (const round of roundsByGame[game.id] ?? []) {
      roundScoreTotal += getPlayerRoundScore(game, round, playerName)
      roundCount++
      const finish = get101Finish(game, round, playerName)
      if (finish.elden) eldenCount++
      if (finish.elden && finish.okey) eldenOkeyCount++
      if (finish.cift) ciftCount++
    }
  }

  return {
    avgRoundScore: roundCount > 0 ? Math.round(roundScoreTotal / roundCount) : 0,
    eldenCount,
    eldenOkeyCount,
    ciftCount,
  }
}

export interface Global101Stats {
  mostElden: { player: string; count: number } | null
  mostEldenOkey: { player: string; count: number } | null
  highestRound: { player: string; score: number; date: string } | null
  lowestRound: { player: string; score: number; date: string } | null
}

export function computeGlobal101Stats(
  games: Game[],
  roundsByGame: Record<string, Round[]>
): Global101Stats {
  const elden: Record<string, number> = {}
  const eldenOkey: Record<string, number> = {}
  let highestRound: Global101Stats['highestRound'] = null
  let lowestRound: Global101Stats['lowestRound'] = null

  for (const game of games.filter(is101Game)) {
    for (const round of roundsByGame[game.id] ?? []) {
      for (const player of getEntities(game)) {
        const score = getScoreForPlayer(round.scores, player)
        const finish = get101Finish(game, round, getTeams(game).find((t) => teamLabel(t) === player)?.[0] ?? player)
        if (finish.elden) elden[player] = (elden[player] ?? 0) + 1
        if (finish.elden && finish.okey) eldenOkey[player] = (eldenOkey[player] ?? 0) + 1
        if (score < 0 && (!lowestRound || score < lowestRound.score)) {
          lowestRound = { player, score, date: round.created_at }
        }
        if (score > 0 && (!highestRound || score > highestRound.score)) {
          highestRound = { player, score, date: round.created_at }
        }
      }
    }
  }

  const top = (counts: Record<string, number>) => {
    const entry = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
    return entry ? { player: entry[0], count: entry[1] } : null
  }

  return { mostElden: top(elden), mostEldenOkey: top(eldenOkey), highestRound, lowestRound }
}
