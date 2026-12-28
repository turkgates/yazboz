export interface BoardCell {
  text: string
  tone: string
  mark?: string
}

export function formatScore(score: number): string {
  return score > 0 ? `+${score}` : String(score)
}

// Eksi puan iyidir ve yeşildir; ceza sıradandır, renk istemez
export function scoreTone(score: number): string {
  if (score < 0) return 'text-minus'
  return score > 0 ? 'text-white' : 'text-muted'
}

export function scoreCell(score: number, mark?: string): BoardCell {
  if (score === 0) return { text: '0', tone: 'text-muted', mark }
  return { text: String(score), tone: scoreTone(score), mark }
}

export function totalCell(total: number): BoardCell {
  return { text: String(total), tone: total < 0 ? 'text-minus' : 'text-white' }
}

// En düşük toplam öndedir; herkes eşitse önde olan yoktur
export function getLeaders(totals: number[]): boolean[] {
  const min = Math.min(...totals)
  const tied = totals.every((total) => total === min)
  return totals.map((total) => !tied && total === min)
}
