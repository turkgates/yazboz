import { useMemo, useState } from 'react'
import { getGameFamily, listGameFamilies } from '@/lib/gameTypes'
import type { Game } from '@/types'

// Oyunların puanı birbiriyle toplanmaz: istatistik her seferinde tek oyunu gösterir
export function useGameFamily(games: Game[]) {
  const [chosen, setFamily] = useState<string | null>(null)
  const families = useMemo(() => listGameFamilies(games), [games])
  const family = families.find((f) => f.key === chosen)?.key ?? families[0]?.key ?? 'okey'
  const familyGames = useMemo(() => games.filter((g) => getGameFamily(g).key === family), [games, family])
  return { families, family, setFamily, familyGames }
}
