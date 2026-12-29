import { createFileRoute, useNavigate, redirect } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { supabase, getSessionUser, getLocalSession } from '@/lib/supabase'
import type { Game, Round, SavedPlayer } from '@/types'
import { Pencil } from 'lucide-react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { PlayerFormModal } from '@/components/players/PlayerFormModal'
import { FriendPortrait } from '@/components/friends/FriendPortrait'
import { PageHeader } from '@/components/layout/PageHeader'
import { PlayerStats } from '@/components/PlayerStats'

export const Route = createFileRoute('/player/$playerId')({
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: PlayerProfilePage,
})

function buildRoundsByGame(rounds: Round[]): Record<string, Round[]> {
  const map: Record<string, Round[]> = {}
  for (const round of rounds) {
    if (!map[round.game_id]) map[round.game_id] = []
    map[round.game_id].push(round)
  }
  return map
}

function PlayerProfilePage() {
  const { playerId } = Route.useParams()
  const navigate = useNavigate()
  const [player, setPlayer] = useState<SavedPlayer | null>(null)
  const [realUsername, setRealUsername] = useState<string | null>(null)
  const [isLinkedFriend, setIsLinkedFriend] = useState(false)
  const [statsPlayerName, setStatsPlayerName] = useState('')
  const [statsGames, setStatsGames] = useState<Game[]>([])
  const [statsRoundsByGame, setStatsRoundsByGame] = useState<Record<string, Round[]>>({})
  const [loading, setLoading] = useState(true)
  const [showEditModal, setShowEditModal] = useState(false)

  const loadProfile = async () => {
    const { data: { user } } = await getSessionUser()
    if (!user) return

    const { data: playerData, error } = await supabase
      .from('players')
      .select('*')
      .eq('id', playerId)
      .single<SavedPlayer>()

    if (error || !playerData || playerData.user_id !== user.id) {
      setLoading(false)
      return
    }

    let displayName = playerData.name
    let displayAvatar = playerData.avatar_url
    let username: string | null = null
    let playerName = playerData.name
    let rounds: Round[] = []

    const linked = !!playerData.linked_user_id && playerData.linked_user_id !== user.id

    if (playerData.linked_user_id) {
      const { data: friendProfile } = await supabase
        .from('profiles')
        .select('display_name, avatar_url, username')
        .eq('id', playerData.linked_user_id)
        .single<{ display_name: string | null; avatar_url: string | null; username: string | null }>()

      if (friendProfile) {
        playerName = friendProfile.display_name ?? playerData.name
        displayName = playerName
        displayAvatar = friendProfile.avatar_url ?? playerData.avatar_url
        username = friendProfile.username
      }
    }

    // Arkadaşın profili hem benim hem onun kaydettiği oyunları gösterir
    const ownerIds = linked ? [user.id, playerData.linked_user_id as string] : [user.id]

    const { data: ownerGames, error: gamesError } = await supabase
      .from('games')
      .select('*')
      .in('user_id', ownerIds)
      .eq('status', 'finished')
      .order('created_at', { ascending: false })

    if (gamesError) console.error('Oyuncu oyunları yükleme hatası:', gamesError)

    const games = ((ownerGames ?? []) as Game[]).filter((g) =>
      (g.players as string[]).some(
        (p) => p.toLowerCase() === playerName.toLowerCase()
      )
    )

    if (games.length) {
      const { data: gameRounds } = await supabase
        .from('rounds')
        .select('*')
        .in('game_id', games.map((g) => g.id))

      rounds = (gameRounds ?? []) as Round[]
    }

    setPlayer({ ...playerData, name: displayName, avatar_url: displayAvatar })
    setRealUsername(username)
    setIsLinkedFriend(linked)
    setStatsPlayerName(playerName)
    setStatsGames(games)
    setStatsRoundsByGame(buildRoundsByGame(rounds))
    setLoading(false)
  }

  useEffect(() => {
    loadProfile()
  }, [playerId])

  if (loading) {
    return (
      <div className="min-h-dvh bg-page flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!player) {
    return (
      <div className="min-h-dvh bg-page flex flex-col items-center justify-center gap-4">
        <p className="text-white">Oyuncu bulunamadı</p>
        <button onClick={() => navigate({ to: '/players' })} className="text-accent-bright">
          Oyunculara dön
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-page flex flex-col pb-28">
      <PageHeader title="Oyuncu" />

      <div className="flex-1 px-4 pt-2 max-w-lg mx-auto w-full flex flex-col gap-6">
        <section className="flex flex-col items-center text-center">
          {isLinkedFriend ? (
            <FriendPortrait
              userId={player.user_id}
              friendId={player.linked_user_id!}
              name={player.name}
              avatarUrl={player.avatar_url}
              size={128}
            />
          ) : (
            <button
              type="button"
              aria-label={`${player.name} düzenle`}
              onClick={() => setShowEditModal(true)}
              className="relative"
            >
              <PlayerAvatar name={player.name} avatarUrl={player.avatar_url} size={128} />
              <span className="absolute bottom-0 right-0 w-11 h-11 rounded-full bg-tile text-tile-ink ring-4 ring-page flex items-center justify-center">
                <Pencil size={18} />
              </span>
            </button>
          )}
          <h2 className="text-white text-2xl font-semibold mt-3 max-w-full truncate">{player.name}</h2>
          {realUsername && <p className="text-muted">@{realUsername}</p>}
        </section>

        <PlayerStats
          playerName={statsPlayerName}
          games={statsGames}
          roundsByGame={statsRoundsByGame}
          showHistory
        />
      </div>

      <AnimatePresence>
        {showEditModal && player && (
          <PlayerFormModal
            player={player}
            onClose={() => setShowEditModal(false)}
            onSaved={loadProfile}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
