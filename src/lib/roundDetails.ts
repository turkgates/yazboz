import type { PlayerRoundInput, OkeyBurnType, PlayerStatus } from '@/lib/calculations'
import type { OkeyYuzbirFinishType, OkeyYuzbirPlayerInput } from '@/lib/101calculations'
import type { BankoluPlayerInput } from '@/lib/bankoluCalculations'
import type { SayiliFinishType } from '@/lib/gameTypes'
import { getKingContract, type BatakEntry, type KingContract, type PistiEntry } from '@/lib/scoreGames'

// Elin ham girişi. Anahtarlar oyuncu adıdır; eşli oyunun eski kayıtlarında ve sayılıda takım
// etiketi olabilir. Oyuncu adı değişirse sunucu "players" anahtarlarını da taşır.
export interface CezaliRoundDetails {
  kind: 'cezali'
  no_winner: boolean
  // pairs: çifte gidiyordu. raw her zaman elindeki gerçek puandır, ×2 uygulanmamış hali
  players: Record<string, { status: PlayerStatus; raw?: number; burn?: OkeyBurnType; pairs?: boolean }>
}

export interface BankoluRoundDetails {
  kind: 'bankolu'
  players: Record<string, {
    banko: boolean
    winner: boolean
    burned: boolean
    fake_opener: boolean
    raw: number
    pairs?: boolean
  }>
}

export interface YuzbirRoundDetails {
  kind: '101'
  no_winner?: boolean
  players: Record<string, {
    winner: boolean
    finish?: OkeyYuzbirFinishType
    opened: boolean
    // pairs: çift açtı, elinde kalan ikiye katlanır
    pairs?: boolean
    tile_sum?: number
    okeys?: number
    penalties?: number
    // Eski kayıtlar: şimdi okeys ve penalties
    okey_in_hand?: boolean
    wrong_open?: boolean
  }>
}

export interface SayiliRoundDetails {
  kind: 'sayili'
  indicator: boolean
  players: Record<string, { finish?: SayiliFinishType; drop: number }>
}

export interface PistiRoundDetails {
  kind: 'pisti'
  players: Record<string, PistiEntry>
}

export interface KingRoundDetails {
  kind: 'king'
  contract: KingContract
  // count: aldığı el, kupa, kız... elin türüne göre
  players: Record<string, { count: number }>
}

export interface BatakRoundDetails {
  kind: 'batak'
  players: Record<string, BatakEntry>
}

export interface SerbestRoundDetails {
  kind: 'serbest'
  players: Record<string, { points: number }>
}

export type RoundDetails =
  | CezaliRoundDetails
  | BankoluRoundDetails
  | YuzbirRoundDetails
  | SayiliRoundDetails
  | PistiRoundDetails
  | KingRoundDetails
  | BatakRoundDetails
  | SerbestRoundDetails

export function buildCezaliDetails(
  noWinner: boolean,
  results: PlayerRoundInput[]
): CezaliRoundDetails {
  return {
    kind: 'cezali',
    no_winner: noWinner,
    players: Object.fromEntries(
      results.map((r) => [
        r.playerName,
        {
          status: r.status,
          ...(r.status === 'okey_burned' ? { burn: r.okeyBurnType } : {}),
          ...(r.status === 'loser' || r.status === 'no_winner' ? { raw: r.rawPoints ?? 0 } : {}),
          ...(r.goingPairs ? { pairs: true } : {}),
        },
      ])
    ),
  }
}

export function buildBankoluDetails(players: BankoluPlayerInput[]): BankoluRoundDetails {
  return {
    kind: 'bankolu',
    players: Object.fromEntries(
      players.map((p) => [
        p.name,
        {
          banko: p.isBanko,
          winner: p.isWinner,
          burned: p.isOkeyBurned,
          fake_opener: p.isFakeOkeyOpener,
          raw: p.rawPoints,
          ...(p.goingPairs ? { pairs: true } : {}),
        },
      ])
    ),
  }
}

