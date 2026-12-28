import { createContext, useContext, useEffect } from 'react'
import { fetchPlayers, getSessionUser, supabase } from '@/lib/supabase'
import { PLAYERS_REFRESH_EVENT } from '@/lib/friendUtils'
import { usePlayersStore } from '@/stores/playersStore'

export interface KnownFace {
  name: string
  avatarUrl: string | null
}

// Grupta ve canlı masada kişinin görseli kendi profilinden gelir; o ekran bunları buraya koyar
export const KnownFaces = createContext<KnownFace[]>([])

const sameName = (a: string, b: string) => a.toLocaleLowerCase('tr') === b.toLocaleLowerCase('tr')

async function refreshPlayers() {
  if (!navigator.onLine) return
  const { data: { user } } = await getSessionUser()
  if (!user) return
  const { data: players } = await fetchPlayers(user.id)
  if (!players) return

  // Uygulamayı kullanan kişi görselini kendi değiştirir, listedeki kopya eskiyebilir
  const linkedIds = players.map((p) => p.linked_user_id).filter((id): id is string => !!id)
  const { data: profiles } = linkedIds.length
    ? await supabase
        .from('profiles')
        .select('id, avatar_url')
        .in('id', linkedIds)
        .returns<{ id: string; avatar_url: string | null }[]>()
    : { data: [] }

  usePlayersStore.getState().setPlayers(
    players.map((player) => {
      const profile = profiles?.find((p) => p.id === player.linked_user_id)
      return profile ? { ...player, avatar_url: profile.avatar_url ?? player.avatar_url } : player
    })
  )
}

// Oyundaki isimleri kayıtlı oyuncularla eşler: görsel ve oyuncu sayfası için.
// refresh: false, listeyi başka bir ekranın zaten yenilediği yerlerde kullanılır
export function useSavedPlayers({ refresh = true } = {}) {
  const players = usePlayersStore((s) => s.players)
  const known = useContext(KnownFaces)

  useEffect(() => {
    if (!refresh) return
    const load = () => {
      refreshPlayers().catch((error) => console.error('Oyuncular yüklenemedi:', error))
    }
    load()
    window.addEventListener(PLAYERS_REFRESH_EVENT, load)
    return () => window.removeEventListener(PLAYERS_REFRESH_EVENT, load)
  }, [refresh])

  const find = (name: string) => players.find((p) => sameName(p.name, name))

  return {
    players,
    avatarOf: (name: string) =>
      known.find((face) => sameName(face.name, name))?.avatarUrl ?? find(name)?.avatar_url ?? null,
    idOf: (name: string) => find(name)?.id,
  }
}
