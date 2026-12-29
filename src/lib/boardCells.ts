export interface BoardCell {
  text: string
  tone: string
  mark?: string
}

export function formatScore(score: number): string {
  return score > 0 ? `+${score}` : String(score)
}

// Okeyde eksi puan iyidir ve yeşildir; ceza sıradandır, renk istemez.
// Çok puanın kazandığı oyunda eksi kötüdür
export function scoreTone(score: number, highWins = false): string {
  if (score < 0) return highWins ? 'text-danger' : 'text-minus'
  return score > 0 ? 'text-white' : 'text-muted'
}

export function scoreCell(score: number, mark?: string, highWins = false): BoardCell {
  if (score === 0) return { text: '0', tone: 'text-muted', mark }
  return { text: String(score), tone: scoreTone(score, highWins), mark }
}

export function totalCell(total: number, highWins = false): BoardCell {
  return { text: String(total), tone: total < 0 ? scoreTone(total, highWins) : 'text-white' }
}

// Herkes eşitse önde olan yoktur
export function getLeaders(totals: number[], highWins = false): boolean[] {
  const best = highWins ? Math.max(...totals) : Math.min(...totals)
  const tied = totals.every((total) => total === best)
  return totals.map((total) => !tied && total === best)
}