export function build101Details(
  inputs: OkeyYuzbirPlayerInput[],
  finish: OkeyYuzbirFinishType | null
): YuzbirRoundDetails {
  return {
    kind: '101',
    ...(finish ? {} : { no_winner: true }),
    players: Object.fromEntries(
      inputs.map((p) => [
        p.playerName,
        {
          winner: p.isWinner,
          ...(p.isWinner && finish ? { finish } : {}),
          opened: p.isWinner || p.opening !== 'none',
          ...(p.opening === 'cift' ? { pairs: true } : {}),
          ...(!p.isWinner && p.opening !== 'none' ? { tile_sum: p.tileSum } : {}),
          ...(p.okeysInHand > 0 ? { okeys: p.okeysInHand } : {}),
          ...(p.penalties > 0 ? { penalties: p.penalties } : {}),
        },
      ])
    ),
  }
}

export function read101Player(
  playerName: string,
  entry: YuzbirRoundDetails['players'][string]
): OkeyYuzbirPlayerInput {
  return {
    playerName,
    isWinner: entry.winner,
    opening: !entry.opened ? 'none' : entry.pairs ? 'cift' : 'per',
    tileSum: entry.tile_sum ?? 0,
    okeysInHand: entry.okeys ?? (entry.okey_in_hand ? 1 : 0),
    penalties: entry.penalties ?? (entry.wrong_open ? 1 : 0),
  }
}

export function buildSayiliDetails(
  entity: string,
  drop: number,
  finish: SayiliFinishType | null
): SayiliRoundDetails {
  return {
    kind: 'sayili',
    indicator: finish === null,
    players: { [entity]: { ...(finish ? { finish } : {}), drop } },
  }
}

// Puanın altındaki küçük not
export function getScoreMark(details: RoundDetails | null | undefined, entity: string): string | undefined {
  if (details?.kind === 'pisti') {
    const entry = details.players[entity]
    const count = entry ? entry.pistis + entry.jackPistis : 0
    return count === 0 ? undefined : count === 1 ? 'Pişti' : `${count} pişti`
  }
  if (details?.kind === 'batak') {
    // Koz maçada söz herkeste vardır, işaret bir şey anlatmaz
    const isAuction = Object.values(details.players).some((entry) => entry.bid === undefined)
    return isAuction && details.players[entity]?.bid !== undefined ? 'İhale' : undefined
  }
  return undefined
}

// King'de elin numarası yerine türü yazılır
export function getRoundLabel(details: RoundDetails | null | undefined): string | undefined {
  return details?.kind === 'king' ? getKingContract(details.contract).short : undefined
}

// Eli bitirenlerin anahtarları. null: ham giriş yok, eski kayıt
export function getFinisherKeys(details: RoundDetails | null | undefined): string[] | null {
  if (!details) return null
  switch (details.kind) {
    case 'cezali':
      return Object.keys(details.players).filter((k) => details.players[k].status === 'winner')
    case 'sayili':
      return Object.keys(details.players).filter((k) => !!details.players[k].finish)
    case 'pisti':
    case 'king':
    case 'batak':
    case 'serbest':
      return []
    default:
      return Object.keys(details.players).filter((k) => details.players[k].winner)
  }
}

// null: bu el için ham giriş yok, eski kayıt
export function getBurnFromDetails(
  details: RoundDetails | null | undefined,
  playerName: string
): boolean | null {
  if (!details) return null
  if (details.kind !== 'cezali' && details.kind !== 'bankolu') return false

  const lower = playerName.toLowerCase()
  if (details.kind === 'cezali') {
    const key = Object.keys(details.players).find((k) => k.toLowerCase() === lower)
    return key ? details.players[key].status === 'okey_burned' : false
  }
  const key = Object.keys(details.players).find((k) => k.toLowerCase() === lower)
  return key ? details.players[key].burned : false
}

export function renameDetailsKeys(
  details: RoundDetails | null | undefined,
  keyMap: Record<string, string>
): RoundDetails | null {
  if (!details) return null
  return {
    ...details,
    players: Object.fromEntries(
      Object.entries(details.players).map(([key, value]) => [keyMap[key] ?? key, value])
    ),
  } as RoundDetails
}
