// Okey dışındaki oyunların puan hesabı: pişti, king, batak.
// Anahtarlar yazbozun sütunlarıdır: teklide oyuncu, eşlide takım.

type Scores = Record<string, number>

const mapValues = <T, R>(record: Record<string, T>, fn: (value: T, key: string) => R): Record<string, R> =>
  Object.fromEntries(Object.entries(record).map(([key, value]) => [key, fn(value, key)]))

export const getRoundTitle = (roundNumber: number, isEditing: boolean) =>
  isEditing ? `${roundNumber}. eli düzelt` : `${roundNumber}. el`

export const sumCounts = (counts: Record<string, number>) => sum(Object.values(counts))

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

// ── Pişti ── kaynak: pagat.com/fishing/pishti.html
export interface PistiEntry {
  cards: boolean
  ten: boolean
  two: boolean
  aces: number
  jacks: number
  pistis: number
  jackPistis: number
}

export const PISTI_POINTS = { cards: 3, ten: 3, two: 2, aces: 1, jacks: 1, pistis: 10, jackPistis: 20 }
// Destedeki as ve vale sayısı: el sonunda hepsi birilerindedir
export const PISTI_SUIT_COUNT = 4
export const PISTI_TARGET = 101

export const EMPTY_PISTI: PistiEntry = {
  cards: false,
  ten: false,
  two: false,
  aces: 0,
  jacks: 0,
  pistis: 0,
  jackPistis: 0,
}

export function calculatePistiScore(entry: PistiEntry): number {
  return sum(
    (Object.keys(PISTI_POINTS) as (keyof PistiEntry)[]).map((key) => Number(entry[key]) * PISTI_POINTS[key])
  )
}

// ── King ── kaynak: pagat.com/compendium/rifki.html
export type KingContract = 'el' | 'kupa' | 'erkek' | 'kiz' | 'rifki' | 'son_iki' | 'koz'

export interface KingContractInfo {
  key: KingContract
  label: string
  // Yazbozun dar sütununa sığan ad
  short: string
  unit: string
  points: number
  // Elde dağıtılacak toplam
  count: number
  // Oyun boyunca en fazla kaç kez oynanır
  limit: number
}

export const KING_CONTRACTS: KingContractInfo[] = [
  { key: 'el', label: 'El almaz', short: 'El', unit: 'el', points: -50, count: 13, limit: 2 },
  { key: 'kupa', label: 'Kupa almaz', short: 'Kupa', unit: 'kupa', points: -30, count: 13, limit: 2 },
  { key: 'erkek', label: 'Erkek almaz', short: 'Erkek', unit: 'erkek', points: -60, count: 8, limit: 2 },
  { key: 'kiz', label: 'Kız almaz', short: 'Kız', unit: 'kız', points: -100, count: 4, limit: 2 },
  { key: 'rifki', label: 'Rıfkı', short: 'Rıfkı', unit: 'rıfkı', points: -320, count: 1, limit: 2 },
  { key: 'son_iki', label: 'Son iki', short: 'Son 2', unit: 'el', points: -180, count: 2, limit: 2 },
  { key: 'koz', label: 'Koz', short: 'Koz', unit: 'el', points: 50, count: 13, limit: 8 },
]

// 12 ceza ve 8 koz eli
export const KING_ROUNDS = sum(KING_CONTRACTS.map((contract) => contract.limit))

export function getKingContract(key: KingContract): KingContractInfo {
  return KING_CONTRACTS.find((contract) => contract.key === key)!
}

export function describeKingPoints({ unit, points, count }: KingContractInfo): string {
  if (count === 1) return `kupa papazını alan ${points}`
  return `${unit} başına ${points > 0 ? '+' : ''}${points}`
}

export function calculateKingScores(contract: KingContract, counts: Record<string, number>): Scores {
  const { points } = getKingContract(contract)
  // 0 × eksi puan "-0" vermesin
  return mapValues(counts, (count) => (count === 0 ? 0 : count * points))
}

// ── Batak ── sözünü tutan söylediği kadar, tutamayan söylediği kadar eksi yazar
export const BATAK_MIN_BID = 4

// Dört kişide 13, üç kişide 17 el
export function getBatakTricks(playerCount: number): number {
  return Math.floor(52 / playerCount)
}

export interface BatakEntry {
  // İhalelide yalnızca ihaleyi alanda, koz maçada herkeste vardır
  bid?: number
  tricks: number
}

// İhaleye girmeyen aldığı el kadar yazar; hiç alamazsa ihale kadar eksi
export function calculateBatakScores(entries: Record<string, BatakEntry>): Scores {
  const auction = Math.max(...Object.values(entries).map((entry) => entry.bid ?? 0))
  return mapValues(entries, ({ bid, tricks }) => {
    if (bid !== undefined) return tricks >= bid ? bid : -bid
    return tricks === 0 ? -auction : tricks
  })
}
